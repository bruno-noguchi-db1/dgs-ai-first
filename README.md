# dgs-ai-first

Repositório de entregáveis do programa **AI First** — cenário 3. O trabalho foca em revisão de código gerado por IA (GitHub Copilot), aplicação de guardrails determinísticos sobre saídas de LLM e conformidade com as regras do projeto definidas no AGENTS.md.

---

## Estrutura de entregáveis

```
entregaveis/
├── src/
│   └── services/
│       └── response-validator.ts        # módulo original (pré-revisão)
├── 3.1/
│   ├── entregavel-3.1.md                # code review documentado + distinção determinístico vs probabilístico
│   └── response-validator.ts            # módulo corrigido
└── 3.2/
    ├── code-review.md                   # revisão comparativa (humano vs Claude)
    └── feedback-handler-codigo-corrigido.ts  # módulo reescrito seguindo AGENTS.md
```

---

## Entregável 3.1 — Code Review: `response-validator.ts`

Revisão do módulo de validação de respostas do assistente de IA, que aplica guardrails determinísticos sobre o output do LLM antes de retorná-lo ao usuário.

**Problema 1 — `SAFE_DEFAULT_RESPONSE` viola o próprio schema** | Bug + Type Safety

O objeto de resposta segura definia `source_document: ''`, violando a restrição `z.string().min(1)` do schema Zod. O `as AssistantResponse` (type assertion) suprimia o erro no TypeScript em vez de declarar o tipo explicitamente, ocultando a inconsistência em tempo de compilação.

Correção: `source_document` passou a usar `'N/A'`, o `as` foi substituído por anotação de tipo explícita (`: AssistantResponse`), e o schema recebeu `.refine()` para rejeitar também strings compostas apenas de espaços.

**Problema 2 — Guardrail-2 não cobre plural, gênero e sinônimos** | Lógica / Segurança

A detecção de "carga perigosa + devolução" usava `.includes('carga perigosa')` e `.includes('devolucao')` — strings literais que não cobrem `'cargas perigosas'`, `'retorno'`, `'devolver'` ou `'retornar'`. Uma resposta como _"cargas perigosas podem ser retornadas ao remetente"_ passaria pelos dois guardrails sem bloqueio.

Correção: strings únicas substituídas por arrays `DANGEROUS_CARGO_PATTERNS` e `RETURN_PATTERNS`, verificados via `.some()`, cobrindo variações de número, gênero e sinônimos do domínio logístico.

**Distinção determinístico vs probabilístico:** o prompt instrui o LLM (sistema probabilístico, saída variável), enquanto o `validateResponse` aplica as mesmas regras toda vez, na mesma ordem, independentemente do que o modelo responda — os guardrails não confiam no modelo, verificam sua saída após o fato.

---

## Entregável 3.2 — Code Review: `feedback-handler.ts` (gerado pelo Copilot)

Revisão de um Azure Function gerado pelo GitHub Copilot contra as regras obrigatórias do AGENTS.md, seguida de reescrita completa do módulo.

**4 violações identificadas (humano e Claude concordaram em todas):**

| # | Problema | Regra violada |
|---|----------|---------------|
| 1 | `request.json() as any` sem validação Zod | TypeScript strict mode + Zod obrigatório |
| 2 | `console.log` no lugar de pino | pino obrigatório, nunca console.log |
| 3 | `JSON.stringify(feedback)` logava `attendantEmail` | nunca logar dados pessoais (LGPD) |
| 4 | `require('@azure/cosmos')` dinâmico dentro do handler | imports estáticos no topo |

**Achado adicional do Claude (não identificado na revisão humana):** `process.env.COSMOS_CONNECTION_STRING` sem guarda — em TypeScript strict, o valor é `string | undefined`; passar `undefined` ao construtor do `CosmosClient` causa falha em runtime sem mensagem clara.

**Módulo reescrito** (`feedback-handler-codigo-corrigido.ts`) aplica todas as correções: schema Zod com `rating` validado entre 1 e 5, pino com logs sem PII, imports estáticos, `CosmosClient` instanciado fora do handler para reutilização de conexão entre execuções quentes, e guard explícito na variável de ambiente.