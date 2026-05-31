"""
Módulo de busca semântica: recebe uma pergunta, gera embedding e recupera
os N chunks mais similares do ChromaDB com seus scores e metadados.
"""

import os
import chromadb
from sentence_transformers import SentenceTransformer

CHROMA_DIR = os.path.join(os.path.dirname(__file__), "chroma_db")
COLLECTION_NAME = "novatech_docs"

_model = None
_collection = None


def _get_resources():
    global _model, _collection
    if _model is None:
        _model = SentenceTransformer("all-MiniLM-L6-v2")
    if _collection is None:
        client = chromadb.PersistentClient(path=CHROMA_DIR)
        _collection = client.get_collection(COLLECTION_NAME)
    return _model, _collection


def buscar(pergunta: str, n_resultados: int = 5) -> list[dict]:
    """
    Busca os N chunks mais semanticamente similares à pergunta.

    Retorna lista de dicts com:
      - id: identificador do chunk
      - content: texto do chunk
      - metadata: metadados (doc_id, versao, status, secao...)
      - score: distância coseno (menor = mais similar; ChromaDB usa distância L2
               por padrão, valores próximos de 0 indicam alta similaridade)
    """
    model, collection = _get_resources()
    query_embedding = model.encode([pergunta]).tolist()

    results = collection.query(
        query_embeddings=query_embedding,
        n_results=n_resultados,
        include=["documents", "metadatas", "distances"],
    )

    chunks = []
    for i in range(len(results["ids"][0])):
        chunks.append({
            "id": results["ids"][0][i],
            "content": results["documents"][0][i],
            "metadata": results["metadatas"][0][i],
            "score": round(results["distances"][0][i], 4),
        })

    return chunks


def imprimir_resultados(pergunta: str, chunks: list[dict]):
    print(f"\nPergunta: {pergunta}")
    print("-" * 60)
    for i, chunk in enumerate(chunks, 1):
        meta = chunk["metadata"]
        print(f"  [{i}] {meta.get('doc_id')} v{meta.get('versao')} — {meta.get('secao')}")
        print(f"       Status: {meta.get('status')} | Score: {chunk['score']}")
        print(f"       Trecho: {chunk['content'][:150].replace(chr(10), ' ')}...")
        print()


if __name__ == "__main__":
    perguntas_teste = [
        "Qual o prazo de devolução para carga perigosa?",
        "Qual o SLA do cliente Gold?",
        "Multiplicador de frete para o Sudeste?",
    ]
    for p in perguntas_teste:
        resultados = buscar(p, n_resultados=3)
        imprimir_resultados(p, resultados)
