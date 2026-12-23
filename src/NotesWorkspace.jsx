import React, { useEffect, useMemo, useState } from 'react'
import { BookOpen, FileText, NotebookPen, Cloud, FolderOpen, Save, Search, Plus, Trash2, X, RefreshCw, ExternalLink, CheckCircle2, Tag, Settings2 } from 'lucide-react'

const CLIENT_SCOPE = 'https://www.googleapis.com/auth/drive.file'
function loadScriptOnce(src, id) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id)
    if (existing) {
      if (existing.dataset.loaded === 'true') return resolve()
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Google script could not be loaded.')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.id = id
    script.src = src
    script.async = true
    script.defer = true
    script.onload = () => { script.dataset.loaded = 'true'; resolve() }
    script.onerror = () => reject(new Error('Google script could not be loaded.'))
    document.head.appendChild(script)
  })
}
async function driveRequest(token, url, options = {}) {
  const response = await fetch(url, { ...options, headers: { Authorization: 'Bearer ' + token, ...(options.headers || {}) } })
  if (!response.ok) {
    let message = response.status + ' ' + response.statusText
    try { const body = await response.json(); message = body.error?.message || message } catch {}
    throw new Error(message)
  }
  if (response.status === 204) return null
  const type = response.headers.get('content-type') || ''
  return type.includes('application/json') ? response.json() : response.text()
}
function makeMultipart(metadata, content) {
  const boundary = 'studyflow_' + Math.random().toString(36).slice(2)
  const body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(metadata) +
    '\r\n--' + boundary + '\r\nContent-Type: text/markdown; charset=UTF-8\r\n\r\n' + content +
    '\r\n--' + boundary + '--'
  return { boundary, body }
}
const shortDate = value => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Just now'

