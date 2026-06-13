# SKILL — TypeScript Conventions (Foundation)

## Contexto

Esta é a skill Foundation do projeto NovaTech Assistant. **Toda outra skill do projeto depende desta.** Leia-a antes de gerar qualquer arquivo TypeScript no repositório. Aplica-se a todos os arquivos em `src/`, `tests/` e scripts utilitários.

**Quando esta skill se aplica:** Sempre que um agente for gerar ou modificar código TypeScript neste projeto.

---

## Regras Prescritivas

### Configuração de compilador

- **DEVE** usar `strict: true` em todo o projeto (já configurado em `tsconfig.json` — não sobrescrever).
- **DEVE** usar `"type": "module"` no `package.json` (ESM, não CommonJS).
- **DEVE** usar extensão `.js` nos imports relativos mesmo que o arquivo-fonte seja `.ts`:
  ```typescript
  // CORRETO
  import { logger } from "../../shared/logger.js";
  // ERRADO
  import { logger } from "../../shared/logger";
  ```

### Tipagem

- **DEVE** declarar tipos explícitos para parâmetros de função e retornos em funções exportadas. Inferência é permitida para variáveis locais.
- **NÃO DEVE** usar `any`. Para tipos desconhecidos de inputs externos, usar `unknown` e fazer narrowing.
- **DEVE** preferir `interface` para shapes de objetos e `type` para unions/intersections.
- **NÃO DEVE** usar `!` (non-null assertion) sem comentário explicando por que é seguro.

### Nomenclatura

| Artefato | Convenção | Exemplo |
|----------|-----------|---------|
| Variáveis e funções | `camelCase` | `buildPrompt`, `requestId` |
| Tipos e interfaces | `PascalCase` | `QueryRequest`, `Chunk` |
| Constantes de módulo | `SCREAMING_SNAKE_CASE` | `MAX_HISTORY_TURNS` |
| Arquivos | `kebab-case` | `prompt-builder.ts` |
| Classes (raras) | `PascalCase` | `AppError` |

### Imports

- **DEVE** ordenar imports em 3 blocos separados por linha em branco: (1) Node.js built-ins, (2) dependências externas, (3) imports relativos internos.
- **NÃO DEVE** usar imports de barril (`index.ts`) que re-exportam tudo — imports explícitos por arquivo.

### Logging

- **NÃO DEVE** usar `console.log`, `console.error`, `console.warn` em nenhum arquivo de produção em `src/`.
- **DEVE** usar `logger` de `src/shared/logger.ts` (instância pino) para todos os logs.
- **DEVE** incluir contexto estruturado no log: `logger.info({ requestId, field }, "message")`.
- Mensagem de log em inglês; campos de contexto em inglês.

### Tratamento de erros

- **DEVE** usar `AppError` (`src/shared/errors.ts`) para erros de domínio com código explícito.
- **NÃO DEVE** deixar erros nativos de APIs externas (Azure SDK) vazar para o caller sem ser encapsulados em `AppError`.
- **DEVE** fazer `catch (err: unknown)` — nunca `catch (err: any)` ou `catch (err: Error)` sem narrowing.

---

## Exemplos

### DO — Função exportada bem tipada com logging correto

```typescript
import { randomUUID } from "crypto";

import { z } from "zod";

import { logger } from "../shared/logger.js";
import { AppError } from "../shared/errors.js";
import type { QueryRequest } from "../shared/types.js";

const MAX_QUESTION_LENGTH = 500;

export async function validateRequest(raw: unknown): Promise<QueryRequest> {
  const schema = z.object({
    question: z.string().min(1).max(MAX_QUESTION_LENGTH),
    sessionId: z.string().uuid().optional(),
  });

  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new AppError("VALIDATION_ERROR", "Invalid request", 400, result.error.errors);
  }

  logger.debug({ sessionId: result.data.sessionId }, "request validated");
  return result.data;
}
```

### DON'T — Uso de `any`, `console.log` e erro sem tipo

```typescript
// ❌ ERRADO
export async function validateRequest(raw: any) {  // any proibido
  try {
    return JSON.parse(raw);
  } catch (e) {                                     // e: any implícito
    console.log("error", e);                        // console.log proibido
    throw e;                                        // erro nativo vazando sem contexto
  }
}
```

---

## Anti-padrões comuns gerados por LLMs

1. **`as SomeType` sem validação prévia:** LLMs tendem a fazer type casts sem verificar o dado. No projeto, todo dado externo passa por Zod antes de ser tratado como tipado.

2. **`console.log` para debug:** A convenção pino está no AGENTS.md. LLMs sem esse contexto sempre geram `console.log`. A skill deve ser carregada antes de gerar qualquer código com logging.

3. **Imports sem extensão `.js`:** Em projetos ESM com TypeScript, o compilador não adiciona extensão automaticamente. LLMs frequentemente omitem `.js` nos imports relativos.

4. **`try/catch` vazio ou com `catch (err: any)`:** LLMs geram catch blocks que engolam o erro sem log. Todo catch deve registrar e relançar ou converter em `AppError`.

5. **Retorno implícito `undefined` em funções assíncronas:** LLMs às vezes geram `async function foo()` sem tipo de retorno explícito quando o retorno pode ser `undefined`. Com `strict: true`, isso gera erros de compilação inesperados.

6. **`err instanceof AppError` em vez de `isAppError(err)`:** LLMs geram `instanceof` por familiaridade, mas em ESM com múltiplos módulos o prototype chain pode diferir entre bundles. Usar sempre o type guard `isAppError()` de `src/shared/errors.ts`.
   ```typescript
   // ❌ ERRADO
   if (err instanceof AppError) { throw err; }
   // ✅ CORRETO
   if (isAppError(err)) { throw err; }
   ```

7. **Logar só a mensagem do erro em vez do objeto:** LLMs frequentemente geram `logger.error({ error: err.message }, "...")`. Isso descarta o stack trace. Passar o objeto de erro completo e adicionar campos de contexto relevantes:
   ```typescript
   // ❌ ERRADO — perde stack trace
   logger.error({ error: err.message }, "failed");
   // ✅ CORRETO — preserva stack trace e adiciona contexto
   logger.error({ err, requestId, inputLength: text.length }, "failed");
   ```
