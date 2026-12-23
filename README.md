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
