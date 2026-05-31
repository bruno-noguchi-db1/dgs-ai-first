# Exercício 1.1 — Análise de Viabilidade Técnica com Fundamentos de LLM e Engenharia de Contexto

> **Papel:** Desenvolvedor  
> **Cenário:** NovaTech — Assistente de Atendimento com RAG  
> **Ferramenta utilizada:** Claude (esta conversa serve como histórico de uso)

---

## 1. Desafios por Tipo de Fonte e Estratégias de Tratamento

### 1.1 PDFs com Tabelas Complexas (15+ colunas) — ~68% da base de SharePoint

**Desafio para o pipeline de RAG:**  
Extratores de texto padrão (PyPDF2, pdfminer) convertem tabelas em sequências de texto linear, perdendo a relação entre cabeçalho e dado. Uma tabela de multiplicadores de frete com 15 colunas vira texto corrido incompreensível. Além disso, extratores simples não conseguem identificar que dois blocos de texto pertencem à mesma linha da tabela.

**Impacto na qualidade das respostas:**  
O modelo recebe fragmentos de tabela sem estrutura. Para uma pergunta como "qual o multiplicador de frete para o Nordeste?", o chunk recuperado pode conter apenas `"Nordeste 1.4 1.5"` sem contexto de quais versões são essas. Isso leva a respostas parcialmente corretas ou confusas.

**Estratégia de tratamento:**
- Usar `camelot` ou `pdfplumber` para extração estruturada de tabelas (detectam bordas de células)
- Preservar cada tabela como bloco único — nunca cortar uma tabela no meio de um chunk
- Converter tabelas para formato Markdown (pipes `|`) antes do chunking, mantendo cabeçalhos em cada chunk que referencia dados da tabela
- Adicionar metadado `contem_tabela: true` no chunk para tratamento diferenciado no retrieval

---

### 1.2 PDFs Escaneados (~15% da base, ~120 documentos)

**Desafio para o pipeline de RAG:**  
Documentos escaneados não têm camada de texto. Extratores retornam string vazia ou texto com erros graves de OCR (ex: "l.4" em vez de "1.4" para multiplicadores de frete).

**Impacto na qualidade das respostas:**  
Esses documentos ficam invisíveis para o RAG ou introduzem ruído. Se um procedimento crítico existe apenas em formato escaneado e não é indexado, o assistente dirá "não encontrei" mesmo que o documento exista na base.

**Estratégia de tratamento:**
- Usar **Azure Document Intelligence** (integrado ao stack Azure já disponível na NovaTech) para OCR com preservação de layout, incluindo tabelas
- Alternativa open-source: `Tesseract` + pré-processamento de imagem (binarização, DPI mínimo de 300)
- Monitorar `confidence score` retornado pelo OCR; chunks com confiança < 0.7 devem ser marcados como `baixa_confianca: true` e tratados com cautela no retrieval
- Estimar ~3-5 dias de processamento para 120 documentos com Azure Document Intelligence

---

### 1.3 Wiki Confluence (~400 páginas, HTML + macros customizadas)

**Desafio para o pipeline de RAG:**  
Páginas wiki têm estrutura de hipertexto — uma resposta pode depender de informação em outra página (link interno). Macros customizadas do Confluence (ex: `{jira}`, `{include}`, `{expand}`) não renderizam como texto e geram ruído no conteúdo extraído.

**Impacto na qualidade das respostas:**  
Chunks que referenciam outras páginas por link ficam incompletos sem o conteúdo referenciado. Macros viram blocos de texto incompreensível que o modelo tentará interpretar.

**Estratégia de tratamento:**
- Usar a **API REST do Confluence** para extração (endpoint `/wiki/rest/api/content/{id}?expand=body.storage`), que retorna o conteúdo estruturado sem macros não-renderizáveis
- Implementar crawl hierárquico: ao indexar uma página, seguir links internos de primeiro nível e armazenar dependência como metadado
- Preservar breadcrumbs (ex: `"Operações > Procedimentos > Frete"`) como campo no metadado do chunk — melhora retrieval contextualizado
- Remover ou normalizar macros antes do chunking

