# Steady — Download & Install by Device

One codebase, zero cloud lock-in, and passwordless QR Wi-Fi sync across your devices.

| Device | Direct Link / Install | Notes |
| :--- | :--- | :--- |
| **Android** (Phones & Tablets) | [Download Steady-Android.apk](https://github.com/salman-mugloo/steady/releases/latest/download/Steady-Android.apk) | Install the APK directly; supports QR sync, Azan/task alarms, and offline PDF export. |
| **Windows Laptops** | [Download Steady-Windows.zip](https://github.com/salman-mugloo/steady/releases/latest/download/Steady-Windows.zip) | Unzip and double-click `Start-Steady.bat` (requires Node.js 20+). |
| **Macs (macOS)** | [Download Steady-macOS.zip](https://github.com/salman-mugloo/steady/releases/latest/download/Steady-macOS.zip) | Unzip and open `Start-Steady.command` (requires Node.js 20+). |
| **iPad & iPhone (iOS / iPadOS)** | [Open Steady Web App (PWA)](https://salman-mugloo.github.io/steady/) | Open in Safari → **Share → Add to Home Screen** for full-screen offline use. |
| **Developer Clone (All OS)** | `git clone https://github.com/salman-mugloo/steady.git` | Run `npm start` (desktop/server) or `./android/build-apk.sh` (Android APK). |

> **Note for iPad / iPhone Wi-Fi sync**: Browsers block `https://` pages from connecting to local `http://` Wi-Fi servers. To sync an iPad/iPhone with a laptop over Wi-Fi, open the laptop's `http://<ip>:4173/s/<syncId>` link directly in Safari (and **Add to Home Screen**), or use **Encrypted Backup** export/import.

# Run Steady locally

1. Open a terminal in this directory.
2. Run `npm start` with Node.js 22 or later installed.
3. Open `http://127.0.0.1:4173/` in your browser.

Run `npm test` with Node.js to check scheduling, progress calculations, typing scores, and backup validation.

# Use your daily plan

1. Add a task name, category, start time, and end time.
2. Select **This is my plan** to save the day.
3. Mark completed tasks on the dashboard.
4. Select **Edit my day** to change the schedule without resetting completion.
5. Open **Journal** to record learning, missed work, and private thoughts.

A fresh local calendar date opens the planner. Reopening a saved day returns to its dashboard. Unfinished new-day drafts are saved separately.

# Keep your records

Use **Backup & settings → Export backup** regularly. Browser storage belongs to this browser and this website address. It does not sync between devices or between a local preview and the published site. To move records, export from the old address and restore at the new address.

The app stores tasks, journal text, prayer records, lesson attempts, typing results, projects, and settings in versioned localStorage. A running timer uses an end timestamp and survives reloads. Multiple-tab changes pause saving in a stale tab to prevent overwriting newer records.

The application shell is cached after the first successful load. Official learning links and online prayer timings require internet access. The app does not encrypt local records. Keep exported journal backups private.

# First-release scope

The daily planner, checklist, timer, journal, Salah records, task progress filters, typing exercises, project tracker, and backup controls are functional. Learning contains introductory lessons and practice checks, not complete courses or official IELTS grading. German audio uses an available device voice. Prayer calculations are optional and must be compared with the user's trusted local timetable. University guidance links are planning resources; the app does not claim that programme eligibility or 2027 deadlines have been verified.

Resume and LinkedIn outputs are editable drafts based on recorded work. Nothing is posted automatically. The website timer cannot float above other Mac applications. Desktop integration, comprehensive curricula, spaced repetition, and richer admissions tracking remain future work.

See `ARCHITECTURE.md` for state ownership and implementation decisions.


# Local AI and IELTS writing

Open **Learning → IELTS writing studio** to study an authored sample, type its paragraph, write an independent response, or generate a personalised Task 2 paragraph. Task 1 includes a fictional chart and its data. Writing autosaves, and **Start a fresh attempt** retains the earlier attempt. The model can give specific feedback and use its latest suggested next step in a new exercise. All samples target learning qualities rather than guaranteeing an official band score.

Open **Coach** for a proposed daily plan, an accountability review, or a LinkedIn draft. **Review in morning planner** transfers a proposal into an editable draft; choose **This is my plan** to commit it. Saved plans are protected. Review fixed commitments and prayer windows yourself before saving.

This Mac uses the instruction-following Qwen3 variant in Ollama, `qwen3:4b-instruct-2507-q4_K_M`. Run `bash scripts/start-local.sh` to start the local services and resume a missing model download. The downloaded runtime and model files are in the parent workspace's `work/` directory. Ollama also creates its standard identity key in `~/.ollama`. The startup script sets `OLLAMA_NO_CLOUD=1`; no API key or cloud subscription is needed. If using a separately started Ollama service, stop it and use this startup script to apply these settings.

The model download is about 2.5 GB. Use **Check connection** to see installation progress. Generation uses memory beyond the download size. Closing other heavy apps can help on an 8 GB Mac. This app unloads the model after each response. The bundled launcher uses CPU-only mode because Metal could not initialise in this execution environment. GPU acceleration can be revisited later; no cloud fallback is used.

Generated content, writing attempts, feedback and coach drafts are included in normal backups. No messages are published. Journals and prayer records are not AI context. The portable `Steady.html` works for saved exercises but cannot run the local server itself; use the localhost app for generation.

## Native desktop focus companion

Open `outputs/Steady Focus 0.2.app` (Apple Silicon, macOS 14+). The SwiftUI/AppKit panel floats above normal windows, joins desktop spaces, can be dragged, and reopens from its menu-bar timer icon. Start a planned session in the website or a free 25-minute session in the panel. Pause/resume synchronizes in either direction. Reflect in the website; free-session reflections append to the daily learning log.

The companion starts the local launcher automatically. Keep the `steady` and `work` folders in this workspace: this prototype references that launcher and uses the installed Node runtime. It is not yet a self-contained distribution of the full app. The focus service listens only on 127.0.0.1:4176, persists an atomic snapshot in `work/focus-state.json`, and uses revisions to reject stale changes. Only the Steady browser origins on port 4173 are allowed. The timer counts elapsed wall time, including sleep. No automatic login item is installed.

Rebuild with `bash scripts/build-focus.sh`. This uses the installed Command Line Tools, macOS SDK and `swiftc`, without opening full Xcode. The rest of Steady remains the local website; a full SwiftUI version would move the screens and browser records into native views and local storage.

## Mac application

Open **Finder → Applications → Steady**. The build script produces `outputs/Steady.app` for installation. This is an AppKit desktop window using WebKit for the existing interface, not a full SwiftUI rewrite. It starts the existing local runtime, uses native macOS window controls, and keeps its own persistent WebKit records. `File > Import browser backup` migrates an exported JSON backup after an in-app review. The browser copy is retained. Keep the workspace folders in place for this development build. Build with `bash scripts/build-desktop.sh`.

Learning now includes seven roadmaps: IELTS, Python/ML, maths/aptitude, DSA, German, research and typing. Each stage has topics, practice, and evidence criteria. Completed stages are self-reported and saved separately from assessed starter lessons. Backups include roadmap records and older backups migrate with empty roadmap progress.

## Administrator and task reminders

Administrator manages your name, IELTS target date, transparency, sidebar visibility and backups. Hiding a section preserves its records. Administrator always remains accessible.

In the installed Mac app, select Administrator → Enable notifications and allow Steady in macOS. Send test alert checks delivery. Saving a daily plan schedules the next 60 future, incomplete tasks using your Mac's local timezone. Editing, deleting or completing tasks updates pending reminders. Draft plans do not notify. Disable reminders cancels pending task alerts; enabling again restores future reminders. macOS notification settings and Focus mode control presentation.

The Mac app and browser have separate records. Save plans in the Mac app for native reminders. Notifications use Apple's local notification system, without a cloud service. Delivery while asleep and across timezone changes has not been verified.

## Steady 0.3 daily routine and packaging

The installed /Applications/Steady.app now bundles Node, its dynamic libraries, the interface, Ollama runtime and the focus helper. Model assets, backup snapshots, logs and focus state live in ~/Library/Application Support/Steady. The installed build no longer depends on this source workspace. Earlier prototype folder-dependency notes above apply only to older builds.

Build with `bash scripts/build-focus.sh`, `bash scripts/build-desktop.sh`, then `python3 scripts/bundle-runtime.py`. The packager uses the installed Node runtime and downloaded Ollama resources from the development workspace; no network download occurs during packaging.

Today includes capacity, reserved break time and three outcomes. Saved plans expose reviewed move/shorten/skip actions, evening check-in, revision and weekly review. Learning includes spaced recall cards; new starter lesson completions create a revision prompt. Profile supports practice evidence and project-linked evidence. Administrator adds native backup history and actual notification status. See the output Mac guide for usage and limitations.
