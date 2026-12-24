# StudyFlow — Personal Study Tracker

A responsive React + Vite study workspace for organising projects, tasks, focus sessions, notes and active website time.

## Features

- Projects with their own task lists and progress.
- Task details, priorities, due dates, estimated time and checklists.
- Focus timer with 25-minute focus, 5-minute short break and 15-minute long break.
- Notes workspace with Markdown editing, categories, tags and search.
- Website active-time tracking while the StudyFlow tab is visible and recently active.
- Weekly activity charts, study streaks, exam countdown and daily goals.
- Responsive dark and light themes.

## Run locally

Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

## Private study-data storage

This repository contains the public website code only. Personal notes, tasks, focus sessions and website-time totals should be stored in a separate **private** GitHub repository so they are not publicly readable.

1. Create a private repository named **`study-tracker-data`** under your GitHub account.
2. Turn on **Add a README file** so the new repository has a `main` branch.
3. Create a [GitHub fine-grained personal access token](https://github.com/settings/personal-access-tokens/new).
4. Give the token access to only **`study-tracker-data`**.
5. Grant **Contents: Read and write**. Metadata read-only is sufficient.
6. In StudyFlow, open **Settings → GitHub database connection**, paste the token, and select **Connect GitHub**.

StudyFlow automatically writes all app data to **`studyflow-data.json`** in the private data repository. The private repository's **`README.md`** receives a day-by-day website active-time summary. Changes are synced a few seconds after edits; you can also select **Sync now** in Settings.

The token is held only in the current browser session and is never committed to either repository. Reconnect after opening a new browser session. Do not paste the token into chat or commit it into code.

## Browser website-time tracking

StudyFlow includes a separate **Manifest V3 browser extension** in `browser-extension/` for Microsoft Edge and Chromium-based browsers. It records active time for the foreground HTTP/HTTPS tab while the browser window is focused and the computer is not idle.

The extension is **paused by default**; turn it on from the StudyFlow Website time page or its toolbar popup after installation. It stores **hostname + date + active seconds only**. It does not store page paths, query strings, page titles, page contents, passwords, or form data. It excludes the StudyFlow host itself. The browser's `tabs` permission is required to read the active tab URL, and the `idle` permission is used to pause timing when the computer is idle or locked.

### Install in Microsoft Edge

1. Download this repository as a ZIP and extract it.
2. Open `edge://extensions` and enable **Developer mode**.
3. Select **Load unpacked**.
4. Choose the extracted `browser-extension` folder (the folder containing `manifest.json`).
5. Open StudyFlow → **Website time** and select **Refresh**. The extension sends its date-wise hostname totals to the app.
6. When the private GitHub database is connected, the imported browser activity is saved with the rest of your StudyFlow data.

For Chrome, use `chrome://extensions` and follow the same **Developer mode → Load unpacked** steps. Install the extension separately in each browser profile you want to track.

The extension tracks browser websites only. It does not monitor Windows desktop applications, other browsers where it is not installed, or private/incognito windows unless the browser explicitly allows the extension there.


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
