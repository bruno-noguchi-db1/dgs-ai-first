# Evidence checklist — Exercise 1.3 (RAG pipeline)

This checklist maps rubric requirements to artifacts present in this folder.

- [x] Code: `main.py`, `ingestao.py`, `busca.py`, `montagem_prompt.py` (exists in repo)
- [x] `requirements.txt` (exists in repo)
- [x] Ingest log: `ingest_log.txt` (created)
- [x] Test results: `resultados-testes.md` (exists in repo)
- [x] Prompt assembly: `prompts_respostas/` (two prompts saved)
- [x] Sample chunk metadata: `sample_chunks.json` (created)
- [ ] Copilot evidence: `copilot-evidence.md` (placeholder created — needs filling)
- [ ] LLM responses saved: `prompts_respostas/*` (responses to be pasted after manual runs)
- [ ] environment.md / pip-freeze (recommended)
- [ ] Optional: short run demo video or terminal_output.txt (recommended)

Next items to finalize full evidence (recommended order):
1. Paste Claude responses into files under `prompts_respostas/` (one file per question).
2. Fill `copilot-evidence.md` with accepted Copilot suggestions or state Copilot not used.
3. (Optional) Add `environment.md` containing `python --version` and `pip freeze` output.
4. (Optional) Implement and test `status != 'obsoleto'` filter in `busca.buscar()` and commit change.
