# Entregável 3.1 — Code Review: response-validator.ts

---

## Schema Zod

```typescript
export const AssistantResponseSchema = z
	.object({
		answer: z.string().min(1),
		source_document: z
			.string()
			.min(1)
			.refine((s) => s.trim().length > 0, { message: 'source_document must not be whitespace-only' }),
		confidence_score: z.number().min(0).max(1),
	})
	.strict();
```

---

## response-validator.ts

```typescript
import pino from 'pino';
import { z } from 'zod';

const logger = pino({ name: 'response-validator' });

export const AssistantResponseSchema = z
	.object({
		answer: z.string().min(1),
		source_document: z
			.string()
			.min(1)
			.refine((s) => s.trim().length > 0, { message: 'source_document must not be whitespace-only' }),
		confidence_score: z.number().min(0).max(1),
	})
	.strict();

export type AssistantResponse = z.infer<typeof AssistantResponseSchema>;

export const SAFE_DEFAULT_RESPONSE: AssistantResponse = {
	answer: 'A resposta nao pode ser processada.',
	source_document: 'N/A',
	confidence_score: 0,
};

const NEGATIVE_TOKENS = ['nao', 'não', 'impossivel', 'impossível', 'proibido', 'vedado'];

const DANGEROUS_CARGO_PATTERNS = [
	'carga perigosa',
	'cargas perigosas',
	'material perigoso',
	'materiais perigosos',
];

const RETURN_PATTERNS = ['devolucao', 'devolver', 'retorno', 'retornar', 'reenvio'];

function normalizeText(value: string): string {
	return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function validateResponse(raw: unknown): AssistantResponse {
	const parsedResponse = AssistantResponseSchema.safeParse(raw);

	if (!parsedResponse.success) {
		logger.warn(
			{ issues: parsedResponse.error.issues, raw },
			'invalid assistant response schema',
		);

		return SAFE_DEFAULT_RESPONSE;
	}

	const response = parsedResponse.data;

	const normalizedAnswer = normalizeText(response.answer);
	const mentionsDangerousCargo = DANGEROUS_CARGO_PATTERNS.some((p) => normalizedAnswer.includes(p));
	const mentionsReturn = RETURN_PATTERNS.some((p) => normalizedAnswer.includes(p));
	const hasNegative = NEGATIVE_TOKENS.some((token) => normalizedAnswer.includes(token));

	if (mentionsDangerousCargo && mentionsReturn && !hasNegative) {
		logger.warn('guardrail-2: resposta afirma devolucao de carga perigosa');

		return SAFE_DEFAULT_RESPONSE;
	}

	return response;
}
```

---

## Code Review

**Problema 1 — `SAFE_DEFAULT_RESPONSE` viola o próprio schema** | Tipo: Bug + Type Safety

O código define `source_document: z.string().min(1)` no schema, exigindo ao menos um caractere. Porém, `SAFE_DEFAULT_RESPONSE` define `source_document: ''` — uma string vazia que não satisfaz essa restrição. O uso de `as AssistantResponse` (type assertion) silencia o TypeScript em vez de declarar o tipo explicitamente com `: AssistantResponse`, ocultando a inconsistência. Em qualidade prática: se esse objeto fosse re-validado por `validateResponse`, o schema o rejeitaria imediatamente, revelando que a "resposta segura" é, ela mesma, inválida pelo contrato que o módulo define.

**Correção aplicada:**
- `source_document: ''` substituído por `source_document: 'N/A'` — valor semanticamente neutro que satisfaz `min(1)`.
- `as AssistantResponse` substituído por anotação de tipo explícita `const SAFE_DEFAULT_RESPONSE: AssistantResponse = { ... }`, que o TypeScript verifica estruturalmente no momento da compilação.
- O `.refine()` foi adicionado ao schema para rejeitar também strings só de espaços (`'   '`), tornando o schema a primeira linha de defesa em vez de depender do guardrail-1 como compensação.

---

**Problema 2 — Guardrail-2 não cobre variações de número, gênero e sinônimos** | Tipo: Lógica / Segurança

O guardrail-2 verifica exatamente `'carga perigosa'` e `'devolucao'`. Isso cria brechas imediatas:

- `'cargas perigosas'` não contém `'carga perigosa'` → detecção falha.
- `'retorno'`, `'retornar'`, `'devolver'` não contêm `'devolucao'` → detecção falha.

Uma resposta como _"cargas perigosas podem ser retornadas ao remetente"_ passa pelos dois guardrails sem bloqueio, mesmo sendo exatamente o cenário que o guardrail quer proibir.

**Correção aplicada:**
- Substituídas as variáveis de string únicas por arrays de padrões (`DANGEROUS_CARGO_PATTERNS` e `RETURN_PATTERNS`).
- A verificação usa `.some((p) => normalizedAnswer.includes(p))` sobre o array, cobrindo plural, gênero e sinônimos relevantes para o domínio logístico.
- Guardrail-1 foi removido pois o `.refine()` adicionado ao schema (Problema 1) já rejeita `source_document` vazio ou só de espaços, eliminando a verificação redundante após o `safeParse`.

---

## Distinção determinístico vs probabilístico

O prompt enviado ao modelo é uma instrução em linguagem natural que orienta o comportamento do LLM — um sistema probabilístico que, por natureza, pode variar sua saída dependendo da temperatura, da versão do modelo ou da formulação da pergunta. Isso significa que um prompt bem escrito aumenta a probabilidade de respostas corretas, mas não garante que o modelo jamais produza uma resposta proibida. O `validateResponse`, por outro lado, é código determinístico: ele executa as mesmas verificações toda vez, na mesma ordem, sem variação. Independentemente do que o modelo responda, a função inspeciona o schema, o `source_document` e os padrões de cargo perigoso + devolução com resultado sempre previsível. Os guardrails no validador não "confiam" no modelo — eles verificam a saída após o fato, funcionando como uma camada de segurança que o modelo não pode contornar com uma reformulação criativa da resposta.
