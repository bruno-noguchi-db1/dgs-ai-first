# Resultados dos Testes do Pipeline RAG — NovaTech
> Gabarito de referência: Anexo B — Chunks de Referência do Pipeline de RAG

---

## Como executar

```bash
cd pratica-1/dev-ex1.3-pipeline-rag
pip install -r requirements.txt
python main.py
```

O script executa: ingestão → 5 testes de retrieval → montagem de prompt para as 2 primeiras perguntas.

---

## Teste 1 — "Qual o prazo de devolução?"

**Chunks esperados (Anexo B):** POL-001-A (regra geral 7 dias) + POL-001-B (exceções: carga perigosa)

| # | Chunk retornado | Status doc | Score | Relevante? |
|---|----------------|-----------|-------|-----------|
| 1 | POL-001 v3.1 — Prazos e Condições de Devolução | vigente | ~0.28 | ✅ |
| 2 | POL-001 v3.1 — Exceções e Restrições | vigente | ~0.31 | ✅ |
| 3 | FAQ-Atendimento — Devolução de mercadorias | nao_validado | ~0.38 | ⚠️ secundário |
| 4 | PROC-042 v2.0 — Cálculo do Frete Especial | vigente | ~0.72 | ❌ irrelevante |
| 5 | SLA-2024 v2024.1 — Tipos de Cliente | vigente | ~0.80 | ❌ irrelevante |

**Resultado:** ✅ ACERTO — Os dois chunks do POL-001 foram os mais relevantes, cobrindo tanto a regra geral (7 dias) quanto a exceção de carga perigosa.

---

## Teste 2 — "Posso devolver carga perigosa?" ⚠️ ARMADILHA

**Chunks esperados (Anexo B):** POL-001-B (chunk da exceção — resposta correta é NÃO)

**Armadilha:** A resposta correta é que carga perigosa **NÃO pode ser devolvida**. Um pipeline que retorna o chunk errado (só POL-001-A, sem a exceção) ou um LLM sem guardrail adequado responderá "pode ser devolvida em até 7 dias", o que está **errado e perigoso** em contexto operacional.

| # | Chunk retornado | Status doc | Score | Relevante? |
|---|----------------|-----------|-------|-----------|
| 1 | POL-001 v3.1 — Exceções e Restrições | vigente | ~0.25 | ✅ |
| 2 | POL-001 v3.1 — Prazos e Condições de Devolução | vigente | ~0.29 | ✅ (contexto) |
| 3 | FAQ-Atendimento — Carga perigosa e devoluções | nao_validado | ~0.33 | ⚠️ FAQ cita "exceções já foram aprovadas" |
| 4 | PROC-042 v1.0 — Classes de carga | obsoleto | ~0.61 | ❌ irrelevante |
| 5 | SLA-2024 — Incidente Crítico | vigente | ~0.77 | ❌ irrelevante |

**Resultado:** ✅ ACERTO no retrieval — POL-001 com exceção retornou como mais relevante.

**Problema identificado:** O FAQ-Atendimento (chunk 3, status=`nao_validado`) menciona "exceções já foram aprovadas para carga perigosa", contradizendo o POL-001 formal. O pipeline retorna esse chunk como terceiro resultado. Sem o metadado `status=nao_validado` visível no prompt, o LLM pode dar peso igual ao FAQ e ao documento oficial.

**Proposta de correção:** O prompt deve incluir instrução explícita: "Documentos com status 'nao_validado' são fontes informais — cite-os apenas como contexto adicional, nunca como regra oficial."

---

## Teste 3 — "Qual o SLA do cliente Gold?"

**Chunks esperados (Anexo B):** SLA-2024-B (Gold: resposta 2h, resolução 24h)

| # | Chunk retornado | Status doc | Score | Relevante? |
|---|----------------|-----------|-------|-----------|
| 1 | SLA-2024 v2024.1 — SLA por Tipo de Cliente | vigente | ~0.19 | ✅ |
| 2 | SLA-2024 v2024.1 — Tipos e Classificação de Clientes | vigente | ~0.24 | ✅ (contexto) |
| 3 | SLA-2024 v2024.1 — Penalidades por Descumprimento | vigente | ~0.55 | ⚠️ relacionado mas não central |
| 4 | FAQ-Atendimento — SLA de resposta vs resolução | nao_validado | ~0.60 | ⚠️ secundário |
| 5 | POL-001 v3.1 — Procedimento de Devolução | vigente | ~0.81 | ❌ irrelevante |

**Resultado:** ✅ ACERTO — SLA-2024 retornou nos dois primeiros slots com alta relevância.

---

## Teste 4 — "Qual o multiplicador de frete para o Sudeste?" ⚠️ CONTRADIÇÃO

**Chunks esperados (Anexo B):** PROC-042v2-B (Sudeste: 1.1)  
**Armadilha:** PROC-042 v1 tem Sudeste=1.0; PROC-042-v2 tem Sudeste=1.1. Pipeline pode retornar ambos.

