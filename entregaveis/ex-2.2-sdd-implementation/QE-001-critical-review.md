# Revisão Crítica — QE-001 (Task: Setup do Endpoint com Validação Zod)

> Revisão realizada pelo Dev após geração assistida. Pontos que precisariam de ajuste antes de um code review real com o Tech Lead.

---

## Ajuste 1 — `history` no schema de validação usa limite de mensagens, não de turnos

**Onde:** `src/functions/query/validator.ts`, linha da validação de `history`

**Problema identificado:**
```typescript
// Código atual
history: z.array(...).max(6, "history is limited to 3 turns (6 messages)")
```

O plan.md especifica "histórico limitado a 3 turnos". Um turno = 1 mensagem do usuário + 1 do assistente = 2 mensagens. Portanto `.max(6)` está correto, mas a mensagem de erro é confusa: diz "3 turns (6 messages)" o que implica que a conversão turno→mensagem é responsabilidade de quem chama, e o schema aceita até 6 mensagens — o que poderia mascarar um bug se o chamador enviar 6 turnos (12 mensagens).

**Correção proposta:**
Renomear o campo para `turns` no schema e validar cada turno como `{ user: string, assistant: string }`, ou aceitar a lista de mensagens e deixar claro no schema que o limite é por mensagem (documentado no schema com `.describe()`). Além disso, a validação no `prompt-builder.ts` (task QE-004) deve truncar para as 3 últimas **pares** de mensagens, não as 6 últimas mensagens individualmente.

```typescript
// Proposta alternativa mais explícita
history: z
  .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1) }))
  .max(6)
  .describe("Últimas 6 mensagens (3 turnos de user+assistant). Mensagens mais antigas são ignoradas pelo prompt-builder.")
  .optional(),
```

---

## Ajuste 2 — Erro de parse do body não registra log com nível e contexto adequados

**Onde:** `src/functions/query/handler.ts`, bloco `try/catch` do `request.json()`

**Problema identificado:**
```typescript
// Código atual — sem log no catch de parse
} catch {
  return {
    status: 400,
    jsonBody: { error: "validation", message: "Request body must be valid JSON", requestId },
  };
}
```

O bloco captura o erro silenciosamente sem registrar nada. Em produção, um volume alto de requests com body malformado pode indicar um cliente com bug ou uma tentativa de fuzzing. Sem log, esse padrão é invisível para monitoramento.

**Correção proposta:**
```typescript
} catch (parseErr) {
  logger.warn({ requestId, parseErr }, "query body parse failed");
  return {
    status: 400,
    jsonBody: { error: "validation", message: "Request body must be valid JSON", requestId },
  };
}
```

**Por que importante:** A seção "Coding Standards" do AGENTS.md (a ser escrita pelo Tech Lead) exigirá log pino em toda falha de validação. Este bloco viola essa regra antecipadamente.

---

## Ajuste 3 — `requestId` gerado localmente, mas não propagado nos headers de resposta

**Onde:** `src/functions/query/handler.ts`, todas as respostas `return { status, jsonBody }`

**Problema identificado:**
O `requestId` aparece no body JSON mas não nos headers HTTP da resposta. Convenção REST padrão (e exigência da maioria das plataformas de APM) é retornar o ID de correlação no header `X-Request-Id` ou `X-Correlation-Id`. Sem isso, correlacionar logs de cliente com logs do servidor requer parsing de body, o que é ineficiente.

**Correção proposta:**
```typescript
return {
  status: 200,
  headers: { "X-Request-Id": requestId },
  jsonBody: response,
};
```

Aplicar em **todas** as respostas do handler (200, 400, 500). Definir o nome do header (`X-Request-Id` ou `X-Correlation-Id`) como constante em `src/shared/config.ts` para ser reutilizado por todos os endpoints.

---

## Itens já corretos (não precisam de ajuste)

- Zero `console.log` — todas as saídas usam `logger` (pino) ✅
- Erros inesperados são capturados no `catch` genérico e retornam 500 sem vazar stack trace ✅
- `AppError` distingue erros de domínio de erros inesperados ✅
- `question` truncada para 100 chars no log — evita que perguntas longas poluam logs ✅
- Tempo de duração (`durationMs`) registrado — permite alertas de latência ✅
- `app.http` registra a rota corretamente com `authLevel: "function"` — não expõe endpoint sem autenticação ✅
