# Tasks — Query Endpoint

> Gerado a partir do `plan.md`. Cada task é atômica: pode ser implementada, testada e revisada de forma independente.
> Aprovação do Tech Lead obrigatória antes de iniciar implementação (Gate 2).

## Status das Tasks

| ID | Título | Status | Estimativa |
|----|--------|--------|------------|
| QE-001 | Setup do endpoint com validação de input (Zod) | ✅ Em implementação | P |
| QE-002 | Geração de embedding via Azure OpenAI | 🔲 Pending | P |
| QE-003 | Busca de chunks no Azure AI Search | 🔲 Pending | M |
| QE-004 | Montagem do prompt com context budget | 🔲 Pending | M |
| QE-005 | Chamada ao GPT-4o e construção da resposta | 🔲 Pending | M |
| QE-006 | Retry com exponential backoff para chamadas Azure | 🔲 Pending | P |
| QE-007 | Testes de integração do endpoint completo | 🔲 Pending | G |

---

## QE-001 — Setup do endpoint com validação de input (Zod)

**Descrição:** Criar o HTTP trigger da Azure Function e o schema de validação Zod para o input (`question`, `sessionId`) e output (`answer`, `source_document`, `confidence`). O endpoint deve responder 400 com mensagem de erro estruturada para inputs inválidos e 200 com o schema de output para inputs válidos (mesmo que a lógica ainda retorne um stub).

**Arquivos afetados:**
- `src/functions/query/handler.ts`
- `src/functions/query/validator.ts`

**Critérios de aceite:**
- `POST /api/query` com `{ "question": "" }` retorna HTTP 400 com `{ "error": "validation", "details": [...] }`
- `POST /api/query` com `question` acima de 500 caracteres retorna HTTP 400
- `POST /api/query` com `{ "question": "Qual o SLA Gold?" }` retorna HTTP 200 (stub ou resposta real)
- Toda chamada gera log pino com `requestId`, `question` (truncado para 100 chars) e status code
- Zero ocorrências de `console.log` no arquivo

**Dependências:** nenhuma (primeira task)
**Estimativa:** P (< 2h)

---

## QE-002 — Geração de embedding via Azure OpenAI

**Descrição:** Implementar `src/services/completion.ts` (função `generateEmbedding`) que recebe a pergunta e retorna o vetor de embedding usando `text-embedding-ada-002` via Azure OpenAI SDK. Deve aplicar retry com exponential backoff (QE-006 pode ser implementada junto ou como dependência).

**Arquivos afetados:**
- `src/services/completion.ts`
- `src/shared/config.ts` (garantir que `AZURE_OPENAI_ENDPOINT` e `AZURE_OPENAI_KEY` estão mapeados)

**Critérios de aceite:**
- Função `generateEmbedding(question: string): Promise<number[]>` exportada e tipada
- Retorna vetor de 1536 dimensões (tamanho padrão do `text-embedding-ada-002`)
- Lança `AppError` com code `EMBEDDING_FAILED` em caso de erro da API (não deixa o erro nativo vazar)
- Teste unitário com mock da API Azure confirma que a função retorna vetor correto

**Dependências:** QE-001 (config de ambiente validada)
**Estimativa:** P (< 2h)

---

## QE-003 — Busca de chunks no Azure AI Search

**Descrição:** Implementar `src/services/search.ts` (função `searchChunks`) que recebe o vetor de embedding e retorna os top-5 chunks mais relevantes do Azure AI Search. Deve aplicar o filtro `vigente eq true` conforme ADR-0003 para excluir documentos obsoletos da busca semântica.

**Arquivos afetados:**
- `src/services/search.ts`

**Critérios de aceite:**
- Função `searchChunks(embedding: number[], topK?: number): Promise<Chunk[]>` exportada e tipada
- `topK` padrão é 5; aceita sobrescrita para testes
- Filtro `vigente eq true` aplicado em **toda** chamada (não pode ser omitido)
- Retorna lista de `Chunk` com campos: `id`, `content`, `source_document`, `section`, `vigente`
- Lança `AppError` com code `SEARCH_FAILED` em caso de erro da API
- Teste unitário com msw confirma que o filtro `vigente eq true` está presente na query

**Dependências:** QE-002
**Estimativa:** M (2-4h)

---

## QE-004 — Montagem do prompt com context budget

**Descrição:** Implementar `src/services/prompt-builder.ts` que monta o array de mensagens para o GPT-4o respeitando o context budget da ADR-0002: system prompt (~4K tokens), chunks (~8K tokens = 5 × ~1.500 tokens), pergunta, e histórico limitado a 3 turnos.

