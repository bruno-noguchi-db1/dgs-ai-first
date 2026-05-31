EVIDENCE FOR EXERCISE 1.3 - PIPELINE RAG

This folder contains the evidence artifacts for the RAG pipeline proof-of-concept.

Artifacts included:
- `ingest_log.txt` - raw stdout from `python main.py` (ingestion + tests + prompt assembly)
- `resultados-testes.md` - test results (already present in the repo)
- `prompts_respostas/` - saved prompts used for manual Claude runs (one file per tested question)
- `sample_chunks.json` - small sample of chunk metadata generated at ingestion
- `copilot-evidence.md` - instructions & placeholder to record Copilot suggestions used
- `EVIDENCE_CHECKLIST.md` - checklist mapping rubric items to artifacts

How to reproduce (recommended):

1. Create and activate a virtualenv (Windows):

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
cd pratica-1/dev-ex1.3-pipeline-rag
python main.py --ingerir --testar --prompt
```

2. Inspect `ingest_log.txt` for ingestion counts and `resultados-testes.md` for retrieval results.
3. Open `prompts_respostas/*.md` and paste the Claude responses next to each prompt (or run Claude manually and save outputs there).

Recommended next actions (prioritized):
- Add Copilot evidence into `copilot-evidence.md` (see template in that file). This completes D2 evidence.
- Optionally implement the `status!='obsoleto'` default filter in `busca.buscar()` and run tests again.
- Run manual LLM calls (Claude) using the saved prompts and paste the responses into `prompts_respostas/`.
