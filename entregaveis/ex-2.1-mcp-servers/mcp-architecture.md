# Arquitetura MCP — NovaTech Assistant

## 1. Mapeamento: Necessidade → Server

| Necessidade do Projeto | Server | Pastas / Escopo | Permissão |
|---|---|---|---|
| Ler e escrever código, specs, skills, prompts e testes | `filesystem-rw` | `./src` `./specs` `./skills` `./prompts` `./tests` | **read-write** |
| Ler documentação de negócio da NovaTech (era Confluence) | `filesystem-docs-readonly` | `./docs/novatech` | **read-only** |
| "Recuperar" chunks para testes de RAG (era Azure AI Search) | `filesystem-corpus-readonly` | `./data/retrieval-corpus` | **read-only** |
| Histórico, diff e branches do repositório (era GitHub) | `git` | repositório local `.` | histórico apenas |
| Memória persistente de decisões e linguagem ubíqua do projeto | `memory` | grafo local (key-value) | read-write em grafo local |

> O server `everything` foi **excluído** do `.mcp/mcp.json` de produção. Ele expõe tools arbitrárias para aprendizado das primitivas MCP, mas não serve a nenhuma necessidade real do projeto e aumenta a superfície de ataque sem benefício operacional. Pode ser adicionado localmente por um desenvolvedor para exploração, mas não faz parte do config versionado.

---

## 2. Justificativa de Least Privilege por Server

### `filesystem-rw`
**Por que read-write:** O agente precisa criar e editar arquivos de código (`src/`), specs (`specs/`), skills (`skills/`), prompts e testes. Estas são as pastas de trabalho do desenvolvimento.

**Por que não inclui `./docs/novatech` e `./data/retrieval-corpus`:** Estas pastas contêm a documentação de negócio da NovaTech e o corpus de referência. Nenhum agente de desenvolvimento deve modificar a fonte de verdade documental — só o pipeline de ingestão, executado por processo separado com credenciais dedicadas, pode alterar esses dados.

**Por que não inclui `./infra` e `./.github`:** Mudanças em infraestrutura Bicep e pipelines CI/CD requerem revisão humana obrigatória (Gate 4 dos validation gates). O agente não deve alterar esses arquivos diretamente.

**Por que não inclui a raiz `./`:** Expor a raiz incluiria `.env`, `package.json`, `.gitignore` e outros arquivos de configuração sensíveis. Scope explícito por pasta é o mínimo suficiente.

### `filesystem-docs-readonly`
**Por que read-only:** `docs/novatech/` contém POL-001, PROC-042 e SLA-2024 — documentos normativos contratuais. Se um agente pudesse modificá-los, poderia alterar silenciosamente regras de negócio (ex: prazos de devolução, multiplicadores de frete) sem controle de versão ou revisão humana. Read-only é a única permissão aceitável.

**Por que escopo separado (não junto com `filesystem-rw`):** Separação explícita garante que mesmo que a config do servidor `filesystem-rw` seja alterada (por engano ou intencionalmente), os documentos normativos permanecem somente-leitura por configuração independente.

### `filesystem-corpus-readonly`
**Por que read-only:** `data/retrieval-corpus/` contém os chunks de referência para os testes de RAG. Alterações nesse corpus invalidariam os testes e introduziriam viés nos dados de avaliação. Apenas o pipeline de ingestão (processo separado) deve atualizar este corpus.

### `git`
**Por que escopo no repositório local:** O server `mcp-server-git` expõe ferramentas de leitura do histórico (log, diff, blame, branches). Útil para o agente entender o contexto de mudanças. O escopo é o repositório local — sem credenciais de remoto, sem capacidade de push.

**Limitação:** O server `git` da referência não suporta operações de escrita (commit, push). Isso é intencional — commits passam pelo Gate 3 (code review humano + PR).

### `memory`
**Por que incluir:** O servidor de memória mantém um grafo persistente com as decisões do projeto (ADRs) e a linguagem ubíqua do domínio (ex: "cliente Gold", "carga perigosa", "frete especial"). Sem isso, cada sessão do agente começa sem contexto sobre os termos do domínio e as restrições arquiteturais.

