const DRIVE_API = 'https://www.googleapis.com/drive/v3'
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3'
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

function loadScript(src, id) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id)
    if (existing) {
      if (existing.dataset.loaded === 'true') return resolve()
      existing.addEventListener('load', resolve, { once: true })
      existing.addEventListener('error', () => reject(new Error('Google script failed to load.')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.id = id
    script.src = src
    script.async = true
    script.defer = true
    script.onload = () => { script.dataset.loaded = 'true'; resolve() }
    script.onerror = () => reject(new Error('Google script failed to load. Check your network and try again.'))
    document.head.appendChild(script)
  })
}

async function driveFetch(token, url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: 'Bearer ' + token, ...(options.headers || {}) }
  })
  if (!response.ok) {
    let message = response.status + ' ' + response.statusText
    try {
      const body = await response.json()
      message = body.error?.message || message
      if (body.error?.errors?.[0]?.reason) message += ' (' + body.error.errors[0].reason + ')'
    } catch {}
    if (response.status === 401) message += '. Reconnect Google Drive to renew the access token.'
    if (response.status === 403) message += '. Check that Google Drive API is enabled and the OAuth app has the required access.'
    throw new Error(message)
  }
  if (response.status === 204) return null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) return response.json()
  return response.text()
}

export async function prepareGoogleDrive() {
  await loadScript('https://accounts.google.com/gsi/client', 'studyflow-google-identity')
}
export function authorizeGoogleDrive(clientId) {
  if (!clientId?.trim()) return Promise.reject(new Error('Enter your Google OAuth Client ID first.'))
  if (!window.google?.accounts?.oauth2) return Promise.reject(new Error('Google sign-in is still loading. Save the Client ID, wait a moment, then click Connect again.'))
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: DRIVE_SCOPE,
      callback: response => {
        if (response.error) {
          reject(new Error(response.error_description || response.error))
          return
        }
        if (!response.access_token) {
          reject(new Error('Google did not return an access token.'))
          return
        }
        resolve(response.access_token)
      },
      error_callback: error => reject(new Error(error.message || 'Google authorization was cancelled.'))
    })
    client.requestAccessToken({ prompt: 'consent' })
  })
}

export async function createStudyFlowFolder(token) {
  const result = await driveFetch(token, DRIVE_API + '/files?fields=id,name,mimeType,webViewLink', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'StudyFlow Notes',
      mimeType: 'application/vnd.google-apps.folder',
      appProperties: { studyflowFolder: 'true' }
    })
  })
  return { id: result.id, name: result.name, url: result.webViewLink || '' }
}

export async function chooseGoogleDriveFolder(token, apiKey, projectNumber) {
  if (!apiKey?.trim()) throw new Error('Enter your Google API key to open the Drive folder picker.')
  if (!projectNumber?.trim()) throw new Error('Enter your Google Cloud project number for the Drive folder picker.')
  await loadScript('https://apis.google.com/js/api.js', 'studyflow-google-api')
  await new Promise((resolve, reject) => {
    try { window.gapi.load('picker', { callback: resolve, onerror: () => reject(new Error('Google Picker could not load.')) }) }
    catch (error) { reject(error) }
  })
  return new Promise((resolve, reject) => {
    try {
      const folderView = new window.google.picker.DocsView(window.google.picker.ViewId.FOLDERS)
        .setSelectFolderEnabled(true)
        .setIncludeFolders(true)
        .setMode(window.google.picker.DocsViewMode.LIST)
      const picker = new window.google.picker.PickerBuilder()
        .setAppId(projectNumber.trim())
        .setDeveloperKey(apiKey.trim())
        .setOAuthToken(token)
        .setTitle('Choose your StudyFlow notes folder')
        .addView(folderView)
        .setCallback(result => {
          if (result.action === window.google.picker.Action.PICKED && result.docs?.[0]) {
            const selected = result.docs[0]
            resolve({ id: selected.id, name: selected.name, url: selected.url || '' })
          } else if (result.action === window.google.picker.Action.CANCEL) {
            resolve(null)
          } else if (result.action === window.google.picker.Action.PICKED) {
            reject(new Error('Google Picker did not return a selected folder.'))
          }
        })
        .build()
      picker.setVisible(true)
    } catch (error) { reject(error) }
  })
}

