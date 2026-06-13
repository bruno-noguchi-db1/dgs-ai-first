# Árvore de Skills — NovaTech Assistant

## Hierarquia Foundation → Domain → Artifact

As skills seguem dependência em cascata: toda skill Domain depende das skills Foundation; toda skill Artifact depende de ao menos uma skill Domain.

```
skills/
├── foundation/
│   ├── typescript-conventions.md   ← BASE: toda outra skill depende desta
│   ├── error-handling.md           ← Depende de: typescript-conventions
│   └── project-structure.md        ← Depende de: typescript-conventions
│
├── domain/
│   ├── azure-functions-endpoint.md  ← Depende de: typescript-conventions, error-handling
│   ├── azure-ai-search-integration.md ← Depende de: typescript-conventions, error-handling
│   ├── react-components.md          ← Depende de: typescript-conventions
│   └── testing-patterns.md          ← Depende de: typescript-conventions, error-handling
│
└── artifact/
    ├── create-rag-endpoint.md       ← Depende de: azure-functions-endpoint, azure-ai-search-integration
    ├── create-integration-test.md   ← Depende de: testing-patterns
    └── create-react-card.md         ← Depende de: react-components
```

---

## Mapeamento Detalhado por Skill

### Foundation

| Skill | Nome | Descrição (frase de ativação) | Cria | Consome | Frequência |
|-------|------|-------------------------------|------|---------|------------|
| `typescript-conventions` | Convenções TypeScript | "Gere código TypeScript para este projeto" | Tech Lead | Dev (Copilot), QA (Copilot), Claude Code | **Toda** geração de código |
| `error-handling` | Tratamento de Erros | "Adicione tratamento de erros a este código" | Tech Lead | Dev (Copilot) | Alta — todo service e handler |
| `project-structure` | Estrutura do Projeto | "Onde devo criar este arquivo?" / "Crie um novo módulo" | Tech Lead | Dev (Copilot), QA, Product Specialist (ao escrever specs) | Média — início de cada nova feature |

### Domain

| Skill | Nome | Descrição (frase de ativação) | Cria | Consome | Frequência |
|-------|------|-------------------------------|------|---------|------------|
| `azure-functions-endpoint` | Endpoints Azure Functions v4 | "Crie um HTTP trigger Azure Functions para [rota]" | Tech Lead | Dev Sênior (Copilot) | Alta — todo novo endpoint |
| `azure-ai-search-integration` | Integração Azure AI Search | "Implemente a busca de chunks no Azure Search" | Tech Lead | Dev Sênior (Copilot) | Média — modificações no pipeline de busca |
| `react-components` | Componentes React | "Crie um componente React para [funcionalidade]" | Tech Lead | Dev Pleno (Copilot) | Média — features do painel web |
| `testing-patterns` | Padrões de Teste | "Escreva testes para [módulo]" | QA | Dev (Copilot), QA (Claude Code) | Alta — toda task implementada precisa de testes |

### Artifact

| Skill | Nome | Descrição (frase de ativação) | Cria | Consome | Frequência |
|-------|------|-------------------------------|------|---------|------------|
| `create-rag-endpoint` | Criar Endpoint RAG | "Crie um novo endpoint RAG para [funcionalidade]" | Dev Sênior | Dev Sênior (Copilot) | Média — um por módulo do projeto |
| `create-integration-test` | Criar Teste de Integração | "Escreva um teste de integração para [endpoint/módulo]" | QA | Dev (Copilot), QA (Claude Code) | Alta — toda nova task implementada |
| `create-react-card` | Criar Card React | "Crie um card React para [funcionalidade]" | Dev Pleno | Dev Pleno (Copilot) | Média — features do painel web |

---

## Quem Cria, Quem Consome

```
                   CRIA                        CONSOME
Tech Lead    ─── Foundation skills      ──► Dev Sênior + Dev Pleno + QA (via Copilot)
             ─── Domain skills (backend)──► Dev Sênior (via Copilot)

QA           ─── testing-patterns       ──► Dev (ao gerar testes)
             ─── create-integration-test──► Dev (ao gerar testes de integração)

Dev Sênior   ─── create-rag-endpoint    ──► Dev Sênior (ao criar novos endpoints RAG)

Dev Pleno    ─── create-react-card      ──► Dev Pleno (ao criar componentes do painel)
```

**Regra:** Skills são criadas por quem detém o conhecimento padrão para aquele artefato, e consumidas por quem gera o artefato com auxílio de IA.

---

## Processo de Manutenção de Skills

1. **Skill é um artefato vivo.** Toda vez que o Copilot gerar código que viole um padrão, o padrão deve ser adicionado como anti-padrão na skill correspondente.

2. **Ciclo de maturidade:**
   - **Rascunho** — escrita inicialmente com base nas decisões técnicas (ADRs).
   - **Em Teste** — testada com Copilot gerando ao menos 1 artefato com a skill carregada.
   - **Matura** — o Copilot segue ≥ 80% das regras sem desvios. Critério medido após 3 gerações.
   - **Obsoleta** — tecnologia ou padrão foi substituído; arquivar na pasta `skills/archive/`.

3. **Quem atualiza:** O papel que criou a skill é responsável por atualizá-la quando o Copilot desviar. Desvios devem ser reportados em PR de atualização de skill (não em PR de feature).

4. **Critérios de skill matura:**
   - Ao menos 2 exemplos DO/DON'T com código real (não pseudocódigo).
   - Ao menos 3 anti-padrões específicos ao que LLMs realmente geram de errado neste projeto.
   - Ao menos 1 evidência documentada de que o Copilot seguiu as regras após a skill ser carregada.
   - Dependências explícitas declaradas (quais outras skills devem ser lidas antes).
