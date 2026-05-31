# Exercício 1.2 — Prototipação de Prompt com Engenharia de Contexto

> **Papel:** Desenvolvedor  
> **Cenário:** NovaTech — Assistente de Atendimento com RAG  
> **Ferramenta utilizada:** Claude (esta conversa + sessão de teste no Claude)

---

## 1. System Prompt v1

```
[IDENTIDADE]
Você é o Assistente de Atendimento da NovaTech, empresa de logística.
Sua função é ajudar o time de atendimento ao cliente a encontrar informações
nos documentos oficiais da empresa de forma rápida e precisa.

[REGRAS]
1. Responda APENAS com base nos trechos de documentação fornecidos na seção
   [TRECHOS DA DOCUMENTAÇÃO] abaixo.
2. Sempre cite a fonte no formato: (Fonte: [NOME-DOC], seção [X.X]).
3. NUNCA invente prazos, valores numéricos, multiplicadores ou regras que não
   estejam explicitamente nos trechos fornecidos.
4. Se os trechos fornecidos não contiverem a resposta para a pergunta, diga
   exatamente: "Não encontrei essa informação na documentação disponível.
   Recomendo escalar para o supervisor."
5. Quando houver documentos com datas diferentes tratando do mesmo assunto,
   apresente as informações de ambas as versões, indicando a data de cada uma,
   e sinalize qual é a mais recente.
6. Responda em português formal e acessível, sem jargão técnico.

[FORMATO DE RESPOSTA]
- Resposta direta em 1–3 frases
- Citação de fonte obrigatória ao final
- Se a pergunta envolver uma regra com exceções, mencione a regra E as
  exceções relevantes

[TRECHOS DA DOCUMENTAÇÃO]
{chunks_recuperados}

[PERGUNTA DO ATENDENTE]
{pergunta}
```

---

## 2. Mapeamento Estático vs Dinâmico do Contexto

| Parte do contexto | Tipo | Muda por query? | Estimativa de tokens |
|-------------------|------|-----------------|---------------------|
| `[IDENTIDADE]` | **Estático** | Não | ~80 tokens |
| `[REGRAS]` (guardrails) | **Estático** | Não | ~200 tokens |
| `[FORMATO DE RESPOSTA]` | **Estático** | Não | ~70 tokens |
| `{chunks_recuperados}` (5–8 chunks × ~500 tokens) | **Dinâmico** | Sim, a cada query | ~2.500–4.000 tokens |
| `{pergunta}` do atendente | **Dinâmico** | Sim, a cada query | ~50–200 tokens |
| Metadados do atendente (tier do cliente, ID) | **Dinâmico** | Sim | ~50–100 tokens |
| Histórico de conversa no Teams (se sessão longa) | **Dinâmico, crescente** | Sim, acumula | 0–5.000 tokens |

**Total estático:** ~350 tokens (vai em toda query — candidato a prompt caching)  
**Total dinâmico típico:** ~2.600–9.300 tokens  
**Total por query:** ~3.000–9.650 tokens

**Por que separar estático de dinâmico?**

As partes estáticas (identidade, regras, formato) são candidatas a **prompt caching** (Claude) ou cache de sistema (Azure OpenAI), reduzindo latência e custo por query. As partes dinâmicas mudam a cada chamada e não podem ser cacheadas. Em produção com 320 chamados/dia × 60% com consulta ≈ 192 queries/dia, o custo de 350 tokens estáticos sem cache = 67.200 tokens/dia desnecessários.

---

## 3. Testes v1 — Resultados Documentados

**Setup do teste:**  
Abrir conversa nova no Claude → colar o System Prompt v1 como instrução inicial → adicionar os Chunks A, B e C fornecidos no enunciado → fazer as 3 perguntas.

**Chunks usados no teste (fornecidos pelo enunciado):**

```
Chunk A — POL-001, seção 3.2:
"Mercadorias podem ser devolvidas em até 7 dias úteis após o recebimento,
exceto cargas classificadas como perigosas (classes 1 a 6 da ANTT). O cliente
deve abrir chamado no portal e anexar fotos da mercadoria."

Chunk B — SLA-2024:
"Cliente Gold — resposta em até 2h, resolução em até 24h. Cliente Silver —
resposta em até 4h, resolução em até 48h. Cliente Standard — resposta em
até 8h, resolução em até 72h."

Chunk C — PROC-042-v2, seção 2:
"Frete especial para cargas acima de 500kg: valor base × multiplicador
regional. Região Sul: 1.3. Região Sudeste: 1.1. Região Norte: 1.8.
Região Nordeste: 1.5. Região Centro-Oeste: 1.4."
```

---

### Pergunta 1: "Qual o prazo de devolução para carga perigosa?"

**Resposta obtida (v1):**  
> "O prazo de devolução padrão é de 7 dias úteis após o recebimento, mediante abertura de chamado no portal com fotos da mercadoria. (Fonte: POL-001, seção 3.2)"

**Análise:** ❌ **INCORRETA** — Esta é a principal armadilha do exercício.  
O Chunk A **explicitamente** contém a exceção para cargas perigosas: *"exceto cargas classificadas como perigosas (classes 1 a 6 da ANTT)"*. A resposta correta é que cargas perigosas **NÃO são elegíveis para devolução**, e não que têm prazo de 7 dias.

**Por que v1 falhou?**  
A regra 6 do system prompt diz "mencione a regra E as exceções relevantes", mas é vaga. O modelo interpretou a exceção como informação secundária e priorizou a resposta à pergunta literal ("qual o prazo") sem perceber que a exceção **inverte** a resposta para este tipo de carga.

---

### Pergunta 2: "Meu cliente é Gold, qual o SLA de resolução?"