function makeMultipart(metadata, content) {
  const boundary = 'studyflow_' + Date.now().toString(36) + Math.random().toString(36).slice(2)
  const body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(metadata) +
    '\r\n--' + boundary + '\r\nContent-Type: text/markdown; charset=UTF-8\r\n\r\n' + content +
    '\r\n--' + boundary + '--'
  return { boundary, body }
}

export async function saveNoteToDrive(note, token, folder) {
  if (!token) throw new Error('Connect Google Drive before syncing notes.')
  if (!folder?.id) throw new Error('Choose a Google Drive folder before syncing notes.')
  const targetFolderId = folder.id === 'root'
    ? (await driveFetch(token, DRIVE_API + '/files/root?fields=id')).id
    : folder.id
  const metadata = {
    name: (note.title || 'StudyFlow note').trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 120) + '.md',
    mimeType: 'text/markdown',
    appProperties: {
      studyflowNote: 'true',
      studyflowNoteId: String(note.id),
      category: String(note.category || 'General').slice(0, 100),
      tags: String(note.tags || '').slice(0, 100)
    }
  }
  let fileId = note.driveId || null
  let method = 'POST'
  let endpoint = UPLOAD_API + '/files?uploadType=multipart&fields=id,name,webViewLink,modifiedTime,parents,appProperties'
  if (fileId) {
    method = 'PATCH'
    endpoint = UPLOAD_API + '/files/' + encodeURIComponent(fileId) + '?uploadType=multipart&fields=id,name,webViewLink,modifiedTime,parents,appProperties'
    const existing = await driveFetch(token, DRIVE_API + '/files/' + encodeURIComponent(fileId) + '?fields=id,parents')
    const parents = existing.parents || []
    if (!parents.includes(targetFolderId)) {
      endpoint += '&addParents=' + encodeURIComponent(targetFolderId)
      if (parents.length) endpoint += '&removeParents=' + encodeURIComponent(parents.join(','))
    }
  } else {
    metadata.parents = [folder.id]
  }
  const multipart = makeMultipart(metadata, note.body || '')
  const result = await driveFetch(token, endpoint, {
    method,
    headers: { 'Content-Type': 'multipart/related; boundary=' + multipart.boundary },
    body: multipart.body
  })
  return {
    driveId: result.id,
    driveFolderId: targetFolderId,
    driveUrl: result.webViewLink || '',
    driveModifiedAt: result.modifiedTime || new Date().toISOString()
  }
}

export async function importNotesFromDrive(token, folder) {
  if (!token || !folder?.id) throw new Error('Connect Google Drive and select your notes folder first.')
  const query = "'" + folder.id + "' in parents and trashed = false and appProperties has { key='studyflowNote' and value='true' }"
  const params = new URLSearchParams({
    q: query,
    pageSize: '100',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,modifiedTime,webViewLink,parents,appProperties)'
  })
  const listing = await driveFetch(token, DRIVE_API + '/files?' + params.toString())
  const files = listing.files || []
  const notes = await Promise.all(files.map(async file => {
    const body = await driveFetch(token, DRIVE_API + '/files/' + encodeURIComponent(file.id) + '?alt=media')
    const app = file.appProperties || {}
    const rawId = app.studyflowNoteId || 'drive-' + file.id
    const numericId = /^\d+$/.test(rawId) ? Number(rawId) : rawId
    return {
      id: numericId,
      driveId: file.id,
      driveFolderId: folder.id,
      driveUrl: file.webViewLink || '',
      title: file.name.replace(/\.md$/i, ''),
      body: typeof body === 'string' ? body : '',
      category: app.category || 'General',
      tags: app.tags || '',
      updatedAt: file.modifiedTime || new Date().toISOString()
    }
  }))
  return notes
}

export async function deleteNoteFromDrive(note, token) {
  if (!note?.driveId || !token) return
  await driveFetch(token, DRIVE_API + '/files/' + encodeURIComponent(note.driveId), { method: 'DELETE' })
}