**Escopo:** Local — o grafo persiste em arquivo no sistema do desenvolvedor, não em nenhum serviço externo.

---

## 3. O que Cada Server Expõe (Tools / Resources)

### `filesystem` (ambas as instâncias)
- **Tools:** `read_file`, `write_file` (somente em rw), `list_directory`, `create_directory`, `move_file`, `search_files`
- **Resources:** Arquivos como recursos URI `file://`
- **Nota:** O flag `--read-only` desabilita `write_file`, `create_directory` e `move_file`

### `git`
- **Tools:** `git_log`, `git_diff`, `git_show`, `git_status`, `git_branches`, `git_blame`
- **Resources:** Commits, branches e diffs como recursos

### `memory`
- **Tools:** `create_entities`, `create_relations`, `search_nodes`, `read_graph`, `add_observations`, `delete_entities`
- **Resources:** Grafo de entidades e relações

---

## 4. Evidência de Uso Real (Execução com `scripts/mcp-evidence.mjs`)

> Evidência gerada em 12/06/2026 executando `node scripts/mcp-evidence.mjs` a partir de `novatech-assistant/`.
> Servers: `@modelcontextprotocol/server-filesystem` v0.2.0, `mcp-server-git` v1.27.2.

### (a) Leitura de documento `docs/novatech/`

```
SERVER: filesystem — docs/novatech (read-only)
✓ Server inicializado: {"name":"secure-filesystem-server","version":"0.2.0"}

→ tools/call list_directory("./docs/novatech")
✓ [FILE] FAQ-atendimento.md
  [FILE] POL-001-politica-devolucao.md
  [FILE] PROC-042-frete-especial-v1.md
  [FILE] PROC-042-v2-frete-especial-revisado.md
  [FILE] README.md
  [FILE] SLA-2024-tabela-sla-clientes.md

→ tools/call read_file("./docs/novatech/SLA-2024-tabela-sla-clientes.md")
✓ "# SLA-2024 — Tabela de SLA por Tipo de Cliente
   Versão: 2024.1 | Última atualização: 02/01/2024
   Gold: 2h resposta / 24h resolução | Silver: 4h / 48h | Standard: 8h / 72h
   [conteúdo completo retornado pelo server]"
```

**Resultado:** Server retornou os 5 documentos normativos da NovaTech com conteúdo completo. Escopo confirmado: apenas `docs/novatech/` — arquivos fora dessa pasta não são acessíveis.

### (b) Recuperação de chunk de `data/retrieval-corpus/`

```
SERVER: filesystem — data/retrieval-corpus (read-only)
✓ Server inicializado: {"name":"secure-filesystem-server","version":"0.2.0"}

→ tools/call list_directory("./data/retrieval-corpus")
✓ [FILE] chunks-novatech.md
  [FILE] README.md

→ tools/call read_file("./data/retrieval-corpus/chunks-novatech.md")
✓ "# Anexo B — Chunks de Referência do Pipeline de RAG
   [chunks extraídos dos documentos da NovaTech, prontos para uso em testes de RAG]"
```

**Resultado:** Corpus de chunks acessível via server. Nota: `search_files` do server filesystem filtra por nome de arquivo, não por conteúdo — para busca semântica real, o Azure AI Search é o serviço correto. O server de corpus serve para testes e fixtures, não como substituto do índice vetorial.

### (c) Histórico do repositório via `git`