**Arquivos afetados:**
- `src/services/prompt-builder.ts`

**Critérios de aceite:**
- Função `buildPrompt(question: string, chunks: Chunk[], history?: Turn[]): ChatMessage[]` exportada
- System prompt carregado de `/prompts/system-prompt.md` (não hardcoded no código)
- Se a soma de tokens dos chunks ultrapassar 8K, truncar o chunk de menor score (nunca truncar no meio de uma frase)
- Histórico limitado a 3 turnos; turnos mais antigos descartados silenciosamente (sem erro)
- Teste unitário confirma: (a) system prompt presente como primeira mensagem, (b) truncamento de histórico, (c) chunks ordenados por score decrescente

**Dependências:** QE-003
**Estimativa:** M (2-4h)

---

## QE-005 — Chamada ao GPT-4o e construção da resposta

**Descrição:** Implementar `src/services/completion.ts` (função `generateCompletion`) e `src/functions/query/response-builder.ts` que chama o GPT-4o com o prompt montado em QE-004 e constrói o JSON de resposta final com `answer`, `source_document`, `confidence`. O campo `source_document` é **obrigatório** na resposta mesmo que `confidence` seja baixa (guardrail do AGENTS.md).

**Arquivos afetados:**
- `src/services/completion.ts` (nova função `generateCompletion`)
- `src/functions/query/response-builder.ts`
- `src/functions/query/handler.ts` (integrar o fluxo completo)

**Critérios de aceite:**
- Resposta JSON sempre contém `{ answer, source_document, confidence }` — Zod valida o output antes de retornar ao cliente
- `source_document` nunca é `null` ou `undefined` — se o modelo não citar fonte, `response-builder` injeta a fonte do chunk de maior score
- `confidence: "low"` quando o modelo retorna resposta com prefixo de incerteza (ex: "não encontrei")
- Testes de integração com msw cobrem: happy path, resposta com confiança baixa, timeout da API

**Dependências:** QE-004
**Estimativa:** M (2-4h)

---

## QE-006 — Retry com exponential backoff para chamadas Azure

**Descrição:** Implementar utilitário `src/shared/retry.ts` com função `withRetry<T>` que envolve qualquer chamada assíncrona com política de retry: 3 tentativas, backoff exponencial (200ms → 400ms → 800ms), retry apenas em erros 429 (rate limit) e 5xx (servidor). Erros 4xx (exceto 429) não fazem retry.

**Arquivos afetados:**
- `src/shared/retry.ts` (novo arquivo)
- `src/services/completion.ts` (aplicar `withRetry`)
- `src/services/search.ts` (aplicar `withRetry`)

**Critérios de aceite:**
- `withRetry` exportada e genérica: `withRetry<T>(fn: () => Promise<T>, options?: RetryOptions): Promise<T>`
- Tentativas: máximo 3; delays: 200ms, 400ms, 800ms (± jitter de 10%)
- Errors 429 e 5xx fazem retry; erros 400, 401, 403, 404 **não** fazem retry
- Log pino registra cada tentativa com `attempt`, `delay`, `errorCode`
- Teste unitário com timers mockados confirma a sequência correta de delays

**Dependências:** QE-001 (pode ser implementada em paralelo com QE-002/003)
**Estimativa:** P (< 2h)

---

## QE-007 — Testes de integração do endpoint completo

**Descrição:** Criar testes de integração em `tests/integration/query-endpoint.test.ts` que exercitam o fluxo completo do endpoint usando msw para mockar Azure OpenAI e Azure AI Search. Usar fixtures de `tests/fixtures/` para dados de teste realistas do domínio de logística.

**Arquivos afetados:**
- `tests/integration/query-endpoint.test.ts`
- `tests/fixtures/queries.ts` (enriquecer com queries do domínio)
- `tests/fixtures/chunks.ts` (enriquecer com chunks de logística)
- `tests/fixtures/expected-responses.ts` (adicionar respostas esperadas)

**Critérios de aceite:**
- Cobre todos os Verification Criteria do `requirements.md`:
  - VC-01: resposta em < 30s (mock verifica que não há chamadas síncronas bloqueantes)
  - VC-02: 100% das respostas incluem `source_document` — assertion explícita em todo teste
  - VC-03: query sobre carga perigosa + devolução retorna negativa explícita
  - VC-04: query sem match retorna mensagem padrão de "não encontrado"
- Fixtures usam dados reais do domínio (SLAs Gold/Silver/Standard, frete especial, devolução)
- Testes passam sem nenhuma chamada real a APIs Azure (tudo mockado com msw)

**Dependências:** QE-001 a QE-005
**Estimativa:** G (> 4h)
