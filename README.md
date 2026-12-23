# StudyFlow — Personal Study Tracker

A responsive React + Vite study dashboard for tracking focus time, tasks, exam preparation and weekly progress.

## Features
- Overview dashboard with today's study time, completed tasks, current streak and total study time.
- Pomodoro timer with focus, short break and long break modes.
- Task manager with subjects, estimated time and Pending / In Progress / Completed states.
- Analytics with a seven-day study chart and subject-wise time breakdown.
- Exam countdown and configurable daily study goal.
- Local persistence using browser localStorage.
- Responsive layout and dark / light theme.

## Run locally
Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages
1. Open repository **Settings → Pages**.
2. Select **GitHub Actions** as the build and deployment source.
3. Open **Actions** and monitor the deployment workflow after pushing to `main`.
4. The site URL will be https://kavankumarpatel.github.io/study-tracker/

The included workflow builds the app and publishes the `dist` folder on pushes to `main`.

## Data and privacy
No backend or account is required. Tasks, preferences and sessions are stored locally in this browser. Clearing browser site data removes them.


## Notes workspace and Google Drive

- Create, search, edit and delete Markdown study notes in the Notes section.
- Notes are stored locally in this browser by default.
- To sync notes to Drive, configure a Google Cloud project in Notes → Drive setup:
  1. Enable Google Drive API and Google Picker API.
  2. Create a Web application OAuth Client ID and an API key.
  3. Add `https://kavankumarpatel.github.io` as an authorized JavaScript origin.
  4. For website restrictions, allow both `https://kavankumarpatel.github.io/*` and `https://docs.google.com/*`. Under API restrictions, allow both Google Picker API and Google Drive API.
  5. During OAuth testing, add your Google account as a test user.
  6. Enter the Client ID, API key and project number in StudyFlow, then connect Google Drive.
- StudyFlow requests the narrower `drive.file` scope. It saves notes in the default `StudyFlow Notes` folder or a folder you explicitly choose in Google Picker. It does not request unrestricted access to the entire Drive.
- Drive access tokens are held in memory for the current browser session; reconnect after reloading the site or when the token expires.

## Website active-time tracking

The Website time section tracks StudyFlow tab activity in this browser. It counts while the tab is visible and there has been an interaction within the previous two minutes. It pauses when the tab is hidden or idle. It does not monitor other sites, browser tabs or desktop applications. Activity data is stored locally on this device.
