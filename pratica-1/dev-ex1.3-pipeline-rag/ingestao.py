"""
Pipeline de ingestão: lê os documentos .md da NovaTech, divide em chunks por seção,
gera embeddings e persiste no ChromaDB.

Estratégia de chunking: baseada em headers markdown (## e ###), não tamanho fixo.
Justificativa: documentos de logística têm seções coerentes (uma regra, uma tabela,
um procedimento). Cortar por token fixo quebraria tabelas e regras com exceções.
Overlap: ~50 tokens entre chunks adjacentes da mesma seção para preservar contexto
em bordas (ex: regra definida no fim de uma seção + exceção no início da próxima).
"""

import os
import re
import json
import chromadb
from sentence_transformers import SentenceTransformer

DOCS_DIR = os.path.join(os.path.dirname(__file__), "..", )
CHROMA_DIR = os.path.join(os.path.dirname(__file__), "chroma_db")
COLLECTION_NAME = "novatech_docs"

# Metadados de cada documento-fonte (usados para versionamento e resolução de conflitos)
DOC_METADATA = {
    "POL-001-politica-devolucao.md": {
        "doc_id": "POL-001",
        "versao": "3.1",
        "data_vigencia": "2024-01-15",
        "status": "vigente",
        "area": "Operações",
    },
    "PROC-042-frete-especial-v1.md": {
        "doc_id": "PROC-042",
        "versao": "1.0",
        "data_vigencia": "2023-03-03",
        "status": "obsoleto",  # v2 publicada em nov/2023 substitui esta
        "area": "Comercial",
    },
    "PROC-042-v2-frete-especial-revisado.md": {
        "doc_id": "PROC-042",
        "versao": "2.0",
        "data_vigencia": "2023-11-10",
        "status": "vigente",
        "area": "Comercial",
    },
    "SLA-2024-tabela-sla-clientes.md": {
        "doc_id": "SLA-2024",
        "versao": "2024.1",
        "data_vigencia": "2024-01-02",
        "status": "vigente",
        "area": "Operações",
    },
    "FAQ-atendimento.md": {
        "doc_id": "FAQ-Atendimento",
        "versao": "informal",
        "data_vigencia": "desconhecida",
        "status": "nao_validado",
        "area": "Atendimento",
    },
}

TARGET_FILES = list(DOC_METADATA.keys())


def split_by_sections(text: str, doc_meta: dict, filename: str) -> list[dict]:
    """
    Divide o texto em chunks usando headers markdown como fronteiras de seção.
    Cada chunk recebe os metadados do documento mais o título da seção.
    Overlap: os últimos 50 tokens do chunk anterior são prefixados no próximo.
    """
    # Divide nas seções principais (## ou ###)
    section_pattern = re.compile(r"(?=^#{2,3} .+)", re.MULTILINE)
    raw_sections = section_pattern.split(text)

    chunks = []
    prev_tail = ""  # Overlap: final da seção anterior

    for i, section in enumerate(raw_sections):
        section = section.strip()
        if not section:
            continue

        # Extrai título da seção (primeira linha)
        lines = section.split("\n")
        section_title = lines[0].strip("# ").strip()
        section_body = "\n".join(lines[1:]).strip()

        if not section_body:
            continue

        # Aplica overlap: prefixa o final da seção anterior
        content_with_overlap = (prev_tail + "\n\n" + section_body).strip() if prev_tail else section_body

        # Calcula tail para o próximo chunk (últimas ~50 palavras ≈ 67 tokens)
        words = section_body.split()
        prev_tail = " ".join(words[-50:]) if len(words) > 50 else section_body

        chunk_id = f"{doc_meta['doc_id']}-{doc_meta['versao']}-chunk{i:03d}"

        chunks.append({
            "id": chunk_id,
            "content": content_with_overlap,
            "metadata": {
                **doc_meta,
                "secao": section_title,
                "filename": filename,
                "chunk_index": i,
            },
        })

    return chunks


def ingerir_documentos():
    print("=== INICIANDO INGESTÃO ===\n")

    model = SentenceTransformer("all-MiniLM-L6-v2")
    client = chromadb.PersistentClient(path=CHROMA_DIR)

    # Recria a collection para garantir base limpa
    try:
        client.delete_collection(COLLECTION_NAME)
    except Exception:
        pass
    collection = client.create_collection(COLLECTION_NAME)

    total_chunks = 0

    for filename in TARGET_FILES:
        filepath = os.path.join(DOCS_DIR, filename)
        if not os.path.exists(filepath):
            print(f"  [AVISO] Arquivo não encontrado: {filepath}")
            continue

        with open(filepath, "r", encoding="utf-8") as f:
            text = f.read()

        doc_meta = DOC_METADATA[filename]
        chunks = split_by_sections(text, doc_meta, filename)

        if not chunks:
            print(f"  [AVISO] Nenhum chunk gerado para {filename}")
            continue

        ids = [c["id"] for c in chunks]
        documents = [c["content"] for c in chunks]
        metadatas = [c["metadata"] for c in chunks]
        embeddings = model.encode(documents).tolist()

        collection.add(ids=ids, documents=documents, metadatas=metadatas, embeddings=embeddings)

        print(f"  {filename}: {len(chunks)} chunks indexados")
        total_chunks += len(chunks)

    print(f"\nTotal: {total_chunks} chunks no ChromaDB ({CHROMA_DIR})")
    print("=== INGESTÃO CONCLUÍDA ===\n")


if __name__ == "__main__":
    ingerir_documentos()
