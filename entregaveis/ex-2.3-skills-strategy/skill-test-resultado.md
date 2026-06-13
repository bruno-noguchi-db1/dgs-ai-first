# Teste da Skill typescript-conventions — Resultado

## O que o Copilot gerou SEM a skill (skill-test-sem-skill.ts)

| Regra da skill | Seguida? | Observação |
|---|---|---|
| imports com extensão .js | ✅ | Copilot já incluiu `.js` nos imports relativos (`../shared/logger.js`, `../shared/errors.js`). Provavelmente por ter visto o padrão nos arquivos existentes do projeto no contexto. |
| pino em vez de console.log | ✅ | Usou `logger.debug()` e `logger.error()` corretamente — sem nenhum `console.log`. |
| catch (err: unknown) | ✅ | Tipagem `unknown` no catch block correta. |
| AppError para erros externos | ⚠️ | Erro do Azure OpenAI encapsulado em `AppError` ✅, mas o narrowing usou `err instanceof AppError` em vez de `isAppError(err)`. `instanceof` pode falhar em contextos ESM com múltiplos módulos. |
| retorno tipado explícito | ✅ | `Promise<number[]>` declarado explicitamente na assinatura da função exportada. |
| logging com contexto estruturado | ⚠️ | Logou `{ error: errorMessage }` (string da mensagem). Perdeu o objeto de erro original — sem stack trace no log. |

## O que o Copilot gerou COM a skill (skill-test-com-skill.ts)

| Regra da skill | Seguida? | Observação |
|---|---|---|
| imports com extensão .js | ✅ | Manteve `.js` nos imports. Importou `isAppError` adicionalmente (necessário para o narrowing correto). |
| pino em vez de console.log | ✅ | Manteve uso de `logger.debug()` e `logger.error()`. |
| catch (err: unknown) | ✅ | Manteve `catch (err: unknown)`. |
| AppError para erros externos | ✅ | Corrigiu para `isAppError(err)` no narrowing — padrão do projeto, seguro em ESM. |
| retorno tipado explícito | ✅ | Manteve `Promise<number[]>`. |
| logging com contexto estruturado | ✅ | Corrigiu para `{ err, textLength: text.length }` — passa o objeto de erro completo (stack trace preservado) e adiciona campo de contexto relevante para debugging. |

## Regras que o Copilot ainda ignorou mesmo com a skill

Nenhuma regra foi ignorada na segunda rodada — a skill foi eficaz. No entanto, dois padrões **só foram seguidos porque já estavam estabelecidos no contexto do projeto** (não pelo texto da skill em si):

- **imports com `.js`**: o Copilot acertou mesmo sem a skill, pois os arquivos existentes no projeto já usam esse padrão. A skill não foi o fator determinante aqui.
- **pino sem console.log**: mesmo motivo — o `logger` importado de `../shared/logger.js` já estava visível no contexto.

Conclusão: **as duas melhorias reais atribuíveis à skill foram `isAppError()` e o log do objeto de erro completo**. O restante o Copilot inferiu do contexto do repositório.

## Atualização na skill

Dois anti-padrões adicionados em `skills/foundation/typescript-conventions.md`:

1. **`instanceof AppError` em vez de `isAppError()`** — LLMs geram `instanceof` por ser mais familiar, mas em ESM com importações de múltiplos módulos o prototype chain pode ser diferente. Usar sempre `isAppError()`.

2. **`{ error: err.message }` em vez de `{ err }` no logger** — LLMs costumam logar só a string da mensagem. Passar o objeto de erro original preserva o stack trace no pino.
