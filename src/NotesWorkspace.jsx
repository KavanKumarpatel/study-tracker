import React, { useMemo, useState } from 'react'
import { BookOpen, FileText, NotebookPen, Save, Search, Plus, Trash2, Download, Tag, CheckCircle2, Cloud } from 'lucide-react'

const noteDate = value => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Just now'

export default function NotesWorkspace({ notes = [], setNotes, githubConnected = false }) {
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [draft, setDraft] = useState({ title: '', body: '', category: 'General', tags: '' })
  const [message, setMessage] = useState('')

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
  const saveNote = () => {
    if (!draft.title.trim()) { setMessage('Please give your note a title before saving.'); return }
    const note = { ...draft, id: selectedId || Date.now(), updatedAt: new Date().toISOString() }
    setNotes(current => [note, ...current.filter(item => item.id !== note.id)])
    setSelectedId(note.id)
    setMessage(githubConnected ? 'Note saved. GitHub JSON sync will update automatically.' : 'Note updated in memory. Connect GitHub in Settings to save it permanently.')
  }
  const deleteNote = () => {
    if (!selectedId || !window.confirm('Delete this note?')) return
    setNotes(current => current.filter(item => item.id !== selectedId))
    startNew()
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

  return <div className="notes-page">
    <div className="notes-topbar">
      <div><div className="notes-connect-state"><span className={'drive-status-dot ' + (githubConnected ? 'online' : '')} />{githubConnected ? 'Stored in your GitHub JSON database' : 'GitHub sync not connected'}<span className="folder-location"><Cloud size={12} />studyflow-data.json</span></div><p>Capture what you learn, organise ideas and keep your revision notes close.</p></div>
      <div className="notes-top-actions"><button className="button button-outline" onClick={exportNote}><Download size={14} /> Export Markdown</button><button className="button button-primary" onClick={startNew}><Plus size={15} /> New note</button></div>
    </div>
    <div className="notes-layout">
      <aside className="surface notes-library">
        <div className="notes-library-heading"><b>My library</b><span>{notes.length}</span></div>
        <label className="notes-search"><Search size={14} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search all notes..." /></label>
        <div className="notes-list">{filtered.map(note => <button key={note.id} className={'note-list-item ' + (selectedId === note.id ? 'selected' : '')} onClick={() => openNote(note)}>
          <div className="note-list-title"><FileText size={14} /><b>{note.title || 'Untitled note'}</b></div>
          <small>{note.category || 'General'} · {noteDate((note.updatedAt || '').slice(0, 10))}</small>
          <p>{(note.body || '').replace(/[#*>-]/g, '').slice(0, 78) || 'No content yet'}</p>
          <div className="note-list-footer"><span><Tag size={10} />{note.tags || 'No tags'}</span><em><Cloud size={11} />JSON</em></div>
        </button>)}
        {!filtered.length && <div className="notes-empty"><NotebookPen size={22} /><b>{search ? 'No matching notes' : 'Your library is empty'}</b><span>{search ? 'Try a different search.' : 'Create your first study note.'}</span></div>}</div>
        <div className="notes-library-footer"><BookOpen size={14} /> All notes are stored in one JSON database</div>
      </aside>
      <section className="surface note-editor">
        <div className="note-editor-heading"><div><span className="note-editor-kicker">STUDYFLOW NOTEBOOK</span><h3>{selectedId ? 'Edit note' : 'A fresh page'}</h3></div><div className="note-editor-heading-actions">{selectedId && <button className="icon-button note-delete" title="Delete note" onClick={deleteNote}><Trash2 size={15} /></button>}<span className="autosave-label"><span /> {githubConnected ? 'GitHub sync' : 'Not synced'}</span></div></div>
        <label className="note-field note-title-field"><span>NOTE TITLE</span><input value={draft.title} onChange={event => setDraft(value => ({ ...value, title: event.target.value }))} placeholder="e.g. Indian Constitution — Important Articles" /></label>
        <div className="note-fields-row">
          <label className="note-field"><span>NOTEBOOK</span><select value={draft.category} onChange={event => setDraft(value => ({ ...value, category: event.target.value }))}>{['General','Exam revision','Computer Science','Aptitude','General Studies','English','Ideas','Book notes'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="note-field"><span>TAGS</span><input value={draft.tags} onChange={event => setDraft(value => ({ ...value, tags: event.target.value }))} placeholder="revision, important, formulas" /></label>
        </div>
        <label className="note-field note-content-field"><span>YOUR NOTES <small>Markdown supported</small></span><textarea spellCheck="true" value={draft.body} onChange={event => setDraft(value => ({ ...value, body: event.target.value }))} placeholder={'Start writing your notes here...\n\n## Key concepts\n- Add points and reminders\n- Use **bold** for important terms\n\n## Questions to revisit\n'} /></label>
        <div className="note-editor-bottom"><span>{draft.body.length} characters · {draft.body.split(/\s+/).filter(Boolean).length} words</span><div><button className="button button-quiet" onClick={startNew}>Clear</button><button className="button button-primary" onClick={saveNote}><Save size={14} />Save note</button></div></div>
        {message && <div className="notes-message"><CheckCircle2 size={14} />{message}</div>}
      </section>
    </div>
  </div>
}