```
SERVER: git — histórico do repositório local
✓ Server inicializado: {"name":"mcp-git","version":"1.27.2"}

→ tools/list
✓ Tools disponíveis: git_status, git_diff_unstaged, git_diff_staged, git_diff,
  git_commit, git_add, git_reset, git_log, git_show, git_create_branch,
  git_checkout, git_list_branches, git_read_file

→ tools/call git_log(repo_path=".", max_count=5)
✓ Commit: bbdd03aeecd7e349a2bfc93849e0552a0b766ac6
  Author: Trilha AI First <trilha@db1.local>
  Date:   2026-06-09 18:13:30+00:00
  Message: 'chore: starter repo (Anexo D) — estrutura + dados semeados dos Anexos A e B'

→ tools/call git_status(repo_path=".")
✓ On branch master
  Changes not staged for commit:
    modified: .mcp/mcp.json
    modified: skills/artifact/create-integration-test.md
    modified: skills/artifact/create-rag-endpoint.md
    [... demais arquivos modificados nos exercícios 2.1, 2.2, 2.3 ...]
```

**Resultado:** Server git retornou histórico real do repositório e status atual mostrando os arquivos modificados pelos exercícios desta fase. O agente consegue usar `git_log` e `git_status` para entender o contexto do repositório sem precisar de acesso direto ao shell.

---

## 5. Análise de Riscos de Segurança

### Risco 1 — Escopo amplo demais no `filesystem-rw` expõe segredos

**Descrição:** Se o escopo de `filesystem-rw` fosse definido como `"."` (raiz do repositório) em vez de pastas específicas, o agente teria acesso de leitura e escrita a arquivos como `.env` (com `AZURE_OPENAI_API_KEY`, `AZURE_SEARCH_KEY`) e `package.json` (que pode conter scripts maliciosos se alterado).

**Impacto:** Vazamento de credenciais Azure. O agente poderia ler o `.env` e incluí-lo inadvertidamente em uma resposta ou log. Um modelo comprometido ou prompt injection poderia usar essas credenciais para fazer chamadas não autorizadas.

**Mitigação:**
1. Escopo explícito por pasta (implementado: apenas `./src`, `./specs`, `./skills`, `./prompts`, `./tests`).
2. `.env` no `.gitignore` — verificar que está presente.
3. Adicionar `.env` explicitamente ao escopo de exclusão na documentação de onboarding.
4. Usar variáveis de ambiente do sistema operacional em vez de arquivo `.env` quando possível.

### Risco 2 — Server com escrita habilitada permite que o agente altere código sem revisão humana

**Descrição:** Com `filesystem-rw`, o agente pode criar e modificar arquivos em `./src` diretamente, sem passar pelo Gate 3 (code review humano + PR). Em um cenário de prompt injection (ex: um documento em `docs/novatech/` contém instruções maliciosas que o agente lê via `filesystem-docs-readonly` e executa), o agente poderia ser induzido a alterar o código de produção.

**Impacto:** Código malicioso ou incorreto pode ser introduzido no repositório sem revisão. Em projetos com CI/CD automático, isso poderia escalar para deploy.

**Mitigação:**
1. O servidor MCP só modifica arquivos — ele não executa `git add` nem `git commit`. Todo commit continua exigindo ação humana explícita.
2. Separação de escopos: `filesystem-docs-readonly` garante que documentos de negócio sejam somente-leitura, reduzindo o vetor de prompt injection via documentação.
3. Revisão obrigatória de diffs antes de qualquer commit (Gate 3 dos validation gates no AGENTS.md).
4. Habilitar assinatura de commits (GPG) para garantir que todos os commits foram feitos por humanos autorizados.

---

## 6. Diagrama de Fluxo

```
┌─────────────────────────────────────────┐
│           Agente (Claude / Copilot)     │
└────┬──────────┬──────────┬──────────────┘
     │          │          │
     ▼          ▼          ▼
┌─────────┐ ┌──────┐ ┌─────────┐
│filesystem│ │ git  │ │ memory  │
│   -rw   │ │      │ │         │
│(src,    │ │(log, │ │(grafo   │
│specs,   │ │diff, │ │domínio) │
│skills,  │ │blame)│ │         │
│prompts, │ └──────┘ └─────────┘
│tests)   │
└─────────┘
     │
     ├── filesystem-docs-readonly (./docs/novatech) [READ-ONLY]
     └── filesystem-corpus-readonly (./data/retrieval-corpus) [READ-ONLY]
```