export default function NotesWorkspace({ notes = [], setNotes }) {
  const [config, setConfig] = useState(() => {
    try { return JSON.parse(localStorage.getItem('studyflow-drive-config') || '{}') } catch { return {} }
  })
  const [folder, setFolder] = useState(() => {
    try { return JSON.parse(localStorage.getItem('studyflow-drive-folder') || 'null') } catch { return null }
  })
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [draft, setDraft] = useState({ title: '', body: '', category: 'General', tags: '' })

  useEffect(() => { localStorage.setItem('studyflow-drive-config', JSON.stringify(config)) }, [config])
  useEffect(() => { localStorage.setItem('studyflow-drive-folder', JSON.stringify(folder)) }, [folder])

  const filtered = useMemo(() => notes.filter(note =>
    (note.title + ' ' + (note.body || '') + ' ' + (note.tags || '')).toLowerCase().includes(search.toLowerCase())
  ).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')), [notes, search])

  const startNew = () => {
    setSelectedId(null)
    setDraft({ title: '', body: '', category: 'General', tags: '' })
    setMessage('')
  }
  const openNote = note => {
    setSelectedId(note.id)
    setDraft({ title: note.title || '', body: note.body || '', category: note.category || 'General', tags: note.tags || '' })
    setMessage('')
  }
  const createDefaultFolder = async accessToken => {
    const result = await driveRequest(accessToken, 'https://www.googleapis.com/drive/v3/files?fields=id,name', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'StudyFlow Notes', mimeType: 'application/vnd.google-apps.folder', appProperties: { studyflow: 'notes-folder' } })
    })
    const newFolder = { id: result.id, name: result.name }
    setFolder(newFolder)
    return newFolder
  }
  const connectDrive = async () => {
    if (!config.clientId) { setShowSettings(true); setMessage('Add your Google OAuth Client ID first.'); return }
    setBusy(true)
    setMessage('Opening Google authorization...')
    try {
      await loadScriptOnce('https://accounts.google.com/gsi/client', 'studyflow-google-identity')
      const accessToken = await new Promise((resolve, reject) => {
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: config.clientId,
          scope: CLIENT_SCOPE,
          callback: response => response.error ? reject(new Error(response.error_description || response.error)) : resolve(response.access_token),
          error_callback: error => reject(new Error(error.message || 'Google sign-in was cancelled.'))
        })
        client.requestAccessToken({ prompt: 'consent' })
      })
      setToken(accessToken)
      if (!folder?.id) {
        const newFolder = await createDefaultFolder(accessToken)
        setMessage('Google Drive connected. Created a StudyFlow Notes folder in My Drive.')
        return
      }
      setMessage('Google Drive connected. Notes will save in ' + folder.name + '.')
    } catch (error) {
      setMessage('Drive connection failed: ' + error.message)
    } finally {
      setBusy(false)
    }
  }
  const chooseFolder = async () => {
    if (!token) { setMessage('Connect Google Drive first.'); return }
    if (!config.apiKey || !config.appId) { setShowSettings(true); setMessage('Add your Google API key and project number to enable the Drive folder picker.'); return }
    setBusy(true)
    try {
      await loadScriptOnce('https://apis.google.com/js/api.js', 'studyflow-google-api')
      await new Promise(resolve => window.gapi.load('picker', { callback: resolve }))
      const view = new window.google.picker.DocsView(window.google.picker.ViewId.FOLDERS)
        .setSelectFolderEnabled(true)
        .setMimeTypes('application/vnd.google-apps.folder')
      const picker = new window.google.picker.PickerBuilder()
        .setAppId(config.appId)
        .setDeveloperKey(config.apiKey)
        .setOAuthToken(token)
        .addView(view)
        .setTitle('Choose where StudyFlow saves your notes')
        .setCallback(result => {
          if (result.action === window.google.picker.Action.PICKED && result.docs?.[0]) {
            const chosen = { id: result.docs[0].id, name: result.docs[0].name }
            setFolder(chosen)
            setMessage('Notes will be saved in ' + chosen.name + '.')
          } else if (result.action === window.google.picker.Action.CANCEL) {
            setMessage('Folder selection cancelled.')
          }
        })
        .build()
      picker.setVisible(true)
    } catch (error) {
      setMessage('Could not open Drive folder picker: ' + error.message)
    } finally {
      setBusy(false)
    }
  }
  const refreshFromDrive = async () => {
    if (!token || !folder?.id) { setMessage('Connect Google Drive and choose a folder first.'); return }
    setBusy(true)
    setMessage('Looking for StudyFlow notes in Drive...')
    try {
      const q = "'" + folder.id + "' in parents and trashed = false and appProperties has { key='studyflow' and value='note' }"
      const url = 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&pageSize=100&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,webViewLink,appProperties)'
      const listing = await driveRequest(token, url)
      const remote = await Promise.all((listing.files || []).map(async file => {
        const body = await driveRequest(token, 'https://www.googleapis.com/drive/v3/files/' + file.id + '?alt=media')
        return {
          id: 'drive-' + file.id,
          driveId: file.id,
          driveUrl: file.webViewLink || '',
          title: file.name.replace(/\.md$/i, ''),
          body: typeof body === 'string' ? body : '',
          category: file.appProperties?.category || 'General',
          tags: file.appProperties?.tags || '',
          updatedAt: file.modifiedTime || new Date().toISOString()
        }
      }))
      setNotes(current => {
        const remoteIds = new Set(remote.map(note => note.driveId))
        const localOnly = current.filter(note => !note.driveId || !remoteIds.has(note.driveId))
        return [...remote, ...localOnly]
      })
      setMessage('Loaded ' + remote.length + ' StudyFlow note(s) from ' + folder.name + '.')
    } catch (error) {
      setMessage('Could not load Drive notes: ' + error.message)
    } finally {
      setBusy(false)
    }
  }
  const saveNote = async () => {
    if (!draft.title.trim()) { setMessage('Please give your note a title.'); return }
    const old = notes.find(note => note.id === selectedId)
    const note = {
      ...draft,
      id: selectedId || Date.now(),
      driveId: old?.driveId || null,
      driveUrl: old?.driveUrl || '',
      updatedAt: new Date().toISOString()
    }
    setNotes(current => [note, ...current.filter(item => item.id !== note.id)])
    setSelectedId(note.id)
    if (!token) {
      setMessage('Saved on this browser. Connect Google Drive to sync this note.')
      return
    }
    if (!folder?.id) {
      setMessage('Your note is saved locally. Choose a Drive folder before syncing.')
      return
    }
    setBusy(true)
    setMessage('Saving note to Google Drive...')
    try {
      const safeTitle = note.title.trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 120) || 'StudyFlow note'
      const metadata = {
        name: safeTitle + '.md',
        mimeType: 'text/markdown',
        appProperties: { studyflow: 'note', category: note.category || 'General', tags: (note.tags || '').slice(0, 100) }
      }
      if (!note.driveId) metadata.parents = [folder.id]
      const multipart = makeMultipart(metadata, note.body || '')
      const endpoint = 'https://www.googleapis.com/upload/drive/v3/files' + (note.driveId ? '/' + note.driveId : '') + '?uploadType=multipart&fields=id,name,webViewLink,modifiedTime'
      const response = await driveRequest(token, endpoint, {
        method: note.driveId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + multipart.boundary },
        body: multipart.body
      })
      const saved = { ...note, driveId: response.id, driveUrl: response.webViewLink || '' }
      setNotes(current => current.map(item => item.id === note.id ? saved : item))
      setMessage('Saved to Google Drive successfully.')
    } catch (error) {
      setMessage('Saved locally, but Drive sync failed: ' + error.message)
    } finally {
      setBusy(false)
    }
  }
  const deleteNote = async () => {
    const note = notes.find(item => item.id === selectedId)
    if (!note || !window.confirm('Delete this note?')) return
    if (note.driveId && token) {
      setBusy(true)
      try { await driveRequest(token, 'https://www.googleapis.com/drive/v3/files/' + note.driveId, { method: 'DELETE' }) }
      catch (error) { setMessage('Local note deleted; Drive copy could not be deleted: ' + error.message) }
      finally { setBusy(false) }
    }
    setNotes(current => current.filter(item => item.id !== selectedId))
    startNew()
  }

  return <div className="notes-page">
    <div className="notes-topbar">
      <div><div className="notes-connect-state"><span className={'drive-status-dot ' + (token ? 'online' : '')} />{token ? 'Google Drive connected' : 'Notes saved on this browser'}{folder && <span className="folder-location"><FolderOpen size={12} />{folder.name}</span>}</div><p>Capture what you learn, organise ideas and keep your revision notes close.</p></div>
      <div className="notes-top-actions"><button className="button button-outline" onClick={() => setShowSettings(value => !value)}><Settings2 size={14} /> Drive setup</button><button className="button button-primary" onClick={startNew}><Plus size={15} /> New note</button></div>
    </div>
    <div className="notes-layout">
      <aside className="surface notes-library">
        <div className="notes-library-heading"><b>My library</b><span>{notes.length}</span></div>
        <label className="notes-search"><Search size={14} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search all notes..." /></label>
        <div className="notes-list">{filtered.map(note => <button key={note.id} className={'note-list-item ' + (selectedId === note.id ? 'selected' : '')} onClick={() => openNote(note)}>
          <div className="note-list-title"><FileText size={14} /><b>{note.title || 'Untitled note'}</b></div>
          <small>{note.category || 'General'} · {shortDate((note.updatedAt || '').slice(0, 10))}</small>
          <p>{(note.body || '').replace(/[#*>-]/g, '').slice(0, 78) || 'No content yet'}</p>
          <div className="note-list-footer"><span><Tag size={10} />{note.tags || 'No tags'}</span><em>{note.driveId ? <><Cloud size={11} /> Drive</> : 'Local'}</em></div>
        </button>)}
        {!filtered.length && <div className="notes-empty"><NotebookPen size={22} /><b>{search ? 'No matching notes' : 'Your library is empty'}</b><span>{search ? 'Try a different search.' : 'Create your first study note.'}</span></div>}</div>
        <div className="notes-library-footer"><BookOpen size={14} /> Markdown notes · Private to your account</div>
      </aside>
      <section className="surface note-editor">
        <div className="note-editor-heading"><div><span className="note-editor-kicker">STUDYFLOW NOTEBOOK</span><h3>{selectedId ? 'Edit note' : 'A fresh page'}</h3></div><div className="note-editor-heading-actions">{selectedId && <button className="icon-button note-delete" title="Delete note" onClick={deleteNote}><Trash2 size={15} /></button>}<span className="autosave-label"><span /> Local-first</span></div></div>
        <label className="note-field note-title-field"><span>NOTE TITLE</span><input value={draft.title} onChange={event => setDraft(value => ({ ...value, title: event.target.value }))} placeholder="e.g. Indian Constitution — Important Articles" /></label>
        <div className="note-fields-row">
          <label className="note-field"><span>NOTEBOOK</span><select value={draft.category} onChange={event => setDraft(value => ({ ...value, category: event.target.value }))}>{['General','Exam revision','Computer Science','Aptitude','General Studies','English','Meeting notes','Ideas','Book notes'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="note-field"><span>TAGS</span><input value={draft.tags} onChange={event => setDraft(value => ({ ...value, tags: event.target.value }))} placeholder="revision, important, formulas" /></label>
        </div>
        <label className="note-field note-content-field"><span>YOUR NOTES <small>Markdown supported</small></span><textarea spellCheck="true" value={draft.body} onChange={event => setDraft(value => ({ ...value, body: event.target.value }))} placeholder={'Start writing your notes here...\n\n## Key concepts\n- Add points and reminders\n- Use **bold** for important terms\n\n## Questions to revisit\n'} /></label>
        <div className="note-editor-bottom"><span>{draft.body.length} characters · {draft.body.split(/\s+/).filter(Boolean).length} words</span><div><button className="button button-quiet" onClick={startNew}>Clear</button><button className="button button-primary" disabled={busy} onClick={saveNote}><Save size={14} />{busy ? 'Saving...' : token ? 'Save & sync Drive' : 'Save note'}</button></div></div>
        {message && <div className="notes-message"><CheckCircle2 size={14} />{message}</div>}
      </section>
    </div>
    {showSettings && <section className="surface notes-drive-settings">
      <div className="drive-settings-title"><div><div className="drive-settings-icon"><Cloud size={19} /></div></div><div><h3>Connect Google Drive</h3><p>One-time setup. You control which folder this app can use.</p></div><button className="icon-button" onClick={() => setShowSettings(false)}><X size={17} /></button></div>
      <div className="drive-config-grid">
        <label>Google OAuth Client ID<input value={config.clientId || ''} onChange={event => setConfig(value => ({ ...value, clientId: event.target.value }))} placeholder="xxxxx.apps.googleusercontent.com" /></label>
        <label>Google API key<input value={config.apiKey || ''} onChange={event => setConfig(value => ({ ...value, apiKey: event.target.value }))} placeholder="API key from Google Cloud" /></label>
        <label>Google Cloud project number<input value={config.appId || ''} onChange={event => setConfig(value => ({ ...value, appId: event.target.value }))} placeholder="Numeric project number" /></label>
      </div>
      <div className="drive-instructions">In Google Cloud Console, enable <b>Google Drive API</b> and <b>Google Picker API</b>. Create a Web application OAuth Client ID and an API key. Add <code>https://kavankumarpatel.github.io</code> under Authorized JavaScript origins. For website restrictions, allow both https://kavankumarpatel.github.io/* and https://docs.google.com/*. Under API restrictions, allow both Google Picker API and Google Drive API. While the OAuth app is in Testing, add your Google account as a test user. <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">Open Google Cloud Console <ExternalLink size={11} /></a></div>
      <div className="drive-settings-actions"><button className="button button-primary" disabled={busy || !config.clientId} onClick={connectDrive}>{busy ? 'Connecting...' : token ? 'Reconnect Google Drive' : 'Connect Google Drive'}</button><button className="button button-outline" disabled={busy || !token || !config.apiKey || !config.appId} onClick={chooseFolder}><FolderOpen size={14} /> Choose Drive folder</button><button className="button button-quiet" disabled={busy || !token || !folder} onClick={refreshFromDrive}><RefreshCw size={14} /> Import Drive notes</button></div>
      {folder && <div className="drive-folder-selected"><FolderOpen size={15} /><span>Destination folder: <b>{folder.name}</b></span></div>}
      {message && <div className="notes-message"><Cloud size={14} />{message}</div>}
      <p className="drive-permission-note">Permission requested: <code>drive.file</code> — access to files you create with StudyFlow or explicitly choose using Google's Picker. This does not grant unrestricted access to your entire Drive.</p>
    </section>}
  </div>
}
