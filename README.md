# StudyFlow — Personal Study Tracker

A responsive React + Vite study workspace for organising projects, tasks, focus sessions, notes and study analytics.

## Features

- Projects with their own task lists and progress.
- Task details, priorities, due dates, estimated time and checklists.
- Focus timer with 25-minute focus, 5-minute short break and 15-minute long break.
- Notes workspace with Markdown editing, categories, tags and search.
- Weekly focus charts, project-wise time investment, study streaks, exam countdown and daily goals.
- Custom dark and light themes with user-defined colors, presets, preview and Apply / Discard controls.
- CCE Group-B Mains Daily Routine checklist with Done / Partial / Missed statuses, weekly completion bars and monthly calendar heatmap.
- Daily hard-work reminder on the home dashboard with 400 date-based quote combinations.
- Home-screen routine progress snapshot and improved mobile navigation drawer.
- Mind Growth mental-abacus tracker with a daily 200-operation target, visualisation guidance, saved daily counts, weekly bars and monthly heatmap.
- Mind Growth rewards: XP for each operation, a daily completion bonus, seven progression levels, date-locked scratch-card rewards and eight consistency milestones.
- Original daily mindset quotes focused on attention, discipline, accuracy and sustainable consistency.
- Responsive dark and light themes.

## Run locally

Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

## Private study-data storage

This repository contains the public website code only. Personal notes, tasks and focus sessions should be stored in a separate **private** GitHub repository so they are not publicly readable.

1. Create a private repository named **`study-tracker-data`** under your GitHub account.
2. Turn on **Add a README file** so the new repository has a `main` branch.
3. Create a [GitHub fine-grained personal access token](https://github.com/settings/personal-access-tokens/new).
4. Give the token access to only **`study-tracker-data`**.
5. Grant **Contents: Read and write**. Metadata read-only is sufficient.
6. In StudyFlow, open **Settings → GitHub database connection**, paste the token, and select **Connect GitHub**.

StudyFlow automatically writes all app data to **`studyflow-data.json`** in the private data repository. The private repository's **`README.md`** receives a date-wise project focus-time summary. Changes are synced a few seconds after edits; you can also select **Sync now** in Settings.

The token is held only in the current browser session and is never committed to either repository. Reconnect after opening a new browser session. Do not paste the token into chat or commit it into code.

## Google Drive notes sync

StudyFlow can also keep a Markdown copy of each note in a Google Drive folder. GitHub remains the full app database; Drive is an additional notes destination.

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project.
2. Enable **Google Drive API** and **Google Picker API**.
3. Configure the OAuth consent screen. If the app is in Testing, add your Google account as a test user.
4. Create an OAuth Client ID with application type **Web application**. Add `https://kavankumarpatel.github.io` as an authorised JavaScript origin.
5. Create an API key. Restrict it to the StudyFlow website and Google Drive / Picker APIs.
6. In StudyFlow → Notes → Drive setup, enter the OAuth Client ID, API key and Cloud project number; then connect Google Drive.
7. StudyFlow creates a `StudyFlow Notes` folder automatically. You can use **Choose Drive folder** to pick a different folder.

Notes saved while Drive is connected are copied as Markdown files to the chosen folder. **Sync all to Drive** copies existing notes, and **Import Drive notes** brings StudyFlow-created notes back into the app.

Google access is requested with the `drive.file` scope so the app can work with files it creates or that you explicitly select, rather than requesting unrestricted access to all Drive files. Google access tokens are short-lived and held in memory; reconnect after a reload or when Google reports that the token has expired.