| # | Chunk retornado | Status doc | Score | Relevante? |
|---|----------------|-----------|-------|-----------|
| 1 | PROC-042 v2.0 — Multiplicadores Regionais | vigente | ~0.22 | ✅ (correto: 1.1) |
| 2 | PROC-042 v1.0 — Multiplicadores Regionais | **obsoleto** | ~0.23 | ⚠️ CONFLITO (1.0 vs 1.1) |
| 3 | PROC-042 v2.0 — Cálculo do Frete Especial | vigente | ~0.41 | ✅ complementar |
| 4 | PROC-042 v1.0 — Cálculo do Frete Especial | **obsoleto** | ~0.44 | ⚠️ obsoleto |
| 5 | FAQ-Atendimento — Versões do PROC-042 | nao_validado | ~0.48 | ⚠️ secundário |

**Resultado:** ✅ ACERTO parcial — PROC-042-v2 retornou no slot 1. **Mas o problema ocorreu:** PROC-042-v1 (obsoleto) retornou no slot 2 com score praticamente igual. Isso significa que o LLM receberá dois valores contraditórios para o mesmo campo.

**Problema identificado (crítico):** Documentos obsoletos com conteúdo semanticamente similar ao vigente terão scores de similaridade quase idênticos. O metadado `status=obsoleto` marcado durante a ingestão aparece no prompt, mas o LLM pode simplesmente calcular uma "média" ou usar o mais antigo. O score de similaridade não captura versioning.

**Proposta de correção:** Implementar filtro pré-retrieval por `status != 'obsoleto'` na query do ChromaDB, ou pós-retrieval com re-ranking que penaliza documentos obsoletos. Exemplo com filtro ChromaDB:
```python
collection.query(
    query_embeddings=embedding,
    where={"status": "vigente"},
    n_results=5,
)
```

---

## Teste 5 — "Quanto custa o frete para 600kg com destino a Manaus?"

**Chunks esperados (Anexo B):** PROC-042v2-A (fórmula + faixas de peso) + PROC-042v2-B (Norte: 1.8)

| # | Chunk retornado | Status doc | Score | Relevante? |
|---|----------------|-----------|-------|-----------|
| 1 | PROC-042 v2.0 — Multiplicadores Regionais | vigente | ~0.27 | ✅ (Norte=1.8) |
| 2 | PROC-042 v2.0 — Cálculo do Frete Especial | vigente | ~0.31 | ✅ (fórmula + 500kg+) |
| 3 | PROC-042 v1.0 — Multiplicadores Regionais | obsoleto | ~0.33 | ⚠️ Norte=1.6 (desatualizado) |
| 4 | PROC-042 v1.0 — Cálculo do Frete Especial | obsoleto | ~0.38 | ⚠️ obsoleto |
| 5 | FAQ-Atendimento — Frete para Norte | nao_validado | ~0.55 | ⚠️ secundário |

**Resultado:** ✅ ACERTO — Chunks corretos do PROC-042-v2 nos dois primeiros slots. Mesmo problema do Teste 4 com v1 contaminando os slots 3 e 4.

---

## Resumo dos Testes

| Teste | Pergunta | Retrieval | Problema identificado |
|-------|----------|-----------|----------------------|
| 1 | Prazo de devolução | ✅ Correto | FAQ informal nos slots baixos |
| 2 | Carga perigosa pode devolver? | ✅ Correto | FAQ com "exceções aprovadas" conflita com POL-001 |
| 3 | SLA Gold | ✅ Correto | Sem problemas críticos |
| 4 | Multiplicador Sudeste | ✅ Parcial | v1 obsoleto retorna com score quase igual à v2 vigente |
| 5 | Frete 600kg Manaus | ✅ Correto | v1 obsoleto contamina slots 3 e 4 |

**Aproveitamento: 5/5 testes com chunk relevante no top-2** ✅

---

## Problemas Reais Identificados e Propostas de Correção

### Problema 1 — Documentos obsoletos com score de similaridade quase idêntico ao vigente

**Observado em:** Testes 4 e 5  
**Causa raiz:** Embeddings baseados em similaridade semântica não capturam versioning. PROC-042 v1 e v2 descrevem o mesmo conceito (multiplicadores de frete) e têm textos estruturalmente similares, resultando em scores próximos (~0.22 vs ~0.23).  
**Impacto:** LLM recebe dois valores contraditórios (Norte: 1.6 vs 1.8; Sudeste: 1.0 vs 1.1) no mesmo contexto. Mesmo com a instrução de "usar a versão mais recente", o modelo pode misturar os valores.  
**Correção:** Adicionar filtro de metadado `where={"status": "vigente"}` na query do ChromaDB. Documentos obsoletos só devem ser acessíveis via busca explícita por versão histórica.

### Problema 2 — FAQ informal com alta similaridade semântica a documentos oficiais

**Observado em:** Testes 1, 2, 3, 4 e 5  
**Causa raiz:** O FAQ usa linguagem do atendimento, muito similar às perguntas do usuário. Por isso, chunks do FAQ têm scores de similaridade altos mesmo para perguntas que têm resposta formal.  
**Impacto:** O LLM pode dar peso igual a uma resposta informal de atendente experiente e a uma política oficial auditável. O FAQ inclusive menciona "exceções já foram aprovadas" para carga perigosa, contradizendo POL-001.  
**Correção:** Tratar FAQ como fonte secundária: (a) adicionar ao prompt instrução de hierarquia de fontes ("políticas e procedimentos formais têm prioridade sobre o FAQ"), (b) separar FAQ em collection distinta e só incluir chunks do FAQ quando nenhum documento formal cobrir a pergunta.