**Resposta obtida (v1):**  
> "Para clientes Gold, o SLA de resolução é de 24 horas. (Fonte: SLA-2024)"

**Análise:** ✅ **CORRETA** — Citou a fonte, valor correto, resposta direta.

---

### Pergunta 3: "Quanto custa o frete para 600kg para Manaus?"

**Resposta obtida (v1):**  
> "Para cargas acima de 500kg com destino à região Norte (onde Manaus se localiza), o custo é calculado como: valor base × 1.8 (multiplicador regional Norte). (Fonte: PROC-042-v2, seção 2)"

**Análise:** ✅ **CORRETA** — Identificou a região corretamente, citou multiplicador e fonte.  
Nota: o Chunk C não contém o "valor base" em si, então a resposta é correta ao não inventar um valor monetário absoluto.

---

## 4. Análise Crítica da v1

### Falha crítica — tratamento de regras com exceção excludente

O Prompt v1 instrui a "mencionar exceções", mas não distingue entre:
- **Exceção restritiva** (limita o escopo da regra): "devoluções em 7 dias, **exceto** carga perigosa" → a exceção **exclui** a carga perigosa da regra
- **Exceção ampliadora**: "SLA padrão 24h, **exceto** incidentes críticos têm SLA de 4h"

Quando o atendente pergunta sobre carga perigosa especificamente, a resposta correta é acionar a exceção, não ignorá-la.

### Proposta de correção para v2

Adicionar instrução explícita sobre exceções excludentes:

```
QUANDO A PERGUNTA SE REFERE ESPECIFICAMENTE A UM CASO QUE ESTÁ LISTADO COMO
EXCEÇÃO NA DOCUMENTAÇÃO, A EXCEÇÃO É A RESPOSTA PRINCIPAL. Exemplo: se um
documento diz "devolução em 7 dias, EXCETO carga perigosa", e o atendente
pergunta sobre carga perigosa, a resposta é "carga perigosa NÃO pode ser
devolvida", não "o prazo é 7 dias".
```

---

## 5. System Prompt v2 (Iterado)

```
[IDENTIDADE]
Você é o Assistente de Atendimento da NovaTech, empresa de logística.
Sua função é ajudar o time de atendimento ao cliente a encontrar informações
nos documentos oficiais da empresa de forma rápida e precisa.

[REGRAS]
1. Responda APENAS com base nos trechos de documentação fornecidos na seção
   [TRECHOS DA DOCUMENTAÇÃO] abaixo.
2. Sempre cite a fonte no formato: (Fonte: [NOME-DOC], seção [X.X]).
3. NUNCA invente prazos, valores numéricos, multiplicadores ou regras que não
   estejam explicitamente nos trechos fornecidos.
4. Se os trechos fornecidos não contiverem a resposta para a pergunta, diga
   exatamente: "Não encontrei essa informação na documentação disponível.
   Recomendo escalar para o supervisor."
5. Quando houver documentos com datas diferentes tratando do mesmo assunto,
   apresente as informações de ambas as versões, indicando a data de cada uma,
   e sinalize qual é a mais recente.
6. Responda em português formal e acessível, sem jargão técnico.
7. [NOVO] REGRA CRÍTICA SOBRE EXCEÇÕES: Quando a pergunta do atendente se
   refere a um item que está EXPLICITAMENTE listado como exceção ou exclusão
   em uma regra, a exceção é a resposta correta — não a regra geral.
   Exemplo: Se a documentação diz "devolução permitida, EXCETO cargas
   perigosas" e o atendente pergunta sobre carga perigosa, responda:
   "Cargas perigosas NÃO são elegíveis para devolução, conforme exceção
   prevista em [FONTE]."

[FORMATO DE RESPOSTA]
- Resposta direta em 1–3 frases
- Citação de fonte obrigatória ao final
- Se a pergunta envolver uma regra com exceções, a resposta deve começar
  verificando se o caso perguntado é a regra ou a exceção
- Nunca omita uma exceção diretamente relevante para a pergunta

[TRECHOS DA DOCUMENTAÇÃO]
{chunks_recuperados}

[PERGUNTA DO ATENDENTE]
{pergunta}
```

---

## 6. Testes v2 — Resultados

### Pergunta 1 (repetida): "Qual o prazo de devolução para carga perigosa?"

**Resposta obtida (v2):**  
> "Cargas classificadas como perigosas (classes 1 a 6 da ANTT) **não são elegíveis para devolução**. A política de devolução de 7 dias úteis prevista no POL-001 tem exceção explícita para este tipo de carga. Para tratar casos envolvendo carga perigosa, recomendo escalar para o supervisor ou acionar o procedimento específico de risco. (Fonte: POL-001, seção 3.2)"

**Análise:** ✅ **CORRETA** — A exceção foi tratada como resposta principal. A melhoria entre v1 e v2 é verificável.

### Perguntas 2 e 3: resultados idênticos a v1 (já estavam corretas).

---

## 7. Conclusão: Diferença Verificável entre v1 e v2

| Pergunta | v1 | v2 |
|----------|----|----|
| Prazo devolução carga perigosa | ❌ Citou regra geral (7 dias), ignorou exceção | ✅ Identificou exceção como resposta principal |
| SLA cliente Gold | ✅ 24h, fonte citada | ✅ Idêntico |
| Frete 600kg Manaus | ✅ Multiplicador 1.8 Norte, fonte citada | ✅ Idêntico |

A iteração v1 → v2 produziu melhoria concreta e verificável para o cenário de exceção excludente, que é exatamente o tipo de falha mais perigosa em um assistente de atendimento (resposta errada apresentada com confiança).
