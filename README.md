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

## Website active-time tracking

The **Website time** section tracks the StudyFlow tab only. Time is counted while the tab is visible and the user has interacted with the page recently. It pauses when the tab is hidden or idle. It does not monitor other websites, tabs or desktop applications.
