# dgs-ai-first

Repositório de entregáveis do **Cenário 2 — Fase de Estruturação do Trabalho** da trilha DGS AI First.

---

## Papel: Desenvolvedor

### Exercício 2.1 — Configuração e Uso Real de MCP Servers

**Objetivo:** Configurar MCP servers locais e gratuitos para dar aos agentes de IA acesso ao repositório, documentação e corpus de busca.

**Entregáveis:**

| Arquivo | Descrição |
|---------|-----------|
| [mcp-architecture.md](entregaveis/ex-2.1-mcp-servers/mcp-architecture.md) | Documento de arquitetura com mapeamento de servers, justificativa de least privilege por server, e análise de riscos de segurança |
| [mcp.json](entregaveis/ex-2.1-mcp-servers/mcp.json) | Configuração final dos MCP servers (filesystem-rw, filesystem-docs-readonly, filesystem-corpus-readonly, git, memory) |
| [mcp-evidence.mjs](entregaveis/ex-2.1-mcp-servers/mcp-evidence.mjs) | Script de evidência que demonstra leitura de docs e chunks via MCP |
| [evidencia-ex21-readonly.txt](entregaveis/ex-2.1-mcp-servers/evidencia-ex21-readonly.txt) | Output da execução real comprovando funcionamento dos servers |

**Destaques:**
- 5 MCP servers configurados: `filesystem-rw`, `filesystem-docs-readonly`, `filesystem-corpus-readonly`, `git`, `memory`
- Documentação de negócio (`docs/novatech/`) e corpus de chunks (`data/retrieval-corpus/`) em **read-only** por segurança
- Server `everything` excluído por não atender necessidade real e aumentar superfície de ataque
- Riscos mapeados: exposição de `.env` por escopo amplo, escrita sem gate de revisão

---

### Exercício 2.2 — Implementação de Spec com Spec Driven Development

**Objetivo:** Converter o `plan.md` do query endpoint em tasks atômicas e implementar a primeira task usando GitHub Copilot.

**Entregáveis:**

| Arquivo | Descrição |
|---------|-----------|
| [tasks.md](entregaveis/ex-2.2-sdd-implementation/tasks.md) | Decomposição do plan em 7 tasks atômicas (QE-001 a QE-007) com critérios de aceite verificáveis |
| [handler.v1-copilot.ts](entregaveis/ex-2.2-sdd-implementation/handler.v1-copilot.ts) | Código original gerado pelo Copilot |
| [handler.v2-corrigido.ts](entregaveis/ex-2.2-sdd-implementation/handler.v2-corrigido.ts) | Código após aplicar correções da revisão crítica |
| [handler.ts](entregaveis/ex-2.2-sdd-implementation/handler.ts) | Versão final do handler (com todos os ajustes) |
| [validator.ts](entregaveis/ex-2.2-sdd-implementation/validator.ts) | Schema de validação Zod para o endpoint |
| [QE-001-critical-review.md](entregaveis/ex-2.2-sdd-implementation/QE-001-critical-review.md) | Revisão crítica identificando 3 ajustes necessários no código do Copilot |

**Destaques:**
- Tasks atômicas com IDs únicos (QE-001 a QE-007), dependências explícitas e estimativas (P/M/G)
- Revisão crítica identificou 3 ajustes reais:
  1. Schema de `history` confuso (turnos vs mensagens)
  2. Erro de parse do body sem log
  3. `requestId` não propagado nos headers HTTP

---

### Exercício 2.3 — Definição de Estratégia de Skills do Projeto

**Objetivo:** Definir a árvore de skills do projeto e criar a skill Foundation mais importante.

**Entregáveis:**

| Arquivo | Descrição |
|---------|-----------|
| [skills-tree.md](entregaveis/ex-2.3-skills-strategy/skills-tree.md) | Árvore completa de skills (Foundation → Domain → Artifact) com mapeamento de criação/consumo por papel |
| [typescript-conventions.md](entregaveis/ex-2.3-skills-strategy/typescript-conventions.md) | SKILL.md Foundation com regras prescritivas, exemplos DO/DON'T e 7 anti-padrões de LLMs |
| [skill-test-resultado.md](entregaveis/ex-2.3-skills-strategy/skill-test-resultado.md) | Resultado do teste da skill com Copilot (antes e depois) |

**Destaques:**

**Árvore de Skills:**
```
skills/
├── foundation/
│   ├── typescript-conventions.md   ← BASE
│   ├── error-handling.md
│   └── project-structure.md
├── domain/
│   ├── azure-functions-endpoint.md
│   ├── azure-ai-search-integration.md
│   ├── react-components.md
│   └── testing-patterns.md
└── artifact/
    ├── create-rag-endpoint.md
    ├── create-integration-test.md
    └── create-react-card.md
```

**Anti-padrões de LLMs documentados na skill:**
1. `as SomeType` sem validação prévia
2. `console.log` em vez de pino
3. Imports sem extensão `.js` em ESM
4. `try/catch` vazio ou com `catch (err: any)`
5. Retorno implícito `undefined` em funções assíncronas
6. `instanceof AppError` em vez de `isAppError(err)`
7. Logar só `err.message` em vez do objeto completo

**Teste da skill:** O Copilot corrigiu `instanceof` → `isAppError()` e passou a logar o objeto de erro completo após carregar a skill.

---

## Estrutura do Repositório

```
entregaveis/
├── ex-2.1-mcp-servers/          # Configuração MCP
├── ex-2.2-sdd-implementation/   # Tasks e código do endpoint
└── ex-2.3-skills-strategy/      # Árvore e skill Foundation
materials/                       # Documentos de apoio e avaliação
```