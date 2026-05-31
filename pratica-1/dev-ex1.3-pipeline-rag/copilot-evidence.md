CoPilot Evidence (placeholder)

Purpose: record evidence of Copilot usage during implementation (required by rubric D2 when Copilot is expected).

How to capture evidence (choose one or both):

1) Copilot suggestion exports / screenshots
   - Take a screenshot of the Copilot suggestion panel when you accept a suggestion that you used.
   - Save the image in this folder as `copilot-suggestion-01.png`, etc.

2) Prompt→completion log
   - If you used Copilot in the editor, copy the Copilot suggestion text and the final code you accepted.
   - Example entry:

```
File: ingestao.py
Location: function split_by_sections
Copilot suggestion accepted:
  suggested_code: "def split_by_sections(...):\n      ..."
  final_code_snippet: "def split_by_sections(...):\n      # accepted and adjusted suggestion\n      ..."

Rationale: used Copilot to scaffold the chunking logic and adjust overlap handling.
```

3) Commit trace
   - If possible, make a dedicated commit after accepting Copilot suggestions and reference it here (commit hash). Example: `git commit -m "ingestao: accept Copilot suggestion for chunk overlap logic"`.

If you did NOT use Copilot, write a short note here: "Copilot not used for this exercise." That will be used by the evaluator.