---

### 1.4 Planilhas XLSX com Fórmulas Interdependentes (~50 planilhas)

**Desafio para o pipeline de RAG:**  
Planilhas armazenam lógica em fórmulas (`=VLOOKUP(...)`, `=IF(...)`). Extratores que lêem apenas a estrutura XML do arquivo `.xlsx` (ex: `openpyxl`) capturam a fórmula como texto, não o valor calculado. Células de outras abas referenciadas nas fórmulas ficam fora do escopo do chunk.

**Impacto na qualidade das respostas:**  
O assistente pode receber um chunk com `"Frete base = =C4*VLOOKUP(A4,TabelaMultiplicadores,3,0)"` em vez de um valor calculado. O modelo não consegue resolver fórmulas em runtime.

**Estratégia de tratamento:**
- Usar `openpyxl` com `data_only=True` para ler valores calculados (não fórmulas), exigindo que a planilha tenha sido aberta e salva no Excel antes da extração
- Converter cada aba relevante para tabela Markdown, preservando o cabeçalho de linha e coluna em cada chunk
- Incluir contexto da aba (nome da planilha + nome da aba) como metadado do chunk

---

## 2. Estimativa do Tamanho da Base em Tokens

Regra prática: **1 token ≈ 0,75 palavras** (logo, 1 palavra ≈ 1,33 tokens)

| Fonte | Quantidade | Tamanho médio estimado | Palavras totais | Tokens estimados |
|-------|-----------|------------------------|-----------------|------------------|
| PDFs (SharePoint) | ~800 docs | 10 páginas × 500 palavras/página = 5.000 palavras | 4.000.000 | **~5,3M tokens** |
| Wiki Confluence | ~400 páginas | 1.500 palavras/página | 600.000 | **~800K tokens** |
| Planilhas XLSX | ~50 planilhas | 200 células × 5 palavras/célula = 1.000 palavras | 50.000 | **~67K tokens** |
| **TOTAL** | **~1.250 fontes** | — | **~4.650.000** | **~6,2M tokens** |

**Intervalo de confiança:** 5M–9M tokens (documentos escaneados podem ter rendimento menor após OCR; planilhas de referência mensal podem ser maiores).

A base de **~6,2M tokens** confirma que **não é viável injetar toda a documentação no contexto de uma única query**. A abordagem RAG com retrieval seletivo é obrigatória.

---

## 3. Análise do Orçamento de Contexto por Query

**Modelo de referência:** GPT-4o (128K tokens de janela de contexto)

| Componente do contexto | Tipo | Tamanho estimado |
|----------------------|------|-----------------|
| System prompt + guardrails | Estático | ~500 tokens |
| Metadados do atendente (tier, ID) | Dinâmico | ~100 tokens |
| Chunks recuperados | Dinâmico | ~2.500–4.000 tokens |
| Pergunta do atendente | Dinâmico | ~50–200 tokens |
| Histórico de conversa (Teams) | Dinâmico, crescente | 0–5.000 tokens |
| **Total por query** | — | **~3.150–9.800 tokens** |

**Capacidade teórica de chunks:**
- Janela disponível: 128K - 3K (overhead fixo) = **~125K tokens úteis**
- Com chunks de 500 tokens: cabe até **250 chunks por query**

**Por que não usar todos os 250 chunks?**

O efeito ***lost in the middle*** (Shi et al., 2023) mostra que LLMs degradam significativamente a precisão para informações posicionadas no meio de contextos longos. Em testes com GPT-4, a precisão cai ~40% para informação posicionada na posição central de um contexto de 32K tokens vs posição inicial/final.

**Recomendação prática:**
- Recuperar **5–8 chunks** por query como padrão
- Aplicar **reranking** pós-retrieval (ex: cross-encoder `ms-marco-MiniLM-L-6-v2`) para ordenar os mais relevantes
- Posicionar chunks de maior relevância no **início e no final** do bloco de contexto — não no meio
- Para perguntas multi-domínio (ex: SLA + frete + devolução), aumentar para 10–12 chunks e forçar 2–3 chunks por domínio via query decomposition

