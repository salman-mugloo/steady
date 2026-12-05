# Validation record

- `npm test`: 22 passing tests covering local date keys, time bounds, task validation, overlaps, next-task selection, progress filters, backup schema validation, prayer separation, and typing accuracy.
- Browser checks on a separate local origin: draft persistence, overlap rejection, valid plan submission, completion persistence after reload, timer persistence after reload, focus reflection, completion retained during editing, journal autosave after reload, and IELTS practice completion unlocking the next lesson.
- Narrow-screen check at 390 px: document and body width both match the viewport; planner fields stack without horizontal document overflow.
- No live exam score, admission decision, or third-party posting was performed.


Local AI update checks:
- API integration tests use a stub Ollama response and an actual HTTP server. They cover schema checks, time-window checks, Host/Origin restrictions, unavailable service, and malformed model responses. These do not claim real-model quality.
- Browser QA uses port 4174, separate from the user's records on port 4173. Confirmed writing autosave across reload, sample visibility, chart values, typing transfer, paste prevention, full paragraph completion, download status, and existing-plan protection.
- The completed automated typing session is test data on port 4174, not a measure of the user's speed.
- Live validation of the initial generic Qwen3 tag exposed a Thinking variant mismatch. The explicit Instruct variant is now installed and generated responses for all five modes. Run `node scripts/check-local-ai.mjs` after installation to exercise passage generation, planning, feedback, posts and accountability review using synthetic records.

- Isolated browser fixture on port 4175 verified proposal → editable planner → saved dashboard, generated exercise persistence, feedback attachment, and edited post persistence across reload. Fixture output is labelled QA and is never added to the user origin.

Desktop focus update (7 November 2026):
- Built and ad-hoc signed the real Apple Silicon `.app` using Swift 6.4.2 and the Command Line Tools SDK, without Xcode.
- Launched through Finder and inspected the native panel. Verified native Resume → browser countdown, and browser Pause → native paused countdown.
- Focus persistence/reload, stale revision rejection, invalid timer rejection, explicit ending, HTTP origin restrictions and CORS are covered by automated tests.
- Full-screen apps and multi-monitor arrangements have not been manually tested. The panel uses floating window level and all-spaces/full-screen auxiliary flags.
- The explicit Qwen3 Instruct model is installed and all five saved live responses were returned. Reviewed paragraphs, vocabulary definitions, plans, posts and feedback. Small-model coaching can still be generic or infer too much; output is advisory, never an official IELTS band score.

Circular refinement: built and launched revised native UI; accessibility inspection confirmed Reset, Pause/Resume, Delete and Minimize controls. Native automation timed out during the subsequent reset/screenshot check; menu-bar minimization has not yet been manually verified.

Custom-duration fix: launched the distinct 0.2 bundle to replace the legacy process. Native AX and screenshot verified the minutes field, entered 45, applied Set duration, and observed 45:00 Paused. App upgrades now compile to a temporary binary before atomic replacement.

Mac app and roadmaps update:
- 24 automated tests pass, including roadmap coverage for every learning track, valid evidence round-trip and legacy backup migration.
- Real Mac app launch verified after explicitly quitting the earlier development process through its menu. Confirmed dashboard renders in WKWebView with native window controls and no decorative traffic lights.
- Navigated Learning → Python roadmap in the native app. Confirmed five stages, expanded current stage, resource link, evidence field and collapsed future stages. Screenshot saved in outputs.
- Native import/export is implemented; a transfer of the user’s browser records has not been performed.
- Removed obsolete outputs/Steady Focus.app. Working Steady Focus 0.2.app retained.

Independent startup update:
- Launcher now starts dashboard and focus services before optional Ollama, detaches standard input/output and no longer requires keeping a terminal open.
- Isolated startup check on ports 14173/14176 returned the dashboard and focus state after the launcher finished, including when Ollama was absent. Test listeners have been cleaned up.
- Recompiled desktop app with service health monitoring and automatic restart.
- Closed Steady through its native Quit menu and stopped original tool sessions for dashboard, focus and Ollama. Final lsof inspection showed no loopback-only listeners; macOS rapportd and Control Center listeners were left unchanged.

Administrator and notifications update, 7 November 2026:
- 28 automated tests pass. Added future/saved/incomplete reminder selection, stable task identifiers after edits, the 60-request cap, and section visibility backup validation.
- Compiled and ad-hoc signed the notification-enabled Mac app and installed it in /Applications/Steady.app. Signature verification passes.
- Native Administrator screen inspected. Hid Germany, confirmed its sidebar button disappeared, restored it, and confirmed it returned. Saved screenshot in outputs/Steady-Administrator.png.
- Native permission callback reported notifications enabled. Triggered Send test alert without a permission error. Actual banner delivery was not visually confirmed; no live task deadline was verified.
- Fixed disable/re-enable to retain the latest plan snapshot while cancelling scheduled requests. Rebuilt and installed the fix.
- Screen controls and permissions were checked in the installed app. Sleep/wake, timezone changes and more than 60 future reminders have not received end-to-end testing.

Daily routine and packaged app, 8 November 2026:
- 36 JavaScript tests pass, covering capacity, atomic recovery and overlap rejection, all-skipped backup round-trip, spaced recall, weekly totals, evidence classification and legacy migration.
- Native backup check executable verified hourly throttling, 30-snapshot retention, round-trip and traversal rejection.
- Isolated browser origin 4180 verified planning, evening reflection persistence across reload, weekly obstacle summary, card creation/reveal/rating, skipped-task rendering, outcome persistence, practice evidence and backup restore preview. This synthetic data is separate from the user origin.
- Installed app inspected: new morning capacity/outcome form, native backup history and restore preview, and OS status reporting Allowed by macOS / reminders enabled. User records were not replaced.
- Bundled Node and dylibs served current sources on isolated port 4181. Bundled Ollama listed the migrated Instruct model on isolated port 11435. Temporary test services were stopped.
- Packaged app signature verified. Installed Node/source/Ollama/focus helper are inside /Applications/Steady.app. Model and focus state copied to Application Support without deleting original workspace assets.
- Physical sleep/wake, timezone changes and actual task notification banners remain unverified. Runtime code refreshes reminders on wake/activation and periodically. Timer uses an absolute deadline.
