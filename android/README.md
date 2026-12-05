# Steady for Android

This is a separate Android app project. It packages the existing Steady interface for offline use in a local WebView, with data stored on the phone.

It supports the daily planner, task completion, learning sections, typing, journals, projects, progress, imported and exported backups, task reminders, and Salah reminders. The Android notification permission is requested when notifications are enabled.

Build an installable APK on this Mac with:

```bash
./build-apk.sh
```

The signed APK is written to `build/Steady-Android.apk`.

Phone data and Mac data are separate. Use Steady’s backup export and restore to move a copy between them.