---

## 4. Estratégia de Chunking Recomendada

### Abordagem: Chunking Baseado em Seção com Overlap Controlado

**Tipo:** Hierárquico por header (##, ###) — não tamanho fixo  
**Tamanho alvo:** 400–600 tokens por chunk  
**Overlap:** ~50 tokens (~10%) entre chunks adjacentes da mesma seção

**Por que não chunking fixo de 512 tokens?**

Chunking fixo sem consciência da estrutura do documento quebra unidades semânticas em posições arbitrárias. Para os documentos da NovaTech:
- Uma tabela de multiplicadores de frete pode ser cortada na metade, ficando sem cabeçalho em um chunk e sem dados em outro
- Uma regra com exceção ("devoluções em até 7 dias, **exceto** cargas perigosas") pode ter a regra principal em um chunk e a exceção no próximo — e se apenas o primeiro chunk for recuperado, o assistente dará uma resposta errada mas confiante

**Por que overlap de 50 tokens?**

Evita perda de contexto em bordas de seção. Exemplo: se uma seção define o prazo (fim do chunk N) e a seção seguinte detalha as exceções (início do chunk N+1), o overlap garante que ambas as informações apareçam juntas em pelo menos um dos chunks.

**Metadados obrigatórios em cada chunk:**

```json
{
  "doc_id": "PROC-042-v2",
  "versao": "2.0",
  "data_vigencia": "2023-11-10",
  "secao": "2. Cálculo do Frete Especial",
  "fonte_sistema": "SharePoint",
  "contem_tabela": true,
  "status": "vigente"
}
```

O campo `data_vigencia` é crítico para o tratamento de documentos contraditórios (PROC-042 v1 vs v2) — ver ADR-0003.

---

## 5. Iteração com o Claude — Revisão da Análise

**Prompt enviado ao Claude:**

> "Revisei minha análise técnica de viabilidade do pipeline de RAG para a NovaTech. Identifique pontos fracos, estimativas otimistas demais ou riscos que eu não considerei."

**Feedback do Claude (incorporado):**

1. **Risco não considerado — versionamento de documentos contraditórios:** A análise identificou o desafio técnico de extração por tipo de fonte, mas não endereçou explicitamente o problema das duas versões do PROC-042 coexistindo na base. O pipeline precisa de uma estratégia de resolução de conflito **no momento da ingestão** (não delegar ao LLM), adicionando metadado `status: vigente/obsoleto` baseado em data de vigência ou regra explícita de transição (ex: seção 5 do PROC-042-v2 define que chamados anteriores a 01/12/2023 usam v1).

2. **Estimativa otimista — PDFs escaneados:** 15% da base (~120 documentos) foram mencionados, mas o impacto no cronograma foi subestimado. OCR com Azure Document Intelligence processa ~2-5 páginas/segundo. Com documentos médios de 10 páginas, são ~1.200 páginas = 4–10 minutos de processamento. Porém, a revisão e correção manual dos erros de OCR em documentos críticos (tabelas de frete) pode levar 1-2 dias de trabalho humano.

3. **Risco não considerado — drift de embeddings:** O modelo de embedding (`all-MiniLM-L6-v2`) é treinado em inglês. Documentos em português podem ter qualidade de retrieval degradada para termos técnicos de logística sem equivalente em inglês. Estratégia de mitigação: avaliar modelos multilinguais como `paraphrase-multilingual-MiniLM-L12-v2` ou embeddings do Azure OpenAI (que suportam português melhor).

**Incorporações pós-revisão:**
- Adicionado metadado `status` na estrutura de chunk (seção 4)
- Adicionado item sobre drift de embeddings para avaliação na prova de conceito (Exercício 1.3)
- Ajustado o intervalo de confiança da estimativa de tokens para incluir documentos escaneados com rendimento menor
