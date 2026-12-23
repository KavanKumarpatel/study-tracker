import React, { useMemo, useState } from 'react'
import { BookOpen, FileText, NotebookPen, Save, Search, Plus, Trash2, Download, Tag, CheckCircle2, Cloud, FolderOpen, RefreshCw, Settings2, ExternalLink, HardDrive, AlertCircle } from 'lucide-react'

const noteDate = value => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Just now'

export default function NotesWorkspace({
  notes = [],
  setNotes,
  githubConnected = false,
  driveStatus = 'disconnected',
  driveFolder = null,
  driveBusy = false,
  driveMessage = '',
  driveConfig = {},
  onDriveConfigChange,
  onConnectDrive,
  onDisconnectDrive,
  onChooseDriveFolder,
  onUseDriveRoot,
  onImportDriveNotes,
  onSyncAllNotesToDrive,
  onSaveNoteToDrive,
  onDeleteNoteFromDrive
}) {
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [draft, setDraft] = useState({ title: '', body: '', category: 'General', tags: '' })
  const [message, setMessage] = useState('')
  const [showDriveSetup, setShowDriveSetup] = useState(false)
  const [saving, setSaving] = useState(false)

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
  const saveNote = async () => {
    if (!draft.title.trim()) { setMessage('Please give your note a title before saving.'); return }
    const previous = notes.find(item => String(item.id) === String(selectedId))
    const note = {
      ...draft,
      id: selectedId || Date.now(),
      driveId: previous?.driveId || null,
      driveFolderId: previous?.driveFolderId || null,
      driveUrl: previous?.driveUrl || '',
      updatedAt: new Date().toISOString()
    }
    setNotes(current => [note, ...current.filter(item => String(item.id) !== String(note.id))])
    setSelectedId(note.id)
    setSaving(true)
    try {
      if (driveStatus === 'connected' && onSaveNoteToDrive) {
        const driveMeta = await onSaveNoteToDrive(note)
        setNotes(current => current.map(item => String(item.id) === String(note.id) ? { ...item, ...driveMeta } : item))
        setMessage(githubConnected ? 'Saved to GitHub and Google Drive.' : 'Saved to Google Drive. Connect GitHub for a private JSON backup.')
      } else {
        setMessage(githubConnected
          ? 'Saved to the GitHub JSON database. Connect Google Drive to copy this note into your Drive folder.'
          : 'Note is in the current app session. Connect GitHub in Settings to save it permanently.')
      }
    } catch (error) {
      setMessage('Saved in GitHub data, but Google Drive sync failed: ' + error.message)
    } finally {
      setSaving(false)
    }
  }
  const deleteNote = async () => {
    const note = notes.find(item => String(item.id) === String(selectedId))
    if (!note || !window.confirm('Delete this note from StudyFlow?')) return
    if (note.driveId && onDeleteNoteFromDrive) {
      try { await onDeleteNoteFromDrive(note) }
      catch (error) { setMessage('Google Drive copy could not be deleted: ' + error.message) }
    }
    setNotes(current => current.filter(item => String(item.id) !== String(selectedId)))
    startNew()
    setMessage('Note deleted. GitHub will sync the change.')
  }
  const exportNote = () => {
    const text = '# ' + (draft.title || 'Untitled') + '\n\nCategory: ' + draft.category + '\nTags: ' + draft.tags + '\n\n' + draft.body
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = (draft.title || 'studyflow-note').replace(/[\\/:*?"<>|]/g, '-') + '.md'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const driveConnected = driveStatus === 'connected' || driveStatus === 'syncing'
  const updateDriveConfig = (key, value) => onDriveConfigChange?.(current => ({ ...current, [key]: value }))

  return <div className="notes-page">
    <div className="notes-topbar">
      <div className="notes-topbar-copy">
        <div className="notes-connect-state">
          <span className={'drive-status-dot ' + (githubConnected ? 'online' : '')} />
          <b>{githubConnected ? 'GitHub database connected' : 'GitHub database not connected'}</b>
          <span className="folder-location"><FileText size={12} />studyflow-data.json</span>
        </div>
        <div className="notes-secondary-status">
          <span className={'drive-status-dot ' + (driveConnected ? 'online' : '')} />
          {driveStatus === 'connected' ? 'Google Drive connected' : driveStatus === 'syncing' ? 'Google Drive syncing' : driveStatus === 'error' ? 'Google Drive needs attention' : 'Google Drive not connected'}
          {driveFolder && <span className="folder-location"><FolderOpen size={12} />{driveFolder.name}</span>}
        </div>
        <p>Capture what you learn, organise ideas and keep your revision notes close.</p>
      </div>
      <div className="notes-top-actions">
        <button className="button button-outline" onClick={() => setShowDriveSetup(value => !value)}><Settings2 size={14} /> Drive setup</button>
        <button className="button button-outline" disabled={driveBusy || !driveConnected || !notes.length} onClick={onSyncAllNotesToDrive}><Cloud size={14} /> Sync all to Drive</button>
        <button className="button button-primary" onClick={startNew}><Plus size={15} /> New note</button>
      </div>
    </div>

    {showDriveSetup && <section className="surface notes-drive-settings">
      <div className="drive-settings-title">
        <div className="drive-settings-icon"><HardDrive size={19} /></div>
        <div><h3>Google Drive notes backup</h3><p>Keep a Markdown copy of each note in a folder you choose.</p></div>
        <span className={'github-storage-badge ' + (driveConnected ? 'connected' : '')}>{driveStatus === 'connected' ? 'Connected' : driveStatus === 'syncing' ? 'Syncing' : driveStatus === 'error' ? 'Needs attention' : 'Not connected'}</span>
      </div>
      <div className="drive-config-grid">
        <label>Google OAuth Client ID<input value={driveConfig.clientId || ''} onChange={event => updateDriveConfig('clientId', event.target.value)} placeholder="xxxxx.apps.googleusercontent.com" /></label>
        <label>Google API key<input value={driveConfig.apiKey || ''} onChange={event => updateDriveConfig('apiKey', event.target.value)} placeholder="Google Cloud API key" /></label>
        <label>Google Cloud project number<input value={driveConfig.projectNumber || ''} onChange={event => updateDriveConfig('projectNumber', event.target.value)} placeholder="Numeric project number" /></label>
      </div>
      <div className="drive-instructions">
        In <b>Google Cloud Console</b>, enable <b>Google Drive API</b> and <b>Google Picker API</b>. Create a Web application OAuth Client ID and add <code>https://kavankumarpatel.github.io</code> as an authorised JavaScript origin. Create an API key and restrict it to your site and the Google Drive / Picker APIs. While the OAuth app is in Testing, add your Google account as a test user.
        <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">Open Google Cloud Console <ExternalLink size={11} /></a>
      </div>
      <div className="drive-settings-actions">
        <button className="button button-primary" disabled={driveBusy || !driveConfig.clientId} onClick={onConnectDrive}>{driveBusy ? 'Please wait...' : driveConnected ? 'Reconnect Google Drive' : 'Connect Google Drive'}</button>
        <button className="button button-outline" disabled={driveBusy || !driveConnected || !driveConfig.apiKey || !driveConfig.projectNumber} onClick={onChooseDriveFolder}><FolderOpen size={14} /> Choose Drive folder</button>
        <button className="button button-quiet" disabled={driveBusy || !driveConnected} onClick={onUseDriveRoot}><HardDrive size={14} /> Use My Drive root</button>
        <button className="button button-quiet" disabled={driveBusy || !driveConnected} onClick={onImportDriveNotes}><RefreshCw size={14} /> Import Drive notes</button>
        {driveConnected && <button className="button button-danger" disabled={driveBusy} onClick={onDisconnectDrive}>Disconnect</button>}
      </div>
      {driveFolder && <div className="drive-folder-selected"><FolderOpen size={15} /><span>Saving notes in <b>{driveFolder.name}</b></span>{driveFolder.url && <a href={driveFolder.url} target="_blank" rel="noreferrer">Open folder <ExternalLink size={11} /></a>}</div>}
      {driveMessage && <div className={'notes-message ' + (driveStatus === 'error' ? 'error' : '')}><Cloud size={14} />{driveMessage}</div>}
      <p className="drive-permission-note">Google access: <code>drive.file</code>. This allows StudyFlow to create and manage the files you create or explicitly choose with the Picker; it does not grant unrestricted access to your whole Drive. Google access tokens expire, so reconnect after a reload or expiry.</p>
    </section>}

    <div className="notes-layout">
      <aside className="surface notes-library">
        <div className="notes-library-heading"><b>My library</b><span>{notes.length}</span></div>
        <label className="notes-search"><Search size={14} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search all notes..." /></label>
        <div className="notes-list">{filtered.map(note => <button key={note.id} className={'note-list-item ' + (String(selectedId) === String(note.id) ? 'selected' : '')} onClick={() => openNote(note)}>
          <div className="note-list-title"><FileText size={14} /><b>{note.title || 'Untitled note'}</b></div>
          <small>{note.category || 'General'} · {noteDate((note.updatedAt || '').slice(0, 10))}</small>
          <p>{(note.body || '').replace(/[#*>-]/g, '').slice(0, 78) || 'No content yet'}</p>
          <div className="note-list-footer"><span><Tag size={10} />{note.tags || 'No tags'}</span><em>{note.driveId ? <><Cloud size={11} /> Drive</> : githubConnected ? 'GitHub JSON' : 'Session'}</em></div>
        </button>)}
        {!filtered.length && <div className="notes-empty"><NotebookPen size={22} /><b>{search ? 'No matching notes' : 'Your library is empty'}</b><span>{search ? 'Try a different search.' : 'Create your first study note.'}</span></div>}</div>
        <div className="notes-library-footer"><BookOpen size={14} /> Notes are stored in GitHub JSON and optionally copied to Drive</div>
      </aside>
      <section className="surface note-editor">
        <div className="note-editor-heading"><div><span className="note-editor-kicker">STUDYFLOW NOTEBOOK</span><h3>{selectedId ? 'Edit note' : 'A fresh page'}</h3></div><div className="note-editor-heading-actions">{selectedId && <button className="icon-button note-delete" title="Delete note" onClick={deleteNote}><Trash2 size={15} /></button>}<span className="autosave-label"><span /> {githubConnected ? 'GitHub JSON' : 'Not synced'}</span></div></div>
        <label className="note-field note-title-field"><span>NOTE TITLE</span><input value={draft.title} onChange={event => setDraft(value => ({ ...value, title: event.target.value }))} placeholder="e.g. Indian Constitution — Important Articles" /></label>
        <div className="note-fields-row">
          <label className="note-field"><span>NOTEBOOK</span><select value={draft.category} onChange={event => setDraft(value => ({ ...value, category: event.target.value }))}>{['General','Exam revision','Computer Science','Aptitude','General Studies','English','Ideas','Book notes'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="note-field"><span>TAGS</span><input value={draft.tags} onChange={event => setDraft(value => ({ ...value, tags: event.target.value }))} placeholder="revision, important, formulas" /></label>
        </div>
        <label className="note-field note-content-field"><span>YOUR NOTES <small>Markdown supported</small></span><textarea spellCheck="true" value={draft.body} onChange={event => setDraft(value => ({ ...value, body: event.target.value }))} placeholder={'Start writing your notes here...\n\n## Key concepts\n- Add points and reminders\n- Use **bold** for important terms\n\n## Questions to revisit\n'} /></label>
        <div className="note-editor-bottom"><span>{draft.body.length} characters · {draft.body.split(/\s+/).filter(Boolean).length} words</span><div><button className="button button-quiet" onClick={startNew}>Clear</button><button className="button button-outline" disabled={!draft.title.trim()} onClick={exportNote}><Download size={14} /> Export MD</button><button className="button button-primary" disabled={saving} onClick={saveNote}><Save size={14} />{saving ? 'Saving...' : 'Save note'}</button></div></div>
        {message && <div className="notes-message"><CheckCircle2 size={14} />{message}</div>}
      </section>
    </div>
  </div>
}
