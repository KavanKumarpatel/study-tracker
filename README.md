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

## Permanent data storage

The single database file for the app is **`studyflow-data.json`**.

It stores projects, tasks, notes, focus sessions, settings and daily active-time totals. Once connected, StudyFlow automatically writes updates to this file on the `main` branch. Git history provides a version history of database changes.

To enable sync in the website:

1. Create a [GitHub fine-grained personal access token](https://github.com/settings/personal-access-tokens/new).
2. Set repository access to only **KavanKumarpatel/study-tracker**.
3. Grant **Contents: Read and write**. Metadata read-only is sufficient.
4. In StudyFlow, open **Settings → GitHub database connection**, paste the token, and select **Connect GitHub**.
5. The token is kept only in the current browser session and is never written to this repository.

Changes are automatically synced a few seconds after edits. You can also select **Sync now** in Settings. Reconnect GitHub after opening a new browser session.

## Website active-time log

The **Website time** section tracks the StudyFlow tab only. Time is counted while the tab is visible and the user has interacted with the page recently. It pauses when the tab is hidden or idle. It does not monitor other websites, tabs or desktop applications.

Daily totals are stored in `studyflow-data.json` and summarised below in this README.

<!-- STUDYFLOW_TIME_LOG_START -->
## StudyFlow website active-time log

This table is updated automatically by StudyFlow when GitHub sync runs.

| Date | Active time | Active seconds |
| --- | ---: | ---: |
| No activity recorded yet | 0m | 0 |

<!-- STUDYFLOW_TIME_LOG_END -->

## Notes

Notes are stored in the same GitHub JSON database as tasks and projects. They can also be exported individually as Markdown files from the Notes workspace.
