# Steady

A browser-local application with one state document keyed by local calendar date. Each day owns its ordered tasks, journal and five prayer records. Task edits preserve identity and completion history. A saved plan suppresses the morning planner only for that date. History is never regenerated from a weekly template.

- `dist/core.js` owns day keys, plan validation, progress grouping, and backup parsing. No DOM or network dependencies.
- `dist/app.js` owns rendering, user commands, browser storage and optional prayer-time requests. Changes persist immediately; storage errors remain visible. A storage event detects changes from another tab before accepting more edits.
- `dist/curriculum.js` contains authored introductory lessons and source links. Completing a practice check marks a lesson demonstrated, not a formal qualification.
- `dist/styles.css` owns responsive liquid-glass design with solid high-contrast fallback.
- `dist/sw.js` caches the local application shell and rock background for offline use after the first successful load. External resources and prayer timing requests remain online features.

Alternatives: a server database would support sync but contradict the requested local-first experience and add account/data handling. IndexedDB is useful for future audio or large content; compact text records use versioned localStorage with JSON backup/restore now. Browser storage is not encrypted and is not a backup.

The website timer uses a stored end timestamp, so background throttling does not alter remaining time. It cannot float above other Mac applications; that belongs to the desktop release.

First usable release: morning planner, daily dashboard, focus and reflection, history/progress, journal, Salah records and configurable online times, typing practice, introductory learning pathways, projects, and evidence-based profile. Admission milestones are planning placeholders unless sourced and verified. No AI grading, automatic publishing, admission guarantees, or claimed full courses.

## Local AI and writing practice

The Node server serves the same static website and forwards bounded requests to Ollama on `127.0.0.1:11434`. A browser-to-Ollama connection was considered, but a same-origin bridge avoids CORS setup and keeps model options and validation in one place. Both services bind to loopback; the bridge checks Host and Origin and does not accept model names or upstream URLs from callers.

`ai.js` owns the request result schemas, starter exercises, bounded learning context, and AI-record validation. `ai-ui.js` owns the writing studio and coach interactions. `backup.js` composes core and AI validation, so old backups gain empty AI collections without circular module dependencies. All records remain in the existing versioned browser state and JSON export.

The flow is: explicit user action → bounded input → Qwen3 4B structured response → result validation → saved exercise/feedback or reviewable proposal. Plans must have valid times, categories, no overlaps, and remain inside the available window. Applying a proposal creates an editable morning draft; the normal commit action saves it. Existing saved plans cannot be replaced by this feature. User-written fixed commitments are supplied to the model; their semantics still require user review.

Writing attempts autosave independently of the model. Feedback is attached only if the attempt is unchanged when generation completes. Generated paragraphs carry an AI label; starter chart data is included in feedback requests. The latest feedback's next step can guide a new paragraph. Typing performance has its own history and never changes an IELTS score. No numerical band grades are generated.

Coach context contains up to 12 selected-date tasks, six recent lesson checks, and three completed project notes. Private journal entries, missed-work reasons, task reflections and Salah records are excluded. The bridge has no publishing tool. Posts remain local drafts.

The model uses a 4,096-token context, disabled thinking, one request at a time, and `keep_alive: 0` to release memory after generation. The local startup script disables Ollama cloud features. Requests have a three-minute timeout and can be cancelled. Actual speed depends on available RAM and GPU access. The standalone HTML supports saved practice; generation requires the local Node server.

The installed runtime attempted to initialise Metal even with zero GPU layers. The verified CPU configuration uses `LLAMA_ARG_DEVICE=none`, `LLAMA_ARG_KV_OFFLOAD=0`, and request option `num_gpu: 0`. These settings are included in the launcher.

Live quality checks revealed the generic `qwen3:4b` tag resolved to the Thinking 2507 weights. Steady now names the explicit Instruct 2507 Q4_K_M variant to avoid that alias and its instruction echoing. Structured response checks require three vocabulary definitions, and generated plans leave five-minute gaps and exclude breaks from learning tasks.
