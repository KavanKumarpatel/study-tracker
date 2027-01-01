const OWNER = 'KavanKumarpatel'
const REPO = 'study-tracker-data'
const BRANCH = 'main'
const API = 'https://api.github.com'
const DATABASE_PATH = 'studyflow-data.json'
const README_PATH = 'README.md'
const START_MARKER = '<!-- STUDYFLOW_TIME_LOG_START -->'
const END_MARKER = '<!-- STUDYFLOW_TIME_LOG_END -->'

function headers(token, extra = {}) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + token,
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra
  }
}
function base64Encode(value) {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}
function base64Decode(value) {
  const binary = atob((value || '').replace(/\s/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}
async function parseError(response) {
  let message = response.status + ' ' + response.statusText
  try {
    const body = await response.json()
    if (body.message) message = body.message
    if (body.errors?.length) message += ' (' + body.errors.map(x => x.message || x.code).join(', ') + ')'
  } catch {}
  return new Error(message)
}
async function getFile(path, token) {
  const url = API + '/repos/' + OWNER + '/' + REPO + '/contents/' + encodeURIComponent(path).replace(/%2F/g, '/') + '?ref=' + BRANCH
  const response = await fetch(url, { headers: headers(token) })
  if (response.status === 404) return null
  if (!response.ok) throw await parseError(response)
  const result = await response.json()
  return { sha: result.sha, content: base64Decode(result.content || ''), path: result.path }
}
async function putFile(path, content, token, message) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await getFile(path, token)
    const payload = {
      message,
      content: base64Encode(content),
      branch: BRANCH
    }
    if (current?.sha) payload.sha = current.sha
    const response = await fetch(API + '/repos/' + OWNER + '/' + REPO + '/contents/' + encodeURIComponent(path).replace(/%2F/g, '/'), {
      method: 'PUT',
      headers: headers(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload)
    })
    if (response.ok) return response.json()
    if (response.status === 409 || response.status === 422) {
      if (attempt < 3) continue
    }
    throw await parseError(response)
  }
  throw new Error('GitHub file changed repeatedly. Please press Sync now and try again.')
}
export async function validateRepositoryToken(token) {
  const response = await fetch(API + '/repos/' + OWNER + '/' + REPO, { headers: headers(token) })
  if (!response.ok) throw await parseError(response)
  const repo = await response.json()
  if (repo.full_name?.toLowerCase() !== (OWNER + '/' + REPO).toLowerCase()) {
    throw new Error('This token does not have access to the Study Tracker repository.')
  }
  return repo
}
export async function loadStudyflowDatabase(token) {
  const file = await getFile(DATABASE_PATH, token)
  if (!file) return null
  let data
  try { data = JSON.parse(file.content) } catch {
    throw new Error('studyflow-data.json is not valid JSON. Please check the file before syncing.')
  }
  return data
}
function formatDuration(minutes) {
  const value = Math.max(0, Math.floor(Number(minutes) || 0))
  const hours = Math.floor(value / 60)
  const remaining = value % 60
  if (hours && remaining) return hours + 'h ' + remaining + 'm'
  if (hours) return hours + 'h'
  return value + 'm'
}
function buildProjectFocusBlock(sessions = [], projects = []) {
  const projectNames = new Map((projects || []).map(project => [project.id, project.name]))
  const totals = new Map()
  ;(sessions || []).forEach(session => {
    if (session.mode && session.mode !== 'Focus') return
    const date = session.date
    const minutes = Math.max(0, Number(session.minutes) || 0)
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date || '') || !minutes) return
    const project = projectNames.get(session.projectId) || 'Unassigned'
    const key = date + '|' + project
    totals.set(key, (totals.get(key) || 0) + minutes)
  })
  const rows = Array.from(totals.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, minutes]) => {
      const [date, project] = key.split('|')
      return '| ' + date + ' | ' + project.replace(/\\|/g, '/') + ' | ' + formatDuration(minutes) + ' | ' + minutes + ' |'
    })
  return [
    START_MARKER,
    '## StudyFlow project focus-time log',
    '',
    'This table is updated automatically when StudyFlow syncs to your private GitHub database.',
    'Only saved Focus sessions are counted. Short and long breaks are excluded.',
    '',
    '| Date | Project | Focus time | Focus minutes |',
    '| --- | --- | ---: | ---: |',
    ...(rows.length ? rows : ['| No focus sessions recorded yet | — | 0m | 0 |']),
    '',
    '_Last synchronised: ' + new Date().toISOString() + '_',
    END_MARKER
  ].join('\\n')
}
function withFocusBlock(readme, sessions, projects) {
  const block = buildProjectFocusBlock(sessions, projects)
  const start = readme.indexOf(START_MARKER)
  const end = readme.indexOf(END_MARKER)
  if (start >= 0 && end >= start) {
    return readme.slice(0, start) + block + readme.slice(end + END_MARKER.length)
  }
  return readme.replace(/\\s*$/, '') + '\\n\\n' + block + '\\n'
}
export async function syncStudyflowToGitHub(token, appData) {
  const safeData = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    projects: appData.projects || [],
    tasks: appData.tasks || [],
    sessions: appData.sessions || [],
    notes: appData.notes || [],
    subjects: appData.subjects || [],
    goal: appData.goal || 4,
    examDate: appData.examDate || '',
    routineLogs: appData.routineLogs || {},
    routineStartDate: appData.routineStartDate || '',
    abacusLogs: appData.abacusLogs || {},
    driveFolder: appData.driveFolder || null
  }
  const json = JSON.stringify(safeData, null, 2) + '\n'
  const databaseResult = await putFile(DATABASE_PATH, json, token, 'Sync StudyFlow database')
  const readme = await getFile(README_PATH, token)
  if (!readme) throw new Error('README.md was not found in the repository.')
  const updatedReadme = withFocusBlock(readme.content, safeData.sessions, safeData.projects)
  if (updatedReadme !== readme.content) {
    await putFile(README_PATH, updatedReadme, token, 'Update StudyFlow project focus-time log')
  }
  return { databaseSha: databaseResult.content?.sha || null, syncedAt: new Date().toISOString() }
}
export const STUDYFLOW_DATABASE_PATH = DATABASE_PATH
