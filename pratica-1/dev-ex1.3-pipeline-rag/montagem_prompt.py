"""
Montagem do prompt completo para envio ao LLM.
Recebe os chunks recuperados + pergunta e retorna o prompt montado,
com verificação de orçamento de tokens antes do envio.
"""

import tiktoken

# System prompt base (parte estática — mesma para toda query)
SYSTEM_PROMPT = """[IDENTIDADE]
Você é o Assistente de Atendimento da NovaTech, empresa de logística.
Sua função é ajudar o time de atendimento ao cliente a encontrar informações
nos documentos oficiais da empresa de forma rápida e precisa.

[REGRAS]
1. Responda APENAS com base nos trechos de documentação fornecidos abaixo.
2. Sempre cite a fonte no formato: (Fonte: [NOME-DOC], seção [X.X]).
3. NUNCA invente prazos, valores numéricos, multiplicadores ou regras que não
   estejam explicitamente nos trechos fornecidos.
4. Se os trechos não contiverem a resposta, diga: "Não encontrei essa informação
   na documentação disponível. Recomendo escalar para o supervisor."
5. Quando houver documentos com datas diferentes sobre o mesmo assunto,
   apresente as duas versões com suas datas e indique qual é a mais recente.
6. Responda em português formal e acessível.
7. REGRA CRÍTICA SOBRE EXCEÇÕES: Quando a pergunta se refere a um item que é
   EXPLICITAMENTE uma exceção na documentação, a exceção é a resposta correta.
   Exemplo: se a documentação diz "devolução em 7 dias, EXCETO cargas perigosas"
   e o atendente pergunta sobre carga perigosa, responda que NÃO pode ser devolvida.

[FORMATO DE RESPOSTA]
- Resposta direta em 1–3 frases
- Citação de fonte obrigatória ao final
- Se houver exceção relevante para o caso perguntado, ela deve aparecer como
  resposta principal, não como nota secundária"""

# Orçamento: GPT-4o tem 128K tokens; reservamos margem de segurança
TOKEN_BUDGET_TOTAL = 128_000
TOKEN_BUDGET_SYSTEM = 600      # system prompt estático
TOKEN_BUDGET_QUERY = 500       # pergunta + metadados do atendente
TOKEN_BUDGET_HISTORY = 2_000   # histórico de conversa (estimativa conservadora)
TOKEN_BUDGET_CHUNKS = TOKEN_BUDGET_TOTAL - TOKEN_BUDGET_SYSTEM - TOKEN_BUDGET_QUERY - TOKEN_BUDGET_HISTORY

_encoder = None


def _get_encoder():
    global _encoder
    if _encoder is None:
        _encoder = tiktoken.get_encoding("cl100k_base")  # compatível com GPT-4o e Claude
    return _encoder


def contar_tokens(texto: str) -> int:
    return len(_get_encoder().encode(texto))


def montar_prompt(pergunta: str, chunks: list[dict], historico: str = "") -> dict:
    """
    Monta o prompt completo para envio ao LLM.

    Retorna dict com:
      - prompt_completo: string pronta para enviar
      - tokens_total: estimativa de tokens
      - chunks_incluidos: quantos chunks couberam no orçamento
      - aviso_orcamento: True se algum chunk foi descartado por limite de tokens
    """
    encoder = _get_encoder()

    # Ordena chunks por score (menor distância = mais relevante)
    # Posicionamento: mais relevante no início, segundo mais relevante no final (anti-lost-in-middle)
    sorted_chunks = sorted(chunks, key=lambda c: c["score"])

    chunks_texto = []
    tokens_usados = 0
    chunks_descartados = 0

    for chunk in sorted_chunks:
        meta = chunk["metadata"]
        status_label = f" ⚠️ [VERSÃO OBSOLETA - {meta.get('versao')}]" if meta.get("status") == "obsoleto" else ""
        chunk_formatado = (
            f"--- {meta.get('doc_id')} v{meta.get('versao')}{status_label} | "
            f"Vigência: {meta.get('data_vigencia')} | Seção: {meta.get('secao')} ---\n"
            f"{chunk['content']}"
        )
        chunk_tokens = len(encoder.encode(chunk_formatado))

        if tokens_usados + chunk_tokens > TOKEN_BUDGET_CHUNKS:
            chunks_descartados += 1
            continue

        chunks_texto.append(chunk_formatado)
        tokens_usados += chunk_tokens

    # Reordena para anti-lost-in-middle: mais relevante no início e no fim
    if len(chunks_texto) >= 3:
        primeiro = chunks_texto[0]
        ultimo = chunks_texto[-1]
        meio = chunks_texto[1:-1]
        chunks_texto = [primeiro] + sorted(meio, key=lambda x: len(x)) + [ultimo]

    secao_chunks = "\n\n".join(chunks_texto)

    historico_secao = f"\n[HISTÓRICO DA CONVERSA]\n{historico}\n" if historico.strip() else ""

    prompt_completo = (
        f"{SYSTEM_PROMPT}"
        f"{historico_secao}"
        f"\n\n[TRECHOS DA DOCUMENTAÇÃO]\n{secao_chunks}"
        f"\n\n[PERGUNTA DO ATENDENTE]\n{pergunta}"
    )

    tokens_total = len(encoder.encode(prompt_completo))

    return {
        "prompt_completo": prompt_completo,
        "tokens_total": tokens_total,
        "chunks_incluidos": len(chunks_texto),
        "aviso_orcamento": chunks_descartados > 0,
        "chunks_descartados": chunks_descartados,
    }


if __name__ == "__main__":
    # Teste rápido com chunks simulados
    chunks_simulados = [
        {
            "id": "POL-001-chunk001",
            "content": "Mercadorias podem ser devolvidas em até 7 dias úteis após o recebimento, exceto cargas classificadas como perigosas (classes 1 a 6 da ANTT).",
            "metadata": {"doc_id": "POL-001", "versao": "3.1", "data_vigencia": "2024-01-15", "secao": "3.2", "status": "vigente"},
            "score": 0.21,
        },
    ]
    resultado = montar_prompt("Posso devolver carga perigosa?", chunks_simulados)
    print(f"Tokens total: {resultado['tokens_total']}")
    print(f"Chunks incluídos: {resultado['chunks_incluidos']}")
    print("\n--- PROMPT ---")
    print(resultado["prompt_completo"])
