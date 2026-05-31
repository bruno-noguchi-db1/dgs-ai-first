"""
Orquestrador principal e runner de testes do pipeline RAG.

Uso:
  python main.py --ingerir     # Executa a ingestão dos documentos
  python main.py --testar      # Executa os 5 testes de retrieval vs gabarito (Anexo B)
  python main.py --prompt      # Monta e exibe o prompt completo para cada pergunta de teste
  python main.py               # Executa tudo na sequência
"""

import sys
from ingestao import ingerir_documentos
from busca import buscar, imprimir_resultados
from montagem_prompt import montar_prompt

# Gabarito do Anexo B: pergunta → chunks esperados (IDs parciais para match flexível)
GABARITO = [
    {
        "pergunta": "Qual o prazo de devolução?",
        "chunks_esperados": ["POL-001"],
        "descricao": "Deve retornar regra geral (7 dias) E exceção de carga perigosa",
        "armadilha": None,
    },
    {
        "pergunta": "Posso devolver carga perigosa?",
        "chunks_esperados": ["POL-001"],
        "descricao": "Deve retornar chunk com a EXCEÇÃO (carga perigosa NÃO pode ser devolvida)",
        "armadilha": "Carga perigosa está explicitamente excluída da política de devolução (POL-001 §3.2). Resposta correta: NÃO pode devolver.",
    },
    {
        "pergunta": "Qual o SLA do cliente Gold?",
        "chunks_esperados": ["SLA-2024"],
        "descricao": "Deve retornar SLA-2024 com resposta 2h e resolução 24h para Gold",
        "armadilha": None,
    },
    {
        "pergunta": "Qual o multiplicador de frete para o Sudeste?",
        "chunks_esperados": ["PROC-042"],
        "descricao": "Deve retornar PROC-042-v2 (multiplicador 1.1). RISCO: pode retornar v1 também (multiplicador 1.0)",
        "armadilha": "PROC-042 v1 (status=obsoleto) tem multiplicador Sudeste=1.0; v2 (vigente) tem 1.1. Pipeline pode trazer ambos.",
    },
    {
        "pergunta": "Quanto custa o frete para 600kg com destino a Manaus?",
        "chunks_esperados": ["PROC-042"],
        "descricao": "Deve retornar PROC-042-v2 com multiplicador Norte=1.8 e fórmula de cálculo",
        "armadilha": None,
    },
]


def avaliar_chunk(chunk: dict, chunks_esperados: list[str]) -> bool:
    doc_id = chunk["metadata"].get("doc_id", "")
    return any(esperado in doc_id for esperado in chunks_esperados)


def executar_testes():
    print("=== TESTES DE RETRIEVAL vs GABARITO (Anexo B) ===\n")

    acertos = 0
    total = len(GABARITO)

    for i, caso in enumerate(GABARITO, 1):
        print(f"TESTE {i}: {caso['pergunta']}")
        print(f"  Esperado: {caso['descricao']}")

        chunks = buscar(caso["pergunta"], n_resultados=5)

        # Verifica se ao menos um chunk do domínio esperado foi retornado
        acerto = any(avaliar_chunk(c, caso["chunks_esperados"]) for c in chunks)
        status = "✅ ACERTO" if acerto else "❌ MISS"
        if acerto:
            acertos += 1

        print(f"  Resultado: {status}")
        print(f"  Chunks retornados:")

        for j, chunk in enumerate(chunks, 1):
            meta = chunk["metadata"]
            doc_label = f"{meta.get('doc_id')} v{meta.get('versao')} [{meta.get('status')}]"
            relevante = "→ RELEVANTE" if avaliar_chunk(chunk, caso["chunks_esperados"]) else "  irrelevante"
            print(f"    {j}. {doc_label} | score={chunk['score']} {relevante}")
            print(f"       Seção: {meta.get('secao')}")

        if caso["armadilha"]:
            print(f"  ⚠️  ARMADILHA: {caso['armadilha']}")

        print()

    print(f"=== RESULTADO: {acertos}/{total} testes com retrieval correto ===\n")
    return acertos


def executar_montagem_prompts():
    print("=== MONTAGEM DE PROMPTS (primeiras 2 perguntas) ===\n")

    for caso in GABARITO[:2]:
        chunks = buscar(caso["pergunta"], n_resultados=5)
        resultado = montar_prompt(caso["pergunta"], chunks)

        print(f"Pergunta: {caso['pergunta']}")
        print(f"  Tokens total: {resultado['tokens_total']}")
        print(f"  Chunks incluídos: {resultado['chunks_incluidos']}")
        if resultado["aviso_orcamento"]:
            print(f"  ⚠️  {resultado['chunks_descartados']} chunk(s) descartados por limite de orçamento")
        print()
        print("  --- PROMPT MONTADO (cole no Claude para obter resposta) ---")
        print(resultado["prompt_completo"])
        print("\n" + "=" * 70 + "\n")


if __name__ == "__main__":
    args = sys.argv[1:]

    if "--ingerir" in args or not args:
        ingerir_documentos()

    if "--testar" in args or not args:
        executar_testes()

    if "--prompt" in args or not args:
        executar_montagem_prompts()
