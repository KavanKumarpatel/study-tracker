import React, { useEffect, useMemo, useRef, useState } from 'react'
import { loadStudyflowDatabase, syncStudyflowToGitHub, validateRepositoryToken } from './githubSync.js'
import { prepareGoogleDrive, authorizeGoogleDrive, chooseGoogleDriveFolder, createStudyFlowFolder, saveNoteToDrive, importNotesFromDrive, deleteNoteFromDrive } from './googleDriveSync.js'
import NotesWorkspace from './NotesWorkspace.jsx'
import {
  LayoutDashboard, Inbox, CalendarDays, CalendarClock, FolderKanban, Plus, Search,
  Timer, BarChart3, Settings, BookOpen, Flame, Clock3, Target, Play, Pause,
  RotateCcw, Check, Trash2, Sun, Moon, ChevronLeft, ChevronRight, ChevronDown, ChevronUp,
  MoreHorizontal, X, Pencil, Flag, Circle, ListTodo, Zap, ArrowUpRight,
  CircleHelp, Info, SlidersHorizontal, PanelLeftClose, PanelLeftOpen, CheckCircle2,
  FolderPlus, AlarmClock, Brain, CalendarCheck, Sparkles, GripVertical, NotebookPen, Cloud, FileText, RefreshCw
} from 'lucide-react'

const STORE_KEY = 'studyflow-data'
const DEFAULT_THEME_COLORS = {
  dark: {
    primary: '#8b6af0', secondary: '#24a6b6', accent: '#c1a7ff',
    background: '#090b16', surface: '#171a30', surfaceAlt: '#222642',
    text: '#f5f3ff', muted: '#aaa9c5', border: '#3a3d62',
    success: '#5de0bd', warning: '#ffc078'
  },
  light: {
    primary: '#1a73e8', secondary: '#34a853', accent: '#1a73e8',
    background: '#f8f9fa', surface: '#ffffff', surfaceAlt: '#f1f3f4',
    text: '#202124', muted: '#5f6368', border: '#dadce0',
    success: '#188038', warning: '#e37400'
  }
}
const THEME_PRESETS = {
  dark: {
    Violet: { ...DEFAULT_THEME_COLORS.dark },
    Ocean: { primary: '#268bd2', secondary: '#16b6a4', accent: '#65d6e4', background: '#071522', surface: '#102638', surfaceAlt: '#18364b', text: '#eefaff', muted: '#9dbbc9', border: '#285067', success: '#5bd6a5', warning: '#ffc16b' },
    Emerald: { primary: '#12a37d', secondary: '#75b94a', accent: '#80e0bd', background: '#091812', surface: '#12251d', surfaceAlt: '#1b3529', text: '#effbf3', muted: '#a0b9a9', border: '#315140', success: '#62dda0', warning: '#edc36e' },
    Sunset: { primary: '#e16b82', secondary: '#e69b43', accent: '#ffb2a1', background: '#1d101a', surface: '#2a1927', surfaceAlt: '#3b2335', text: '#fff2f1', muted: '#d1aeb5', border: '#60374c', success: '#70d4ad', warning: '#ffc16b' }
  },
  light: {
    Google: { ...DEFAULT_THEME_COLORS.light },
    Ocean: { primary: '#237cc9', secondary: '#12a6a6', accent: '#176a9d', background: '#edf7ff', surface: '#ffffff', surfaceAlt: '#e4f2fb', text: '#16314a', muted: '#55728a', border: '#c9dfef', success: '#087c64', warning: '#a85b12' },
    Emerald: { primary: '#16865f', secondary: '#76a82f', accent: '#16764f', background: '#eff8f0', surface: '#ffffff', surfaceAlt: '#e5f2e7', text: '#183b2b', muted: '#5e7b69', border: '#cce3d1', success: '#087c54', warning: '#a85d12' },
    Sunset: { primary: '#c94f70', secondary: '#dc8833', accent: '#ad3e61', background: '#fff3ef', surface: '#ffffff', surfaceAlt: '#ffe9e3', text: '#482638', muted: '#8a6470', border: '#efd0ce', success: '#087c64', warning: '#a85b12' }
  }
}
const THEME_COLOR_FIELDS = [
  ['primary', 'Primary color', 'Main buttons and progress'],
  ['secondary', 'Secondary color', 'Gradients and supporting highlights'],
  ['accent', 'Accent color', 'Active navigation, links and selections'],
  ['background', 'Page background', 'Main workspace background'],
  ['surface', 'Card / surface', 'Cards, panels and sections'],
  ['surfaceAlt', 'Secondary surface', 'Inputs, nested panels and hover areas'],
  ['text', 'Main text', 'Headings and primary text'],
  ['muted', 'Muted text', 'Descriptions and helper text'],
  ['border', 'Border color', 'Card edges and dividers'],
  ['success', 'Success color', 'Completed and positive states'],
  ['warning', 'Warning color', 'In-progress and warning states']
]
const THEME_PALETTE_VERSION = 'google-light-v1'
const readThemeColors = () => {
  try {
    const saved = JSON.parse(localStorage.getItem('studyflow-theme-colors') || '{}')
    const paletteVersion = localStorage.getItem('studyflow-theme-palette-version')
    const useSavedLight = paletteVersion === THEME_PALETTE_VERSION
    const valid = value => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
    const merge = mode => Object.fromEntries(Object.entries(DEFAULT_THEME_COLORS[mode]).map(([key, fallback]) => [
      key,
      (mode === 'light' && !useSavedLight) ? fallback : (valid(saved?.[mode]?.[key]) ? saved[mode][key] : fallback)
    ]))
    if (!useSavedLight) localStorage.setItem('studyflow-theme-palette-version', THEME_PALETTE_VERSION)
    return { dark: merge('dark'), light: merge('light') }
  } catch {
    return { dark: { ...DEFAULT_THEME_COLORS.dark }, light: { ...DEFAULT_THEME_COLORS.light } }
  }
}
const readThemeMode = () => {
  try {
    const version = localStorage.getItem('studyflow-theme-default-version')
    if (version !== THEME_PALETTE_VERSION) {
      localStorage.setItem('studyflow-theme-default-version', THEME_PALETTE_VERSION)
      localStorage.setItem('studyflow-theme', 'light')
      return 'light'
    }
    return localStorage.getItem('studyflow-theme') || 'light'
  } catch {
    return 'light'
  }
}
const dateKey = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
const todayKey = () => dateKey(new Date())
const addDays = (date, count) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + count); return dateKey(d) }
const prettyDate = (date) => date ? new Date(date + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'No due date'
const DEFAULT_PROJECTS = [
  { id: 'inbox', name: 'Inbox', color: '#8192a8', description: 'Unsorted tasks and quick notes', isDefault: true },
  { id: 'exam-prep', name: 'CCE & Police Preparation', color: '#8b83f6', description: 'Build consistency for your competitive exams' },
  { id: 'computer', name: 'Computer Engineering', color: '#4f9be8', description: 'Technical learning and development' },
  { id: 'personal', name: 'Personal Growth', color: '#e2a45e', description: 'Habits, reading and personal goals' }
]
const SEED = {
  projects: DEFAULT_PROJECTS,
  subjects: ['Computer Science', 'Aptitude', 'General Studies', 'English'],
  goal: 4,
  examDate: '2027-03-15',
  sessions: [],
  tasks: [
    { id: 1, title: 'Revise data structures', subject: 'Computer Science', minutes: 60, status: 'In Progress', date: todayKey(), projectId: 'computer', priority: 'high', details: 'Review arrays, linked lists, stacks and queues.', subtasks: [] },
    { id: 2, title: 'Practice quantitative aptitude', subject: 'Aptitude', minutes: 45, status: 'Pending', date: todayKey(), projectId: 'exam-prep', priority: 'medium', details: '', subtasks: [] },
    { id: 3, title: 'Read Indian Constitution notes', subject: 'General Studies', minutes: 30, status: 'Completed', date: todayKey(), projectId: 'exam-prep', priority: 'low', details: '', subtasks: [] }
  ]
}
function readStore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}')
    const projects = Array.isArray(saved.projects) && saved.projects.length ? saved.projects : DEFAULT_PROJECTS
    const tasks = (Array.isArray(saved.tasks) ? saved.tasks : SEED.tasks).map(t => ({
      ...t,
      projectId: t.projectId || (String(t.subject || '').toLowerCase().includes('computer') ? 'computer' : t.subject ? 'exam-prep' : 'inbox'),
      dueDate: t.dueDate !== undefined ? t.dueDate : (t.date || ''),
      priority: t.priority || 'medium',
      details: t.details || '',
      subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
      status: t.status || 'Pending'
    }))
    return { ...SEED, ...saved, projects, tasks, sessions: Array.isArray(saved.sessions) ? saved.sessions : [],
      notes: Array.isArray(saved.notes) ? saved.notes : [],
      routineLogs: saved.routineLogs && typeof saved.routineLogs === 'object' ? saved.routineLogs : {},
      routineStartDate: saved.routineStartDate || todayKey(),
      abacusLogs: saved.abacusLogs && typeof saved.abacusLogs === 'object' ? saved.abacusLogs : {},
      driveFolder: saved.driveFolder || null }
  } catch {
    return { ...SEED, projects: DEFAULT_PROJECTS, tasks: SEED.tasks, sessions: [] }
  }
}
const fmtTime = (seconds) => String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
const TIMER_STORAGE_KEY = 'studyflow-active-timer-v1'
const readActiveTimer = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(TIMER_STORAGE_KEY) || 'null')
    if (!saved || saved.active !== true) return null
    const mode = ['Focus', 'Short break', 'Long break'].includes(saved.mode) ? saved.mode : 'Focus'
    const savedEnd = Number(saved.endsAt) || null
    const wasRunning = Boolean(saved.running && savedEnd)
    const timeLeft = wasRunning
      ? Math.max(0, Math.ceil((savedEnd - Date.now()) / 1000))
      : Math.max(0, Number(saved.timeLeft) || 0)
    return {
      active: true,
      mode,
      timeLeft,
      running: Boolean(wasRunning && timeLeft > 0),
      endsAt: wasRunning && timeLeft > 0 ? savedEnd : null,
      taskId: saved.taskId ?? null,
      subject: saved.subject || 'Computer Science'
    }
  } catch {
    return null
  }
}
const durationLabel = (mins) => mins >= 60 ? (mins / 60).toFixed(mins % 60 ? 1 : 0) + 'h' : mins + 'm'
const isFocusSession = session => !session.mode || session.mode === 'Focus'
const priorityRank = { urgent: 0, high: 1, medium: 2, low: 3 }
const priorities = ['urgent', 'high', 'medium', 'low']
const statuses = ['Pending', 'In Progress', 'Completed']

function IconButton({ children, title, onClick, className = '' }) {
  return <button type="button" className={'icon-button ' + className} title={title} aria-label={title} onClick={onClick}>{children}</button>
}
function ProgressBar({ value, className = '' }) {
  return <div className={'progress-track ' + className}><i style={{ width: Math.max(0, Math.min(100, value)) + '%' }} /></div>
}
function StatCard({ icon: Icon, label, value, detail, tone }) {
  return <div className="stat-card"><div className={'stat-icon ' + tone}><Icon size={18} /></div><span className="stat-label">{label}</span><strong>{value}</strong><small>{detail}</small></div>
}
function EmptyState({ icon: Icon = ListTodo, title, detail, action, onAction }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={23} /></div><b>{title}</b><p>{detail}</p>{action && <button className="button button-primary" onClick={onAction}><Plus size={16} />{action}</button>}</div>
}
function TaskItem({ task, project, tracked, onStatus, onDelete, onEdit, onFocus, onToggleSubtask, onAddSubtask }) {
  const [expanded, setExpanded] = useState(false)
  const [subtaskText, setSubtaskText] = useState('')
  const doneSubs = (task.subtasks || []).filter(s => s.done).length
  const due = task.dueDate
  const overdue = due && due < todayKey() && task.status !== 'Completed'
  const addSub = () => { if (!subtaskText.trim()) return; onAddSubtask(task.id, subtaskText.trim()); setSubtaskText('') }
  return <article className={'task-card ' + (task.status === 'Completed' ? 'task-complete' : '')}>
    <div className="task-main-row">
      <button className={'task-check ' + (task.status === 'Completed' ? 'checked' : '')} onClick={() => onStatus(task.id, task.status === 'Completed' ? 'Pending' : 'Completed')} title="Mark complete">{task.status === 'Completed' && <Check size={13} />}</button>
      <div className="task-content">
        <button className={'task-title ' + (task.status === 'Completed' ? 'strike' : '')} onClick={() => setExpanded(v => !v)}>{task.title}</button>
        <div className="task-meta">
          {project && <span className="project-chip"><i style={{ background: project.color }} />{project.name}</span>}
          {task.subject && <span>{task.subject}</span>}
          {task.minutes > 0 && <span><Clock3 size={12} />{tracked ? durationLabel(tracked) + ' / ' : ''}{task.minutes}m</span>}
          {due && <span className={overdue ? 'overdue' : ''}><CalendarDays size={12} />{prettyDate(due)}</span>}
          {(task.subtasks || []).length > 0 && <span><ListTodo size={12} />{doneSubs}/{task.subtasks.length}</span>}
        </div>
      </div>
      <span className={'priority-pill priority-' + (task.priority || 'medium')}><i />{task.priority || 'medium'}</span>
      <select aria-label="Task status" className={'status-picker status-' + task.status.toLowerCase().replace(' ', '-')} value={task.status} onChange={e => onStatus(task.id, e.target.value)}>
        {statuses.map(s => <option key={s}>{s}</option>)}
      </select>
      <div className="task-actions">
        <IconButton title="Start focus session" onClick={() => onFocus(task)}><Play size={15} /></IconButton>
        <IconButton title="Edit task" onClick={() => onEdit(task)}><Pencil size={14} /></IconButton>
        <IconButton title="Delete task" onClick={() => onDelete(task.id)}><Trash2 size={14} /></IconButton>
      </div>
      <IconButton title={expanded ? 'Collapse details' : 'Expand details'} onClick={() => setExpanded(v => !v)} className="expand-button">{expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</IconButton>
    </div>
    {expanded && <div className="task-expanded">
      {task.details && <p className="task-notes">{task.details}</p>}
      <div className="subtask-heading"><b>Checklist</b><span>{doneSubs} of {(task.subtasks || []).length} done</span></div>
      {(task.subtasks || []).map(s => <label className="subtask-row" key={s.id}><input type="checkbox" checked={!!s.done} onChange={() => onToggleSubtask(task.id, s.id)} /><span className={s.done ? 'strike' : ''}>{s.title}</span></label>)}
      <div className="subtask-add"><input value={subtaskText} onChange={e => setSubtaskText(e.target.value)} onKeyDown={e => e.key === 'Enter' && addSub()} placeholder="Add a subtask and press Enter" /><button className="button button-quiet" onClick={addSub}><Plus size={14} /> Add</button></div>
    </div>}
  </article>
}
function ProjectCard({ project, tasks, sessions, onOpen, onEdit }) {
  const complete = tasks.filter(t => t.status === 'Completed').length
  const progress = tasks.length ? Math.round(complete / tasks.length * 100) : 0
  const mins = sessions.filter(s => s.projectId === project.id && isFocusSession(s)).reduce((n, s) => n + s.minutes, 0)
  return <article className="project-card">
    <div className="project-card-top"><div className="project-symbol" style={{ background: project.color + '20', color: project.color }}><FolderKanban size={20} /></div><button className="project-more" onClick={() => onEdit(project)} title="Edit project"><MoreHorizontal size={19} /></button></div>
    <button className="project-name" onClick={() => onOpen(project)}>{project.name}<ArrowUpRight size={15} /></button>
    <p>{project.description || 'A space for your tasks and milestones.'}</p>
    <div className="project-progress-label"><span>{complete}/{tasks.length} tasks complete</span><b>{progress}%</b></div><ProgressBar value={progress} />
    <div className="project-card-footer"><span><ListTodo size={13} />{tasks.filter(t => t.status !== 'Completed').length} active</span><span><Clock3 size={13} />{durationLabel(mins)}</span></div>
  </article>
}

const CCE_ROUTINE = {
  1: [
    { id: 'early-core', time: '3:00–5:00 AM', start: 180, end: 300, title: 'Polity', detail: 'Core subject', minutes: 120 },
    { id: 'morning-2', time: '5:30–7:00 AM', start: 330, end: 420, title: 'Yojana', detail: 'Government schemes and analysis', minutes: 90 },
    { id: 'morning-3', time: '7:15–9:00 AM', start: 435, end: 540, title: 'Gujarat History', detail: 'State history and revision notes', minutes: 105 },
    { id: 'work-lecture', time: 'During 9:00 AM–9:00 PM', start: 540, end: 1260, title: '20–30 minute lecture', detail: 'Fit one lecture into a work break', minutes: 25 },
    { id: 'evening-revision', time: '9:00–10:00 PM', start: 1260, end: 1320, title: 'Revision', detail: 'Revise the day’s topics', minutes: 60 },
    { id: 'bank-practice', time: '10:00–11:00 PM', start: 1320, end: 1380, title: 'Bank: Maths & Reasoning', detail: 'Daily bank-exam practice', minutes: 60 }
  ],
  2: [
    { id: 'early-core', time: '3:00–5:00 AM', start: 180, end: 300, title: 'Economy', detail: 'Core subject', minutes: 120 },
    { id: 'morning-2', time: '5:30–7:00 AM', start: 330, end: 420, title: 'Current Affairs', detail: 'Daily current affairs', minutes: 90 },
    { id: 'morning-3', time: '7:15–9:00 AM', start: 435, end: 540, title: 'Ethics', detail: 'Concepts and case studies', minutes: 105 },
    { id: 'work-lecture', time: 'During 9:00 AM–9:00 PM', start: 540, end: 1260, title: '20–30 minute lecture', detail: 'Fit one lecture into a work break', minutes: 25 },
    { id: 'evening-revision', time: '9:00–10:00 PM', start: 1260, end: 1320, title: 'Revision', detail: 'Revise the day’s topics', minutes: 60 },
    { id: 'bank-practice', time: '10:00–11:00 PM', start: 1320, end: 1380, title: 'Bank: Maths & Reasoning', detail: 'Daily bank-exam practice', minutes: 60 }
  ],
  3: [
    { id: 'early-core', time: '3:00–5:00 AM', start: 180, end: 300, title: 'Public Administration', detail: 'Core subject', minutes: 120 },
    { id: 'morning-2', time: '5:30–7:00 AM', start: 330, end: 420, title: 'Yojana', detail: 'Government schemes and analysis', minutes: 90 },
    { id: 'morning-3', time: '7:15–9:00 AM', start: 435, end: 540, title: 'Gujarat Geography', detail: 'State geography', minutes: 105 },
    { id: 'work-lecture', time: 'During 9:00 AM–9:00 PM', start: 540, end: 1260, title: '20–30 minute lecture', detail: 'Fit one lecture into a work break', minutes: 25 },
    { id: 'evening-revision', time: '9:00–10:00 PM', start: 1260, end: 1320, title: 'Revision', detail: 'Revise the day’s topics', minutes: 60 },
    { id: 'bank-practice', time: '10:00–11:00 PM', start: 1320, end: 1380, title: 'Bank: Maths & Reasoning', detail: 'Daily bank-exam practice', minutes: 60 }
  ],
  4: [
    { id: 'early-core', time: '3:00–5:00 AM', start: 180, end: 300, title: 'Polity', detail: 'Core subject', minutes: 120 },
    { id: 'morning-2', time: '5:30–7:00 AM', start: 330, end: 420, title: 'Science, Environment & IT', detail: 'Science and technology block', minutes: 90 },
    { id: 'morning-3', time: '7:15–9:00 AM', start: 435, end: 540, title: 'English', detail: 'Language practice', minutes: 105 },
    { id: 'work-lecture', time: 'During 9:00 AM–9:00 PM', start: 540, end: 1260, title: '20–30 minute lecture', detail: 'Fit one lecture into a work break', minutes: 25 },
    { id: 'evening-revision', time: '9:00–10:00 PM', start: 1260, end: 1320, title: 'Revision', detail: 'Revise the day’s topics', minutes: 60 },
    { id: 'bank-practice', time: '10:00–11:00 PM', start: 1320, end: 1380, title: 'Bank: Maths & Reasoning', detail: 'Daily bank-exam practice', minutes: 60 }
  ],
  5: [
    { id: 'early-core', time: '3:00–5:00 AM', start: 180, end: 300, title: 'Economy', detail: 'Core subject', minutes: 120 },
    { id: 'morning-2', time: '5:30–7:00 AM', start: 330, end: 420, title: 'Yojana', detail: 'Government schemes and analysis', minutes: 90 },
    { id: 'morning-3', time: '7:15–9:00 AM', start: 435, end: 540, title: 'Culture', detail: 'Art and culture', minutes: 105 },
    { id: 'work-lecture', time: 'During 9:00 AM–9:00 PM', start: 540, end: 1260, title: '20–30 minute lecture', detail: 'Fit one lecture into a work break', minutes: 25 },
    { id: 'evening-revision', time: '9:00–10:00 PM', start: 1260, end: 1320, title: 'Revision', detail: 'Revise the day’s topics', minutes: 60 },
    { id: 'bank-practice', time: '10:00–11:00 PM', start: 1320, end: 1380, title: 'Bank: Maths & Reasoning', detail: 'Daily bank-exam practice', minutes: 60 }
  ],
  6: [
    { id: 'early-core', time: '3:00–5:00 AM', start: 180, end: 300, title: 'Public Administration', detail: 'Core subject', minutes: 120 },
    { id: 'morning-2', time: '5:30–7:00 AM', start: 330, end: 420, title: 'Science, Environment & IT', detail: 'Science and technology block', minutes: 90 },
    { id: 'morning-3', time: '7:15–9:00 AM', start: 435, end: 540, title: 'Gujarati Grammar', detail: 'Grammar rules and writing', minutes: 105 },
    { id: 'pyq-weak', time: '9:00 AM–1:00 PM', start: 540, end: 780, title: 'PYQs & weak topics', detail: 'Previous-year questions and weak areas', minutes: 240 },
    { id: 'afternoon-focus', time: '2:00–8:00 PM', start: 840, end: 1200, title: 'Current Affairs, Yojana & Bank', detail: 'Combined practice block', minutes: 360 },
    { id: 'weekly-revision', time: '9:00–11:00 PM', start: 1260, end: 1380, title: 'Weekly revision', detail: 'Consolidate the week’s learning', minutes: 120 }
  ],
  0: [
    { id: 'weekly-revision', time: '3:00–9:00 AM', start: 180, end: 540, title: 'Weekly revision', detail: 'Revise the full week', minutes: 360 },
    { id: 'full-mock', time: '9:00–11:00 AM', start: 540, end: 660, title: '200-mark full mock', detail: 'Attempt the full CCE mock', minutes: 120 },
    { id: 'mock-analysis', time: '11:00 AM–1:00 PM', start: 660, end: 780, title: 'Mock analysis', detail: 'Analyse score, accuracy and mistakes', minutes: 120 },
    { id: 'error-bank-mock', time: '2:00–8:00 PM', start: 840, end: 1200, title: 'Mistakes & Bank mock', detail: 'Fix errors and attempt bank mock', minutes: 360 },
    { id: 'weekly-planning', time: '9:00–11:00 PM', start: 1260, end: 1380, title: 'Planning & light revision', detail: 'Plan next week and revise lightly', minutes: 120 }
  ]
}
function getRoutineBlocks(date) {
  const day = new Date(date + 'T12:00:00').getDay()
  return CCE_ROUTINE[day] || []
}
function getRoutineEntryStatus(entry) {
  return entry && typeof entry === 'object' ? entry.status : entry
}
function getRoutinePercent(entry) {
  if (entry && typeof entry === 'object' && entry.status === 'partial') {
    const percent = Number(entry.percent)
    return Number.isFinite(percent) ? Math.max(1, Math.min(99, Math.round(percent))) : 50
  }
  return 50
}
function getRoutineBlockStatus(block, date, savedEntry, routineStartDate, today) {
  const savedStatus = getRoutineEntryStatus(savedEntry)
  if (savedStatus) return savedStatus
  if (date < routineStartDate) return 'not-started'
  if (date > today) return 'upcoming'
  if (date < today) return 'missed'
  const now = new Date()
  const minute = now.getHours() * 60 + now.getMinutes()
  if (minute >= block.end) return 'missed'
  if (minute >= block.start) return 'in-progress'
  return 'upcoming'
}
function getRoutineSummary(date, blocks, logs, routineStartDate, today) {
  const states = blocks.map(block => getRoutineBlockStatus(block, date, logs?.[block.id], routineStartDate, today))
  const done = states.filter(status => status === 'done').length
  const partial = states.filter(status => status === 'partial').length
  const missed = states.filter(status => status === 'missed').length
  const notStarted = states.filter(status => status === 'not-started').length
  const scored = done + partial + missed
  const earnedPoints = blocks.reduce((total, block) => {
    const status = getRoutineBlockStatus(block, date, logs?.[block.id], routineStartDate, today)
    if (status === 'done') return total + 100
    if (status === 'partial') return total + getRoutinePercent(logs?.[block.id])
    return total
  }, 0)
  return {
    done, partial, missed, notStarted, scored,
    pending: states.length - scored - notStarted,
    earnedPoints,
    score: scored ? Math.round(earnedPoints / scored) : null
  }
}
function getRoutineWeek(date) {
  const start = new Date(date + 'T12:00:00')
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start)
    day.setDate(start.getDate() + index)
    return dateKey(day)
  })
}
function getRoutineMonthCells(month) {
  const first = new Date(month + '-01T12:00:00')
  const offset = (first.getDay() + 6) % 7
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, index) => {
    const day = new Date(first)
    day.setDate(index + 1)
    return dateKey(day)
  })]
}
function shiftMonth(month, delta) {
  const current = new Date(month + '-01T12:00:00')
  current.setMonth(current.getMonth() + delta)
  return current.getFullYear() + '-' + String(current.getMonth() + 1).padStart(2, '0')
}


function getAbacusStreak(logs, today) {
  let cursor = Number(logs?.[today]?.count) >= 200 ? today : addDays(today, -1)
  let streak = 0
  while (streak < 365 && Number(logs?.[cursor]?.count) >= 200) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}


const MINDSET_QUOTES = [
  "Your mind gets stronger every time you finish what you said you would start.",
  "Do the next operation with complete attention. Momentum is built one decision at a time.",
  "You do not need to feel ready. You need to begin with discipline.",
  "Accuracy is the foundation. Speed is what patient practice earns.",
  "The quiet work you repeat becomes the confidence people notice.",
  "A difficult question is not a wall. It is a chance to train your thinking.",
  "Protect your focus. What you practise today shapes what feels possible tomorrow.",
  "Do not measure yourself by one difficult day. Measure how steadily you return.",
  "Strong preparation is built when nobody is checking whether you showed up.",
  "Make your attention stronger than your excuses.",
  "One hundred focused minutes beat a day of distracted intentions.",
  "Do not chase the feeling of progress. Complete the work that creates it.",
  "A sharp mind is trained through patient repetition, not hurried guesses.",
  "Every mistake you review becomes information your future self can use.",
  "Your standard is the promise you keep when the day gets inconvenient.",
  "Be calm under pressure because you have practised being focused in private.",
  "The next level begins when you stop negotiating with the basics.",
  "Small, accurate efforts compound into skills that once looked impossible.",
  "Do not rush the result. Build the ability that can reproduce it.",
  "Your attention is an asset. Spend it deliberately.",
  "When motivation fades, let your routine carry the next ten minutes.",
  "A missed target is feedback. Adjust the plan and return stronger.",
  "Train your mind to stay with one problem until it becomes clear.",
  "The strongest preparation is consistent, measured and honest.",
  "Finish today's set. Tomorrow's confidence will have evidence behind it.",
  "A focused mind can turn a short practice session into meaningful progress.",
  "You become reliable to yourself by keeping small promises repeatedly.",
  "Do not compare your chapter one with someone else's chapter twenty.",
  "The goal is not to look disciplined. The goal is to practise with discipline.",
  "Work quietly, track honestly, and let improvement speak."
]
function getDailyQuote(date) {
  const dayNumber = Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000)
  const quoteIndex = ((dayNumber % MINDSET_QUOTES.length) + MINDSET_QUOTES.length) % MINDSET_QUOTES.length
  return MINDSET_QUOTES[quoteIndex]
}
const MIND_REWARD_POOL = [
  { id: 'steel-focus', title: 'Steel Focus', rarity: 'Standard', emblem: '⚡', xp: 20, message: 'You kept your attention on the task and completed the daily target.' },
  { id: 'visualiser-mark', title: 'Visualiser Mark', rarity: 'Rare', emblem: '◈', xp: 35, message: 'Your mental picture is becoming a habit you can rely on.' },
  { id: 'mind-forge', title: 'Mind Forge', rarity: 'Rare', emblem: '✦', xp: 45, message: 'Patient repetitions are shaping a stronger mental routine.' },
  { id: 'discipline-crest', title: 'Discipline Crest', rarity: 'Epic', emblem: '⬟', xp: 60, message: 'You followed through on the promise you made to yourself.' },
  { id: 'clarity-core', title: 'Clarity Core', rarity: 'Epic', emblem: '✧', xp: 80, message: 'Accuracy and attention earned this mark of progress.' },
  { id: 'consistency-crown', title: 'Consistency Crown', rarity: 'Legendary', emblem: '♛', xp: 100, message: 'A full daily target is another proof of your consistency.' }
]
function getMindReward(date) {
  const seed = String(date || '').split('').reduce((value, char) => (value * 31 + char.charCodeAt(0)) % 2147483647, 7)
  const reward = MIND_REWARD_POOL[seed % MIND_REWARD_POOL.length]
  return { ...reward, date }
}
const MIND_LEVELS = [
  { level: 1, name: 'Starter Mind', minXp: 0 },
  { level: 2, name: 'Focus Builder', minXp: 300 },
  { level: 3, name: 'Visual Thinker', minXp: 800 },
  { level: 4, name: 'Mental Athlete', minXp: 1600 },
  { level: 5, name: 'Mind Architect', minXp: 3000 },
  { level: 6, name: 'Elite Visualiser', minXp: 5000 },
  { level: 7, name: 'Master of Consistency', minXp: 8000 }
]
function getMindLevel(xp) {
  const currentIndex = MIND_LEVELS.reduce((found, item, index) => xp >= item.minXp ? index : found, 0)
  const current = MIND_LEVELS[currentIndex]
  const next = MIND_LEVELS[currentIndex + 1] || null
  const progress = next ? Math.round((xp - current.minXp) / (next.minXp - current.minXp) * 100) : 100
  return { ...current, next, progress: Math.max(0, Math.min(100, progress)), remaining: next ? Math.max(0, next.minXp - xp) : 0 }
}
function getBestAbacusStreak(logs) {
  const dates = Object.keys(logs || {}).filter(date => Number(logs[date]?.count) >= 200).sort()
  let best = 0, chain = 0, previous = ''
  dates.forEach(date => {
    chain = previous && addDays(previous, 1) === date ? chain + 1 : 1
    best = Math.max(best, chain)
    previous = date
  })
  return best
}
function getMindAchievements({ operations, completedDays, practiceDays, bestStreak }) {
  return [
    { id: 'first-operation', title: 'First Spark', detail: 'Record your first mental operation.', emblem: '✦', progress: Math.min(1, operations), target: 1, earned: operations >= 1 },
    { id: 'first-200', title: 'Target Breaker', detail: 'Complete your first 200-operation day.', emblem: '⚡', progress: Math.min(1, completedDays), target: 1, earned: completedDays >= 1 },
    { id: 'streak-3', title: 'Three-Day Chain', detail: 'Complete 200 operations on 3 consecutive days.', emblem: '🔥', progress: Math.min(3, bestStreak), target: 3, earned: bestStreak >= 3 },
    { id: 'streak-7', title: 'Seven-Day Resolve', detail: 'Complete a full week of daily targets.', emblem: '🏅', progress: Math.min(7, bestStreak), target: 7, earned: bestStreak >= 7 },
    { id: 'ops-1000', title: 'Thousand Reps', detail: 'Record 1,000 mental operations.', emblem: '◈', progress: Math.min(1000, operations), target: 1000, earned: operations >= 1000 },
    { id: 'ops-5000', title: 'Mind in Motion', detail: 'Record 5,000 mental operations.', emblem: '🧠', progress: Math.min(5000, operations), target: 5000, earned: operations >= 5000 },
    { id: 'practice-10', title: 'Showing Up', detail: 'Practise on 10 different days.', emblem: '🌱', progress: Math.min(10, practiceDays), target: 10, earned: practiceDays >= 10 },
    { id: 'practice-30', title: 'Built by Repetition', detail: 'Practise on 30 different days.', emblem: '👑', progress: Math.min(30, practiceDays), target: 30, earned: practiceDays >= 30 }
  ]
}

function ScratchRewardCard({ reward, revealed, onReveal }) {
  const canvasRef = useRef(null)
  const scratchingRef = useRef(false)
  const [scratchPercent, setScratchPercent] = useState(0)

  useEffect(() => {
    if (revealed || !canvasRef.current) return
    const canvas = canvasRef.current
    const drawCover = () => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(rect.width * ratio)
      canvas.height = Math.round(rect.height * ratio)
      const context = canvas.getContext('2d')
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      const gradient = context.createLinearGradient(0, 0, rect.width, rect.height)
      gradient.addColorStop(0, '#c6ccd5')
      gradient.addColorStop(.5, '#eef1f5')
      gradient.addColorStop(1, '#aab3bf')
      context.fillStyle = gradient
      context.fillRect(0, 0, rect.width, rect.height)
      context.fillStyle = '#8c97a5'
      for (let x = 10; x < rect.width; x += 18) {
        for (let y = 10; y < rect.height; y += 18) {
          context.beginPath()
          context.arc(x, y, 1.1, 0, Math.PI * 2)
          context.fill()
        }
      }
      context.textAlign = 'center'
      context.fillStyle = '#344054'
      context.font = '800 12px Arial'
      context.fillText('SCRATCH TO REVEAL', rect.width / 2, rect.height / 2 - 3)
      context.fillStyle = '#596579'
      context.font = '10px Arial'
      context.fillText('Rub the card with your finger or mouse', rect.width / 2, rect.height / 2 + 18)
    }
    drawCover()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(drawCover) : null
    observer?.observe(canvas)
    return () => observer?.disconnect()
  }, [revealed, reward?.id])

  const scratchAt = event => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    const x = (event.clientX - rect.left)
    const y = (event.clientY - rect.top)
    const context = canvas.getContext('2d')
    context.globalCompositeOperation = 'destination-out'
    context.beginPath()
    context.arc(x, y, 19, 0, Math.PI * 2)
    context.fill()
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    let cleared = 0, samples = 0
    for (let index = 3; index < pixels.length; index += 128) {
      samples += 1
      if (pixels[index] < 30) cleared += 1
    }
    const percentage = samples ? Math.round(cleared / samples * 100) : 0
    setScratchPercent(percentage)
    if (percentage >= 38) {
      scratchingRef.current = false
      onReveal()
    }
  }

  const onPointerDown = event => {
    event.preventDefault()
    scratchingRef.current = true
    event.currentTarget.setPointerCapture?.(event.pointerId)
    scratchAt(event)
  }
  const onPointerMove = event => {
    if (scratchingRef.current) {
      event.preventDefault()
      scratchAt(event)
    }
  }
  const onPointerUp = () => { scratchingRef.current = false }

  if (revealed) {
    return <div className={'scratch-reward-revealed rarity-' + reward.rarity.toLowerCase()}>
      <div className="scratch-reward-emblem">{reward.emblem}</div>
      <div className="scratch-reward-copy"><span>{reward.rarity.toUpperCase()} REWARD UNLOCKED</span><h3>{reward.title}</h3><p>{reward.message}</p><strong>+{reward.xp} BONUS XP</strong></div>
      <span className="scratch-reward-date">{reward.date}</span>
    </div>
  }

  return <div className="scratch-reward-card">
    <div className="scratch-reward-under">
      <div className="scratch-reward-emblem">{reward.emblem}</div>
      <div><span>YOUR REWARD IS READY</span><h3>{reward.title}</h3><strong>+{reward.xp} XP</strong></div>
    </div>
    <canvas
      ref={canvasRef}
      className="scratch-reward-canvas"
      role="button"
      tabIndex={0}
      aria-label="Scratch to reveal your earned reward"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onReveal() } }}
    />
    <div className="scratch-card-footer"><span>{scratchPercent}% revealed</span><button type="button" onClick={onReveal}>Reveal reward</button></div>
  </div>
}


export default function App() {
  const [data, setData] = useState(readStore)
  const [page, setPage] = useState('Overview')
  const [today, setToday] = useState(todayKey())
  useEffect(() => {
    const refreshDate = () => setToday(todayKey())
    const interval = window.setInterval(refreshDate, 60000)
    window.addEventListener('focus', refreshDate)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshDate)
    }
  }, [])
  const [routineDate, setRoutineDate] = useState(todayKey())
  const [routineCalendarMonth, setRoutineCalendarMonth] = useState(todayKey().slice(0, 7))
  const [abacusDate, setAbacusDate] = useState(todayKey())
  const [abacusCalendarMonth, setAbacusCalendarMonth] = useState(todayKey().slice(0, 7))
  const [abacusCountDraft, setAbacusCountDraft] = useState(0)
  useEffect(() => {
    const savedCount = Number(data.abacusLogs?.[abacusDate]?.count) || 0
    setAbacusCountDraft(Math.max(0, Math.min(200, savedCount)))
  }, [abacusDate, data.abacusLogs])
  const [routinePartialBlockId, setRoutinePartialBlockId] = useState(null)
  const [routinePartialValue, setRoutinePartialValue] = useState(50)
  const [activeProjectId, setActiveProjectId] = useState(null)
  const [theme, setTheme] = useState(readThemeMode)
  useEffect(() => {
    try { localStorage.setItem('studyflow-theme', theme) } catch {}
  }, [theme])
  const [themeColors, setThemeColors] = useState(readThemeColors)
  const [themeDrafts, setThemeDrafts] = useState(readThemeColors)
  const [themeApplyMessage, setThemeApplyMessage] = useState('')
  useEffect(() => { setThemeApplyMessage('') }, [theme])
  useEffect(() => {
    try { localStorage.setItem('studyflow-theme-colors', JSON.stringify(themeColors)) } catch {}
  }, [themeColors])
  const activeThemeColors = themeColors[theme] || DEFAULT_THEME_COLORS[theme]
  const draftThemeColors = themeDrafts[theme] || activeThemeColors
  const themeIsDirty = THEME_COLOR_FIELDS.some(([key]) => draftThemeColors[key] !== activeThemeColors[key])
  const themeStyle = {
    '--custom-primary': activeThemeColors.primary,
    '--custom-secondary': activeThemeColors.secondary,
    '--custom-accent': activeThemeColors.accent,
    '--custom-background': activeThemeColors.background,
    '--custom-surface': activeThemeColors.surface,
    '--custom-surface-alt': activeThemeColors.surfaceAlt,
    '--custom-text': activeThemeColors.text,
    '--custom-muted': activeThemeColors.muted,
    '--custom-border': activeThemeColors.border,
    '--custom-success': activeThemeColors.success,
    '--custom-warning': activeThemeColors.warning
  }
  const changeThemeColor = (key, value) => {
    setThemeDrafts(current => ({ ...current, [theme]: { ...current[theme], [key]: value } }))
    setThemeApplyMessage('')
  }
  const applyThemePreset = name => {
    setThemeDrafts(current => ({ ...current, [theme]: { ...THEME_PRESETS[theme][name] } }))
    setThemeApplyMessage('')
  }
  const resetThemeColors = () => {
    setThemeDrafts(current => ({ ...current, [theme]: { ...DEFAULT_THEME_COLORS[theme] } }))
    setThemeApplyMessage('')
  }
  const discardThemeDraft = () => {
    setThemeDrafts(current => ({ ...current, [theme]: { ...activeThemeColors } }))
    setThemeApplyMessage('')
  }
  const applyThemeChanges = () => {
    setThemeColors(current => ({ ...current, [theme]: { ...draftThemeColors } }))
    setThemeApplyMessage(`${theme === 'dark' ? 'Dark' : 'Light'} theme applied and saved on this browser.`)
  }
  const [search, setSearch] = useState('')
  const [taskFilter, setTaskFilter] = useState('All')
  const [taskSort, setTaskSort] = useState('due')
  const [boardView, setBoardView] = useState(false)
  const [modal, setModal] = useState(null)
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [editingProjectId, setEditingProjectId] = useState(null)
  const [taskForm, setTaskForm] = useState({ title: '', details: '', projectId: 'inbox', subject: 'General Studies', dueDate: '', priority: 'medium', minutes: '30', subtasks: '' })
  const [projectForm, setProjectForm] = useState({ name: '', description: '', color: '#8b83f6' })
  const [notice, setNotice] = useState('')
  const [timerRestore] = useState(readActiveTimer)
  const [selectedTaskId, setSelectedTaskId] = useState(() => timerRestore?.taskId ?? null)
  const [timerMode, setTimerMode] = useState(() => timerRestore?.mode || 'Focus')
  const [timeLeft, setTimeLeft] = useState(() => timerRestore?.timeLeft ?? 25 * 60)
  const [running, setRunning] = useState(() => Boolean(timerRestore?.running))
  const [timerEndAt, setTimerEndAt] = useState(() => timerRestore?.endsAt || null)
  const [timerSessionActive, setTimerSessionActive] = useState(() => Boolean(timerRestore?.active))
  const [timerSubject, setSubjectForTimer] = useState(() => timerRestore?.subject || 'Computer Science')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(max-width: 800px)').matches))
  const [githubToken, setGithubToken] = useState(() => { try { return sessionStorage.getItem('studyflow-github-token') || '' } catch { return '' } })
  const [githubTokenDraft, setGithubTokenDraft] = useState('')
  const [githubReady, setGithubReady] = useState(false)
  const [syncStatus, setSyncStatus] = useState(() => { try { return sessionStorage.getItem('studyflow-github-token') ? 'loading' : 'disconnected' } catch { return 'disconnected' } })
  const [syncMessage, setSyncMessage] = useState('')
  const [lastSyncedAt, setLastSyncedAt] = useState('')
  const [driveConfig, setDriveConfig] = useState(() => { try { return JSON.parse(localStorage.getItem('studyflow-drive-config') || '{}') } catch { return {} } })
  const [driveFolder, setDriveFolder] = useState(() => { try { return JSON.parse(localStorage.getItem('studyflow-drive-folder') || 'null') } catch { return null } })
  const [driveToken, setDriveToken] = useState('')
  const [driveStatus, setDriveStatus] = useState('disconnected')
  const [driveBusy, setDriveBusy] = useState(false)
  const [driveMessage, setDriveMessage] = useState('')
  const syncTimerRef = useRef(null)
  const syncBusyRef = useRef(false)
  const latestDataRef = useRef(data)

  useEffect(() => { latestDataRef.current = data }, [data])
  useEffect(() => { localStorage.setItem('studyflow-drive-config', JSON.stringify(driveConfig)) }, [driveConfig])
  useEffect(() => { localStorage.setItem('studyflow-drive-folder', JSON.stringify(driveFolder)) }, [driveFolder])
  const storeDriveFolder = folder => {
    setDriveFolder(folder)
    setData(current => ({ ...current, driveFolder: folder }))
  }

  useEffect(() => {
    if (driveConfig.clientId) prepareGoogleDrive().catch(error => setDriveMessage(error.message))
  }, [driveConfig.clientId])

  const connectDrive = async () => {
    if (!driveConfig.clientId?.trim()) {
      setDriveMessage('Add your Google OAuth Client ID first.')
      setDriveStatus('error')
      return
    }
    setDriveBusy(true)
    setDriveStatus('connecting')
    setDriveMessage('Opening Google account authorization...')
    try {
      const token = await authorizeGoogleDrive(driveConfig.clientId)
      setDriveToken(token)
      let folder = driveFolder
      if (!folder?.id) {
        folder = await createStudyFlowFolder(token)
        storeDriveFolder(folder)
        setDriveMessage('Google Drive connected. Created a StudyFlow Notes folder in My Drive.')
      } else {
        setDriveMessage('Google Drive connected. Notes will sync to ' + folder.name + '.')
      }
      setDriveStatus('connected')
    } catch (error) {
      setDriveStatus('error')
      setDriveMessage(error.message)
    } finally {
      setDriveBusy(false)
    }
  }

  const disconnectDrive = () => {
    setDriveToken('')
    setDriveStatus('disconnected')
    setDriveMessage('Google Drive disconnected from this browser session.')
  }

  const useDriveRoot = () => {
    storeDriveFolder({ id: 'root', name: 'My Drive (root)', url: 'https://drive.google.com/drive/my-drive' })
    setDriveMessage('New and updated notes will be saved directly in My Drive.')
    setDriveStatus('connected')
  }

  const chooseDriveFolder = async () => {
    if (!driveToken) {
      setDriveMessage('Connect Google Drive first, then choose a folder.')
      setDriveStatus('error')
      return
    }
    setDriveBusy(true)
    try {
      const folder = await chooseGoogleDriveFolder(driveToken, driveConfig.apiKey, driveConfig.projectNumber)
      if (folder) {
        storeDriveFolder(folder)
        setDriveMessage('Selected ' + folder.name + '. New and updated notes will use this folder.')
        setDriveStatus('connected')
      } else setDriveMessage('Folder selection cancelled.')
    } catch (error) {
      setDriveMessage(error.message)
      setDriveStatus('error')
    } finally {
      setDriveBusy(false)
    }
  }

  const saveNoteToGoogleDrive = async note => {
    if (!driveToken) throw new Error('Google Drive is not connected. Connect it in Settings first.')
    if (!driveFolder?.id) throw new Error('Choose a Google Drive folder first.')
    setDriveBusy(true)
    setDriveStatus('syncing')
    try {
      const meta = await saveNoteToDrive(note, driveToken, driveFolder)
      setDriveStatus('connected')
      setDriveMessage('Saved "' + note.title + '" to Google Drive.')
      return meta
    } catch (error) {
      setDriveStatus('error')
      setDriveMessage(error.message)
      throw error
    } finally {
      setDriveBusy(false)
    }
  }

  const syncAllNotesToGoogleDrive = async notes => {
    if (!driveToken || !driveFolder?.id) {
      setDriveMessage('Connect Google Drive and choose a folder first.')
      setDriveStatus('error')
      return
    }
    setDriveBusy(true)
    setDriveStatus('syncing')
    let saved = 0
    const metadataById = new Map()
    try {
      for (const note of notes) {
        if (!note.title?.trim()) continue
        const meta = await saveNoteToDrive(note, driveToken, driveFolder)
        metadataById.set(String(note.id), meta)
        saved += 1
      }
      setData(current => ({
        ...current,
        notes: current.notes.map(note => metadataById.has(String(note.id)) ? { ...note, ...metadataById.get(String(note.id)) } : note)
      }))
      setDriveStatus('connected')
      setDriveMessage('Synced ' + saved + ' note(s) to ' + driveFolder.name + '.')
    } catch (error) {
      setDriveStatus('error')
      setDriveMessage('Synced ' + saved + ' note(s); stopped because: ' + error.message)
    } finally {
      setDriveBusy(false)
    }
  }

  const importGoogleDriveNotes = async () => {
    if (!driveToken || !driveFolder?.id) {
      setDriveMessage('Connect Google Drive and choose a folder first.')
      setDriveStatus('error')
      return
    }
    setDriveBusy(true)
    setDriveStatus('syncing')
    try {
      const imported = await importNotesFromDrive(driveToken, driveFolder)
      setData(current => {
        const byId = new Map((current.notes || []).map(note => [String(note.id), note]))
        imported.forEach(note => byId.set(String(note.id), { ...byId.get(String(note.id)), ...note }))
        return { ...current, notes: Array.from(byId.values()) }
      })
      setDriveStatus('connected')
      setDriveMessage('Imported ' + imported.length + ' note(s) from ' + driveFolder.name + '.')
    } catch (error) {
      setDriveStatus('error')
      setDriveMessage(error.message)
    } finally {
      setDriveBusy(false)
    }
  }

  const removeNoteFromGoogleDrive = async note => {
    if (!note?.driveId || !driveToken) return
    await deleteNoteFromDrive(note, driveToken)
  }


  const normalizeRemoteData = remote => ({
    ...SEED,
    ...remote,
    projects: Array.isArray(remote.projects) && remote.projects.length ? remote.projects : DEFAULT_PROJECTS,
    tasks: Array.isArray(remote.tasks) ? remote.tasks.map(task => ({
      ...task,
      dueDate: task.dueDate !== undefined ? task.dueDate : (task.date || ''),
      priority: task.priority || 'medium',
      details: task.details || '',
      subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
      status: task.status || 'Pending'
    })) : [],
    sessions: Array.isArray(remote.sessions) ? remote.sessions : [],
    notes: Array.isArray(remote.notes) ? remote.notes : [],
    subjects: Array.isArray(remote.subjects) ? remote.subjects : SEED.subjects,
    routineLogs: remote.routineLogs && typeof remote.routineLogs === 'object' ? remote.routineLogs : {},
    routineStartDate: remote.routineStartDate || todayKey(),
    abacusLogs: remote.abacusLogs && typeof remote.abacusLogs === 'object' ? remote.abacusLogs : {},
    driveFolder: remote.driveFolder || null
  })

  const mergeLegacyData = remote => {
    const local = latestDataRef.current
    const mergedRecords = (remoteRows, localRows) => {
      const map = new Map()
      ;[...(remoteRows || []), ...(localRows || [])].forEach(item => map.set(String(item.id), item))
      return Array.from(map.values())
    }
    const remoteData = normalizeRemoteData(remote)
    return {
      ...remoteData,
      projects: mergedRecords(remoteData.projects, local.projects),
      tasks: mergedRecords(remoteData.tasks, local.tasks),
      sessions: mergedRecords(remoteData.sessions, local.sessions),
      notes: mergedRecords(remoteData.notes, local.notes),
      routineLogs: { ...(remoteData.routineLogs || {}), ...(local.routineLogs || {}) },
      abacusLogs: { ...(remoteData.abacusLogs || {}), ...(local.abacusLogs || {}) },
      routineStartDate: [remoteData.routineStartDate, local.routineStartDate].filter(Boolean).sort()[0] || todayKey()
    }
  }

  const connectGitHub = async () => {
    const token = githubTokenDraft.trim()
    if (!token) { setSyncMessage('Paste your fine-grained GitHub token first.'); return }
    setSyncStatus('checking')
    setSyncMessage('Checking access to your private data repository...')
    try {
      await validateRepositoryToken(token)
      const remote = await loadStudyflowDatabase(token)
      const hasLegacyData = !!localStorage.getItem(STORE_KEY)
      if (remote) {
        const loaded = hasLegacyData ? mergeLegacyData(remote) : normalizeRemoteData(remote)
        setData(loaded)
        if (loaded.driveFolder?.id) setDriveFolder(loaded.driveFolder)
        if (hasLegacyData) await syncStudyflowToGitHub(token, loaded)
        setSyncMessage(hasLegacyData ? 'GitHub database merged with your existing browser data.' : 'Existing GitHub database loaded.')
      } else {
        await syncStudyflowToGitHub(token, latestDataRef.current)
        setSyncMessage('Created studyflow-data.json and added the project focus log to README.md.')
      }
      try { sessionStorage.setItem('studyflow-github-token', token) } catch {}
      localStorage.removeItem(STORE_KEY)
      setGithubToken(token)
      setGithubReady(true)
      setSyncStatus('saved')
      setLastSyncedAt(new Date().toISOString())
      setGithubTokenDraft('')
    } catch (error) {
      setSyncStatus('error')
      setSyncMessage('GitHub connection failed: ' + error.message)
    }
  }

  const disconnectGitHub = () => {
    try { sessionStorage.removeItem('studyflow-github-token') } catch {}
    setGithubToken('')
    setGithubReady(false)
    setSyncStatus('disconnected')
    setSyncMessage('GitHub sync disconnected. Changes will not be stored remotely until you reconnect.')
  }

  const syncNow = async () => {
    if (!githubToken || !githubReady) { setSyncMessage('Connect GitHub first.'); return }
    if (syncBusyRef.current) { setSyncMessage('A sync is already running.'); return }
    syncBusyRef.current = true
    setSyncStatus('syncing')
    setSyncMessage('Uploading JSON database and updating README.md...')
    try {
      await syncStudyflowToGitHub(githubToken, latestDataRef.current)
      setSyncStatus('saved')
      setLastSyncedAt(new Date().toISOString())
      setSyncMessage('All StudyFlow data synced to GitHub successfully.')
    } catch (error) {
      setSyncStatus('error')
      setSyncMessage('Sync failed: ' + error.message)
    } finally {
      syncBusyRef.current = false
    }
  }

  useEffect(() => {
    if (!githubToken || githubReady) return
    let cancelled = false
    setSyncStatus('loading')
    ;(async () => {
      try {
        await validateRepositoryToken(githubToken)
        const remote = await loadStudyflowDatabase(githubToken)
        if (cancelled) return
        if (remote) {
          const loaded = normalizeRemoteData(remote)
          setData(loaded)
          if (loaded.driveFolder?.id) setDriveFolder(loaded.driveFolder)
        } else await syncStudyflowToGitHub(githubToken, latestDataRef.current)
        if (cancelled) return
        localStorage.removeItem(STORE_KEY)
        localStorage.removeItem('studyflow-site-activity')
        setGithubReady(true)
        setSyncStatus('saved')
        setLastSyncedAt(new Date().toISOString())
        setSyncMessage(remote ? 'Loaded your saved GitHub database.' : 'Created your GitHub JSON database.')
      } catch (error) {
        if (cancelled) return
        setSyncStatus('error')
        setSyncMessage('Could not load GitHub database: ' + error.message)
      }
    })()
    return () => { cancelled = true }
  }, [githubToken, githubReady])

  useEffect(() => {
    if (!githubToken || !githubReady) return
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)
    const runAutoSync = async () => {
      if (syncBusyRef.current) {
        syncTimerRef.current = window.setTimeout(runAutoSync, 3000)
        return
      }
      syncBusyRef.current = true
      setSyncStatus('syncing')
      try {
        await syncStudyflowToGitHub(githubToken, latestDataRef.current)
        setSyncStatus('saved')
        setLastSyncedAt(new Date().toISOString())
        setSyncMessage('All StudyFlow data is saved in GitHub.')
      } catch (error) {
        setSyncStatus('error')
        setSyncMessage('Auto-sync failed: ' + error.message + '. Press Sync now to retry.')
      } finally {
        syncBusyRef.current = false
      }
    }
    syncTimerRef.current = window.setTimeout(runAutoSync, 5000)
    return () => { if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current) }
  }, [data, githubToken, githubReady])
  useEffect(() => {
    if (!running || !timerEndAt) return
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((timerEndAt - Date.now()) / 1000))
      setTimeLeft(current => current === remaining ? current : remaining)
      if (remaining <= 0) {
        setRunning(false)
        setTimerEndAt(null)
        setNotice('Focus session finished. Save it to your study history.')
      }
    }
    updateRemaining()
    const id = window.setInterval(updateRemaining, 1000)
    window.addEventListener('focus', updateRemaining)
    document.addEventListener('visibilitychange', updateRemaining)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', updateRemaining)
      document.removeEventListener('visibilitychange', updateRemaining)
    }
  }, [running, timerEndAt])
  useEffect(() => {
    try {
      if (!timerSessionActive) {
        localStorage.removeItem(TIMER_STORAGE_KEY)
        return
      }
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify({
        active: true,
        mode: timerMode,
        timeLeft,
        running,
        endsAt: running ? timerEndAt : null,
        taskId: selectedTaskId,
        subject: timerSubject
      }))
    } catch {}
  }, [timerSessionActive, timerMode, timeLeft, running, timerEndAt, selectedTaskId, timerSubject])

  const routineStartDate = data.routineStartDate || today
  const routineDayBlocks = getRoutineBlocks(routineDate)
  const routineDayLogs = data.routineLogs?.[routineDate] || {}
  const routineStatuses = routineDayBlocks.map(block => ({ ...block, status: getRoutineBlockStatus(block, routineDate, routineDayLogs[block.id], routineStartDate, today) }))
  const routineSummary = getRoutineSummary(routineDate, routineDayBlocks, routineDayLogs, routineStartDate, today)
  const todayRoutineBlocks = getRoutineBlocks(today)
  const todayRoutineSummary = getRoutineSummary(today, todayRoutineBlocks, data.routineLogs?.[today] || {}, routineStartDate, today)
  const dailyMotivationQuote = getDailyQuote(today)
  const formattedToday = new Date(today + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const abacusLogs = data.abacusLogs || {}
  const abacusSelectedCount = Math.max(0, Math.min(200, Number(abacusCountDraft) || 0))
  const abacusSelectedPercent = Math.round(abacusSelectedCount / 2)
  const abacusSelectedSavedCount = Math.max(0, Math.min(200, Number(abacusLogs[abacusDate]?.count) || 0))
  const abacusStreak = getAbacusStreak(abacusLogs, today)
  const abacusTotalOperations = Object.values(abacusLogs).reduce((sum, entry) => sum + Math.max(0, Math.min(200, Number(entry?.count) || 0)), 0)
  const abacusPracticeDays = Object.values(abacusLogs).filter(entry => Number(entry?.count) > 0).length
  const abacusWeekDays = getRoutineWeek(abacusDate)
  const abacusWeekTotal = abacusWeekDays.reduce((sum, date) => sum + Math.max(0, Math.min(200, Number(abacusLogs[date]?.count) || 0)), 0)
  const abacusWeekMax = 200
  const abacusMonthCells = getRoutineMonthCells(abacusCalendarMonth)
  const abacusMonthLabel = new Date(abacusCalendarMonth + '-01T12:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  const abacusMonthTotal = Object.entries(abacusLogs).reduce((sum, [date, entry]) => sum + (date.startsWith(abacusCalendarMonth) ? Math.max(0, Math.min(200, Number(entry?.count) || 0)) : 0), 0)
  const abacusCompletedDays = Object.values(abacusLogs).filter(entry => Number(entry?.count) >= 200).length
  const abacusBestStreak = getBestAbacusStreak(abacusLogs)
  const abacusRewardXp = Object.values(abacusLogs).reduce((sum, entry) => sum + (entry?.scratchRevealed && entry?.reward ? Number(entry.reward.xp) || 0 : 0), 0)
  const abacusTotalXp = abacusTotalOperations + abacusCompletedDays * 50 + abacusRewardXp
  const abacusLevel = getMindLevel(abacusTotalXp)
  const abacusAchievements = getMindAchievements({ operations: abacusTotalOperations, completedDays: abacusCompletedDays, practiceDays: abacusPracticeDays, bestStreak: abacusBestStreak })
  const abacusEarnedAchievements = abacusAchievements.filter(item => item.earned).length
  const abacusSelectedReward = abacusLogs[abacusDate]?.reward || (abacusSelectedSavedCount >= 200 ? getMindReward(abacusDate) : null)
  const abacusRewardRevealed = Boolean(abacusLogs[abacusDate]?.scratchRevealed)
  const routineWeek = getRoutineWeek(routineDate)
  const routineCalendarCells = getRoutineMonthCells(routineCalendarMonth)
  const routineCalendarLabel = new Date(routineCalendarMonth + '-01T12:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  const projects = data.projects || DEFAULT_PROJECTS
  const activeProject = projects.find(p => p.id === activeProjectId) || null
  const selectedTask = data.tasks.find(t => t.id === selectedTaskId) || null
  const focusSessions = data.sessions.filter(isFocusSession)
  const todaySessions = focusSessions.filter(s => s.date === today)
  const todayMinutes = todaySessions.reduce((n, s) => n + s.minutes, 0)
  const totalMinutes = focusSessions.reduce((n, s) => n + s.minutes, 0)
  const completedCount = data.tasks.filter(t => t.status === 'Completed').length
  const activeCount = data.tasks.filter(t => t.status !== 'Completed').length
  const daysLeft = Math.max(0, Math.ceil((new Date((data.examDate || SEED.examDate) + 'T12:00:00') - new Date(today + 'T12:00:00')) / 86400000))
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = dateKey(d)
    return { date: k, label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(d), value: focusSessions.filter(s => s.date === k).reduce((n, s) => n + s.minutes, 0) }
  })
  const maxDay = Math.max(60, ...last7.map(d => d.value))
  const [projectTimeRange, setProjectTimeRange] = useState('all')
  const projectTimeStart = projectTimeRange === '7d' ? addDays(today, -6) : projectTimeRange === '30d' ? addDays(today, -29) : ''
  const projectTimeSessions = focusSessions.filter(session => projectTimeRange === 'all' || (session.date && session.date >= projectTimeStart && session.date <= today))
  const projectTimeStats = projects.filter(project => !project.isDefault).map(project => ({
    id: project.id, name: project.name, color: project.color || '#8192a8',
    minutes: projectTimeSessions.filter(session => session.projectId === project.id).reduce((sum, session) => sum + (Number(session.minutes) || 0), 0)
  })).filter(project => project.minutes > 0).sort((a, b) => b.minutes - a.minutes)
  const projectTimeTotal = projectTimeStats.reduce((sum, project) => sum + project.minutes, 0)
  const maxProjectMinutes = Math.max(1, ...projectTimeStats.map(project => project.minutes))
  const visibleTasks = useMemo(() => {
    let list = [...data.tasks]
    if (page === 'Today') list = list.filter(t => t.status !== 'Completed' && t.dueDate === today)
    else if (page === 'Upcoming') list = list.filter(t => t.status !== 'Completed' && t.dueDate && t.dueDate > today)
    else if (page === 'Completed') list = list.filter(t => t.status === 'Completed')
    else if (page === 'Project' && activeProjectId) list = list.filter(t => t.projectId === activeProjectId)
    else if (page === 'Inbox') list = list.filter(t => !t.projectId || t.projectId === 'inbox')
    else if (page === 'Overview') list = list.filter(t => t.status !== 'Completed' && (t.dueDate === today || !t.dueDate))
    if (taskFilter !== 'All' && page !== 'Today' && page !== 'Upcoming' && page !== 'Completed') list = list.filter(t => t.status === taskFilter)
    if (search.trim()) list = list.filter(t => (t.title + ' ' + (t.details || '') + ' ' + (t.subject || '')).toLowerCase().includes(search.toLowerCase()))
    if (taskSort === 'priority') list.sort((a, b) => (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2))
    else list.sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
    return list
  }, [data.tasks, page, activeProjectId, taskFilter, taskSort, search, today])

  const projectById = id => projects.find(p => p.id === id) || projects.find(p => p.id === 'inbox')
  const setPageTo = (next, projectId = null) => { setPage(next); setActiveProjectId(projectId); setSearch(''); setTaskFilter('All'); if (window.matchMedia?.('(max-width: 800px)').matches) setSidebarCollapsed(true) }
  const updateTaskStatus = (id, status) => setData(d => ({ ...d, tasks: d.tasks.map(t => t.id === id ? { ...t, status, completedAt: status === 'Completed' ? todayKey() : null } : t) }))
  const deleteTask = id => { if (window.confirm('Delete this task?')) setData(d => ({ ...d, tasks: d.tasks.filter(t => t.id !== id) })) }
  const toggleSubtask = (taskId, subId) => setData(d => ({ ...d, tasks: d.tasks.map(t => t.id === taskId ? { ...t, subtasks: (t.subtasks || []).map(s => s.id === subId ? { ...s, done: !s.done } : s) } : t) }))
  const addSubtask = (taskId, title) => setData(d => ({ ...d, tasks: d.tasks.map(t => t.id === taskId ? { ...t, subtasks: [...(t.subtasks || []), { id: Date.now() + Math.random(), title, done: false }] } : t) }))
  const openTaskModal = (projectId = null, task = null) => {
    setEditingTaskId(task ? task.id : null)
    setTaskForm(task ? {
      title: task.title || '', details: task.details || '', projectId: task.projectId || projectId || 'inbox',
      subject: task.subject || 'General Studies', dueDate: task.dueDate || '', priority: task.priority || 'medium',
      minutes: String(task.minutes || 30), subtasks: (task.subtasks || []).map(s => s.title).join('\n')
    } : { title: '', details: '', projectId: projectId || activeProjectId || 'inbox', subject: 'General Studies', dueDate: today, priority: 'medium', minutes: '30', subtasks: '' })
    setModal('task')
  }
  const saveTask = () => {
    if (!taskForm.title.trim()) return
    const existingTask = editingTaskId ? data.tasks.find(t => t.id === editingTaskId) : null
    const oldSubs = new Map((existingTask?.subtasks || []).map(s => [s.title, s]))
    const subs = taskForm.subtasks.split('\n').map(s => s.trim()).filter(Boolean).map((title, i) => {
      const old = oldSubs.get(title)
      return { id: old ? old.id : Date.now() + i, title, done: old ? old.done : false }
    })
    const payload = { title: taskForm.title.trim(), details: taskForm.details.trim(), projectId: taskForm.projectId, subject: taskForm.subject, dueDate: taskForm.dueDate, priority: taskForm.priority, minutes: Math.max(5, Number(taskForm.minutes) || 30), subtasks: subs }
    if (editingTaskId) setData(d => ({ ...d, tasks: d.tasks.map(t => t.id === editingTaskId ? { ...t, ...payload } : t) }))
    else setData(d => ({ ...d, tasks: [{ id: Date.now(), ...payload, status: 'Pending', date: todayKey(), createdAt: new Date().toISOString() }, ...d.tasks] }))
    setModal(null); setNotice(editingTaskId ? 'Task updated.' : 'Task added to your plan.')
  }
  const openProjectModal = project => {
    setEditingProjectId(project ? project.id : null)
    setProjectForm(project ? { name: project.name, description: project.description || '', color: project.color || '#8b83f6' } : { name: '', description: '', color: '#8b83f6' })
    setModal('project')
  }
  const saveProject = () => {
    if (!projectForm.name.trim()) return
    if (editingProjectId) setData(d => ({ ...d, projects: d.projects.map(p => p.id === editingProjectId ? { ...p, ...projectForm, name: projectForm.name.trim() } : p) }))
    else {
      const project = { id: 'p-' + Date.now(), ...projectForm, name: projectForm.name.trim() }
      setData(d => ({ ...d, projects: [...d.projects, project] })); setActiveProjectId(project.id); setPage('Project')
    }
    setModal(null); setNotice(editingProjectId ? 'Project updated.' : 'Project created. Now add tasks to it.')
  }
  const deleteProject = project => {
    if (project.isDefault) return
    if (!window.confirm('Delete this project? Its tasks will be moved to Inbox.')) return
    setData(d => ({ ...d, projects: d.projects.filter(p => p.id !== project.id), tasks: d.tasks.map(t => t.projectId === project.id ? { ...t, projectId: 'inbox' } : t) }))
    setPage('Projects'); setActiveProjectId(null); setModal(null); setNotice('Project deleted. Its tasks were moved to Inbox.')
  }
  const startFocus = task => {
    const nextTaskId = task ? task.id : null
    const endAt = Date.now() + 25 * 60 * 1000
    setSelectedTaskId(nextTaskId)
    if (task) setSubjectForTimer(task.subject || 'General Studies')
    setTimerMode('Focus')
    setTimeLeft(25 * 60)
    setTimerEndAt(endAt)
    setTimerSessionActive(true)
    setRunning(true)
    setPage('Focus')
  }
  const changeTimerMode = mode => {
    setTimerMode(mode)
    setRunning(false)
    setTimerEndAt(null)
    setTimerSessionActive(false)
    setTimeLeft((mode === 'Focus' ? 25 : mode === 'Short break' ? 5 : 15) * 60)
  }
  const setRoutineStatus = (blockId, status, percent = 50) => {
    setData(current => {
      const logs = { ...(current.routineLogs || {}) }
      const dayLogs = { ...(logs[routineDate] || {}) }
      if (status === 'partial') {
        dayLogs[blockId] = { status: 'partial', percent: Math.max(1, Math.min(99, Math.round(Number(percent) || 50))) }
      } else if (status) {
        dayLogs[blockId] = status
      } else {
        delete dayLogs[blockId]
      }
      logs[routineDate] = dayLogs
      return {
        ...current,
        routineStartDate: current.routineStartDate || today,
        routineLogs: logs
      }
    })
  }
  const selectRoutineDate = date => {
    setRoutineDate(date)
    setRoutineCalendarMonth(date.slice(0, 7))
    setRoutinePartialBlockId(null)
  }
  const selectAbacusDate = date => {
    if (!date || date > today) return
    setAbacusDate(date)
    setAbacusCalendarMonth(date.slice(0, 7))
  }
  const saveAbacusProgress = (count = abacusCountDraft) => {
    const safeCount = Math.max(0, Math.min(200, Math.round(Number(count) || 0)))
    setData(current => {
      const previous = current.abacusLogs?.[abacusDate] || {}
      const reward = safeCount >= 200 ? (previous.reward || getMindReward(abacusDate)) : previous.reward
      return {
        ...current,
        abacusLogs: {
          ...(current.abacusLogs || {}),
          [abacusDate]: {
            ...previous,
            count: safeCount,
            updatedAt: new Date().toISOString(),
            ...(reward ? { reward } : {})
          }
        }
      }
    })
    setAbacusCountDraft(safeCount)
    setNotice(safeCount >= 200 ? 'Daily target complete. Your scratch reward is unlocked!' : safeCount > 0 ? 'Mind Growth progress saved.' : 'Practice progress reset.')
  }
  const revealAbacusReward = () => {
    setData(current => {
      const previous = current.abacusLogs?.[abacusDate] || {}
      if (Number(previous.count) < 200 || previous.scratchRevealed) return current
      return {
        ...current,
        abacusLogs: {
          ...(current.abacusLogs || {}),
          [abacusDate]: {
            ...previous,
            reward: previous.reward || getMindReward(abacusDate),
            scratchRevealed: true,
            rewardRevealedAt: new Date().toISOString()
          }
        }
      }
    })
    setNotice('Reward revealed. Bonus XP added to your Mind Growth level.')
  }
  const changeAbacusCount = delta => setAbacusCountDraft(current => Math.max(0, Math.min(200, Number(current || 0) + delta)))
  const saveFocusSession = () => {
    const planned = timerMode === 'Focus' ? 25 : timerMode === 'Short break' ? 5 : 15
    const elapsed = Math.max(1, Math.round((planned * 60 - timeLeft) / 60))
    const mins = timeLeft === 0 ? planned : Math.min(planned, elapsed)
    const task = selectedTask
    const projectId = task ? task.projectId : activeProjectId || 'inbox'
    setData(d => ({ ...d, sessions: [...d.sessions, { id: Date.now(), date: todayKey(), minutes: mins, mode: timerMode, subject: task ? task.subject : timerSubject, projectId, taskId: task ? task.id : null }] }))
    setRunning(false)
    setTimerEndAt(null)
    setTimerSessionActive(false)
    setTimeLeft(planned * 60)
    setNotice('Saved ' + mins + ' minutes to your study history.')
    setPage('Overview')
  }
  const toggleFocusTimer = () => {
    if (running) {
      const remaining = timerEndAt ? Math.max(0, Math.ceil((timerEndAt - Date.now()) / 1000)) : timeLeft
      setTimeLeft(remaining)
      setRunning(false)
      setTimerEndAt(null)
      if (remaining === 0) setNotice('Focus session finished. Save it to your study history.')
      return
    }
    if (timeLeft > 0) {
      setTimerEndAt(Date.now() + timeLeft * 1000)
      setTimerSessionActive(true)
      setRunning(true)
    }
  }
  const resetFocusTimer = () => {
    setRunning(false)
    setTimerEndAt(null)
    setTimerSessionActive(false)
    setTimeLeft((timerMode === 'Focus' ? 25 : timerMode === 'Short break' ? 5 : 15) * 60)
  }
  const streak = (() => {
    const days = new Set(focusSessions.map(s => s.date)); let d = new Date()
    if (!days.has(today)) d.setDate(d.getDate() - 1)
    let count = 0
    while (days.has(dateKey(d))) { count++; d.setDate(d.getDate() - 1) }
    return count
  })()
  const menu = [
    { label: 'WORKSPACE', items: [['Overview', LayoutDashboard], ['Daily Routine', CalendarDays], ['Inbox', Inbox], ['Today', CalendarCheck], ['Upcoming', CalendarClock], ['Completed', CheckCircle2]] },
    { label: 'TRACK', items: [['Focus', Timer], ['Notes', NotebookPen], ['Analytics', BarChart3], ['Projects', FolderKanban]] },
    { label: 'GROWTH', items: [['Mind Growth', Brain]] }
  ]
  const pageTitle = page === 'Project' && activeProject ? activeProject.name : page === 'Focus' ? 'Focus timer' : page === 'Overview' ? 'Your study space' : page
  const pageSubtitle = page === 'Project' ? (activeProject.description || 'Plan, organize and complete this project.') : page === 'Overview' ? 'Plan your day, focus deeply and build a streak.' : page === 'Daily Routine' ? 'Follow your CCE timetable and see what was completed or missed.' : page === 'Mind Growth' ? 'Build mental visualisation through a daily 200-operation abacus practice.' : page === 'Focus' ? 'One task. One timer. Full concentration.' : page === 'Projects' ? 'Keep every goal in its own organized space.' : page === 'Analytics' ? 'Understand where your study time goes.' : page === 'Notes' ? 'Your personal knowledge library, with Google Drive sync.' : 'Choose your next small step.'
  const taskList = tasks => tasks.map(t => <TaskItem key={t.id} task={t} project={projectById(t.projectId)} tracked={focusSessions.filter(s => s.taskId === t.id).reduce((n, s) => n + s.minutes, 0)} onStatus={updateTaskStatus} onDelete={deleteTask} onEdit={t => openTaskModal(t.projectId, t)} onFocus={startFocus} onToggleSubtask={toggleSubtask} onAddSubtask={addSubtask} />)

  return <div className={'app-shell ' + theme + (sidebarCollapsed ? ' sidebar-collapsed' : '')} style={themeStyle}>
    {!sidebarCollapsed && <button type="button" className="mobile-nav-backdrop" aria-label="Close navigation" onClick={() => setSidebarCollapsed(true)} />}
    <aside className="sidebar">
      <div className="brand-row"><div className="brand-mark"><BookOpen size={20} /></div><div className="brand-copy"><b>StudyFlow</b><small>STUDY WORKSPACE</small></div><IconButton title="Collapse sidebar" onClick={() => setSidebarCollapsed(true)} className="collapse-control"><PanelLeftClose size={16} /></IconButton></div>
      <button className="quick-add" title="Quick add task" aria-label="Quick add task" onClick={() => openTaskModal()}><Plus size={17} /><span>Quick add task</span><kbd>N</kbd></button>
      {menu.map(group => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(([name, Icon]) => <button key={name} title={name} aria-label={name} className={'nav-item ' + (page === name ? 'active' : '')} onClick={() => setPageTo(name)}><Icon size={17} /><span>{name}</span>{name === 'Inbox' && <em>{activeCount}</em>}{name === 'Today' && <em>{data.tasks.filter(t => t.status !== 'Completed' && t.dueDate === today).length}</em>}</button>)}</div>)}
      <div className="project-nav-head"><span>MY PROJECTS</span><IconButton title="Create project" onClick={() => openProjectModal()}><Plus size={16} /></IconButton></div>
      <div className="project-nav-list">{projects.filter(p => !p.isDefault).map(p => <button key={p.id} className={'project-nav-item ' + (page === 'Project' && activeProjectId === p.id ? 'active' : '')} onClick={() => setPageTo('Project', p.id)}><i style={{ background: p.color }} /><span>{p.name}</span><em>{data.tasks.filter(t => t.projectId === p.id && t.status !== 'Completed').length}</em></button>)}</div>
      <div className="sidebar-bottom">
        <div className="sidebar-preferences">
          <div className="nav-label">PREFERENCES</div>
          <button className={'nav-item sidebar-settings-link ' + (page === 'Settings' ? 'active' : '')} onClick={() => setPageTo('Settings')}>
            <Settings size={17} /><span>Settings</span><ChevronRight size={14} />
          </button>
        </div>
        <div className="daily-goal-card"><div className="goal-title"><Target size={15} /><b>Daily focus goal</b></div><div className="goal-value">{(todayMinutes / 60).toFixed(1)}<span> / {data.goal || 4}h</span></div><ProgressBar value={todayMinutes / ((data.goal || 4) * 60) * 100} /><small>{Math.round(todayMinutes / ((data.goal || 4) * 60) * 100)}% of your daily goal</small></div>
        <div className="sidebar-user"><div className="avatar">K</div><div className="user-text"><b>My study space</b><small>Keep showing up.</small></div><IconButton title="Toggle theme" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</IconButton></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><IconButton className="mobile-sidebar-toggle" title={sidebarCollapsed ? 'Open navigation' : 'Close navigation'} onClick={() => setSidebarCollapsed(value => !value)}>{sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</IconButton>{sidebarCollapsed && <IconButton className="desktop-sidebar-expand" title="Expand sidebar" onClick={() => setSidebarCollapsed(false)}><PanelLeftOpen size={18} /></IconButton>}<div><div className="breadcrumb">MY WORKSPACE <span>/</span> {page === 'Project' ? 'PROJECTS' : page.toUpperCase()}</div><h1>{pageTitle}</h1><p>{pageSubtitle}</p></div></div><div className="topbar-right"><label className="search-box"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks..." /><kbd>/</kbd></label><div className="today-pill"><CalendarDays size={15} />{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date())}</div><div className={'cloud-sync-pill ' + syncStatus}><i />{syncStatus === 'saved' ? 'GitHub saved' : syncStatus === 'syncing' ? 'Syncing...' : syncStatus === 'loading' || syncStatus === 'checking' ? 'Connecting...' : syncStatus === 'error' ? 'Sync error' : 'Not connected'}</div><IconButton title="Toggle theme" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} className="top-theme">{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</IconButton><div className="avatar">K</div></div></header>
      {notice && <div className="notice"><CheckCircle2 size={16} />{notice}<button onClick={() => setNotice('')}><X size={15} /></button></div>}
      {page === 'Overview' && <div className="page-content">
        <section className="hero-banner"><div className="hero-content"><div className="eyebrow"><Sparkles size={13} /> YOUR NEXT LEVEL STARTS HERE</div><h2>Make today <span>count.</span></h2><p>Progress is built one focused session at a time. Choose a task and get started.</p><div className="hero-actions"><button className="button button-light" onClick={() => startFocus()}><Play size={16} /> Start focus session</button><button className="hero-link" onClick={() => openTaskModal()}><Plus size={16} /> Add a task</button></div></div><div className="hero-graphic"><div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" /><div className="hero-book"><BookOpen size={52} /></div><span className="hero-star star-a">✦</span><span className="hero-star star-b">✧</span></div></section>
        <section className="daily-motivation-card" aria-label="Daily motivation quote">
          <div className="daily-motivation-icon"><Sparkles size={19}/></div>
          <div className="daily-motivation-copy">
            <div className="daily-motivation-meta"><span>YOUR DAILY HARD-WORK REMINDER</span><time dateTime={today}>{formattedToday}</time></div>
            <blockquote>“{dailyMotivationQuote}”</blockquote>
            <p>A fresh StudyFlow reminder every day. Keep your effort steady and your expectations realistic.</p>
          </div>
          <span className="daily-motivation-mark" aria-hidden="true">“</span>
        </section>
        <section className="stats-grid"><StatCard icon={Clock3} label="FOCUS TODAY" value={durationLabel(todayMinutes)} detail={todaySessions.length + ' sessions recorded'} tone="blue" /><StatCard icon={CheckCircle2} label="TASKS COMPLETED" value={completedCount} detail={activeCount + ' still in progress'} tone="green" /><StatCard icon={Flame} label="CURRENT STREAK" value={streak + ' days'} detail="Keep your momentum going" tone="orange" /><StatCard icon={Target} label="TOTAL FOCUS TIME" value={durationLabel(totalMinutes)} detail="Across all your projects" tone="purple" /></section>
        <section className="surface home-routine-snapshot">
          <div className="home-routine-copy">
            <div className="home-routine-icon"><CalendarDays size={17}/></div>
            <div><span className="home-routine-eyebrow">TODAY'S PLAN</span><h3>Daily Routine</h3><p>{todayRoutineSummary.done} done · {todayRoutineSummary.partial} partial · {todayRoutineSummary.missed} missed · {todayRoutineSummary.pending} left</p></div>
          </div>
          <div className="home-routine-progress">
            <div><strong>{todayRoutineSummary.score === null ? 'Not started' : todayRoutineSummary.score + '%'}</strong><span>{todayRoutineSummary.scored} of {todayRoutineBlocks.length} blocks reviewed</span></div>
            <ProgressBar value={todayRoutineSummary.score ?? 0}/>
          </div>
          <button className="button button-outline" onClick={() => { selectRoutineDate(today); setPageTo('Daily Routine') }}>Open today's plan <ChevronRight size={14}/></button>
        </section>
        <section className="surface home-mind-growth-card">
          <div className="home-mind-growth-copy">
            <div className="home-mind-growth-icon"><Brain size={18}/></div>
            <div><span className="home-routine-eyebrow">MIND BUILDING · MENTAL ABACUS</span><h3>200 operations every day</h3><p>{Math.min(200, Number(abacusLogs[today]?.count) || 0)} / 200 operations · {abacusTotalXp.toLocaleString('en-IN')} XP · Level {abacusLevel.level}</p></div>
          </div>
          <div className="home-mind-growth-progress">
            <div><strong>{Math.round(Math.min(200, Number(abacusLogs[today]?.count) || 0) / 2)}%</strong><span>{Number(abacusLogs[today]?.count) >= 200 ? 'Target complete' : Number(abacusLogs[today]?.count) > 0 ? 'In progress' : 'Not practised today'}</span></div>
            <div className="mind-abacus-track"><i style={{width:(Math.min(200,Number(abacusLogs[today]?.count)||0)/2)+'%'}}/></div>
          </div>
          <button className="button button-primary" onClick={() => { selectAbacusDate(today); setPageTo('Mind Growth') }}>Log abacus practice <ChevronRight size={14}/></button>
        </section>
        <div className="overview-grid"><section className="surface activity-panel"><div className="section-heading"><div><h3>Focus activity</h3><p>Your study time over the last 7 days</p></div><span className="small-tag">THIS WEEK</span></div><div className="activity-total"><b>{durationLabel(last7.reduce((n, d) => n + d.value, 0))}</b><span>focused this week</span></div><div className="weekly-chart">{last7.map((d, i) => <div className="chart-day" key={d.date}><div className="chart-bar-track"><div className={'chart-bar ' + (i === 6 ? 'current' : '')} style={{ height: Math.max(3, d.value / maxDay * 100) + '%' }} title={d.value + ' minutes'} /></div><small>{d.label}</small></div>)}</div></section>
          <section className="surface countdown-panel"><div className="section-heading"><div><h3>Exam countdown</h3><p>Your next important milestone</p></div><div className="countdown-icon"><Target size={18} /></div></div><div className="countdown-number"><b>{daysLeft}</b><span>days remaining</span></div><div className="countdown-bottom"><div><small>EXAM DATE</small><b>{prettyDate(data.examDate || SEED.examDate)}</b></div><button className="link-button" onClick={() => setPageTo('Settings')}>Edit date <ChevronRight size={14} /></button></div></section></div>
        <section className="surface today-panel"><div className="section-heading"><div><h3>Today's priorities</h3><p>The next tasks on your list</p></div><button className="button button-outline" onClick={() => setPageTo('Today')}>View today <ChevronRight size={15} /></button></div>{taskList(visibleTasks.slice(0, 5))}{visibleTasks.length === 0 && <EmptyState icon={CalendarCheck} title="A clear schedule" detail="Add a task for today or enjoy your free time." action="Add task" onAction={() => openTaskModal()} />}<button className="add-task-line" onClick={() => openTaskModal()}><Plus size={16} /> Add a task</button></section>
        <section className="section-heading projects-heading"><div><h3>Your projects</h3><p>Separate goals, organize tasks and see progress.</p></div><button className="button button-outline" onClick={() => setPageTo('Projects')}>All projects <ChevronRight size={15} /></button></section><div className="projects-grid">{projects.filter(p => !p.isDefault).slice(0, 3).map(p => <ProjectCard key={p.id} project={p} tasks={data.tasks.filter(t => t.projectId === p.id)} sessions={data.sessions} onOpen={p => setPageTo('Project', p.id)} onEdit={openProjectModal} />)}<button className="new-project-card" onClick={() => openProjectModal()}><div><Plus size={20} /></div><b>Create a project</b><span>Give a goal its own space</span></button></div>
      </div>}
      {page === 'Projects' && <div className="page-content"><div className="page-toolbar"><div><b>{projects.filter(p => !p.isDefault).length} projects</b><span>Organize your work by goal.</span></div><button className="button button-primary" onClick={() => openProjectModal()}><Plus size={16} /> New project</button></div><div className="projects-grid">{projects.filter(p => !p.isDefault).map(p => <ProjectCard key={p.id} project={p} tasks={data.tasks.filter(t => t.projectId === p.id)} sessions={data.sessions} onOpen={p => setPageTo('Project', p.id)} onEdit={openProjectModal} />)}<button className="new-project-card" onClick={() => openProjectModal()}><div><Plus size={20} /></div><b>Create a project</b><span>Give a goal its own space</span></button></div></div>}
      {['Inbox', 'Today', 'Upcoming', 'Completed', 'Project'].includes(page) && <div className="page-content"><section className="surface task-manager"><div className="task-manager-toolbar"><div><b>{visibleTasks.length} tasks</b><span>{page === 'Project' ? 'Tasks in this project' : 'Keep your next actions clear and achievable.'}</span></div><div className="toolbar-actions"><label className="sort-select"><SlidersHorizontal size={14} /><select value={taskSort} onChange={e => setTaskSort(e.target.value)}><option value="due">Sort: Due date</option><option value="priority">Sort: Priority</option></select></label><button className="button button-primary" onClick={() => openTaskModal(page === 'Project' ? activeProjectId : null)}><Plus size={16} /> Add task</button></div></div>
        <div className="task-filter-row">{(page === 'Today' || page === 'Upcoming' || page === 'Completed' ? ['All'] : ['All', ...statuses]).map(f => <button key={f} className={taskFilter === f ? 'filter-tab selected' : 'filter-tab'} onClick={() => setTaskFilter(f)}>{f}</button>)}<div className="view-switch"><button className={!boardView ? 'view-active' : ''} onClick={() => setBoardView(false)} title="List view"><ListTodo size={16} /></button><button className={boardView ? 'view-active' : ''} onClick={() => setBoardView(true)} title="Board view"><LayoutDashboard size={16} /></button></div></div>
        {visibleTasks.length === 0 ? <EmptyState icon={ListTodo} title="No tasks found" detail="Add a task here or change your filters to see more." action="Create task" onAction={() => openTaskModal(page === 'Project' ? activeProjectId : null)} /> : boardView ? <div className="board-columns">{statuses.map(status => <div className="board-column" key={status}><div className="board-column-title"><span className={'status-dot dot-' + status.toLowerCase().replace(' ', '-')} />{status}<em>{visibleTasks.filter(t => t.status === status).length}</em></div>{taskList(visibleTasks.filter(t => t.status === status))}</div>)}</div> : <div className="task-list">{taskList(visibleTasks)}</div>}
      </section>{page === 'Project' && activeProject && <div className="project-bottom-actions"><button className="button button-outline" onClick={() => openProjectModal(activeProject)}><Pencil size={14} /> Edit project</button>{!activeProject.isDefault && <button className="button button-danger" onClick={() => deleteProject(activeProject)}><Trash2 size={14} /> Delete project</button>}</div>}</div>}
      {page === 'Focus' && <div className="page-content focus-layout"><section className="surface focus-main"><div className="section-heading"><div><h3>Deep work session</h3><p>Protect your attention. Make the next 25 minutes count.</p></div><span className="small-tag">POMODORO</span></div><div className="timer-modes">{['Focus', 'Short break', 'Long break'].map(m => <button key={m} className={timerMode === m ? 'active' : ''} onClick={() => changeTimerMode(m)}>{m}</button>)}</div><div className="timer-circle"><div className="timer-circle-inner"><small>{timerMode.toUpperCase()}</small><strong>{fmtTime(timeLeft)}</strong><span>{running ? 'Stay in the zone' : timeLeft === 0 ? 'Session complete' : 'Ready when you are'}</span></div></div><div className="timer-buttons"><button className="button button-primary timer-start" onClick={() => timeLeft === 0 ? saveFocusSession() : toggleFocusTimer()}>{running ? <Pause size={17} /> : <Play size={17} />}{running ? 'Pause timer' : timeLeft === 0 ? 'Save session' : 'Start focus'}</button><IconButton title="Reset timer" onClick={resetFocusTimer}><RotateCcw size={17} /></IconButton></div><div className="focus-task-select"><label>FOCUSING ON</label><select value={selectedTaskId || ''} onChange={e => setSelectedTaskId(e.target.value ? Number(e.target.value) : null)}><option value="">General study session</option>{data.tasks.filter(t => t.status !== 'Completed').map(t => <option key={t.id} value={t.id}>{(projectById(t.projectId)?.name || 'Inbox') + ' · ' + t.title}</option>)}</select></div><div className="focus-note"><CircleHelp size={15} /> When your session ends, save it to add the time to the selected task and project.</div></section><aside className="focus-side"><section className="surface"><h3>Focus routine</h3>{[['blue','25 min','Deep focus'],['green','5 min','Short break'],['purple','15 min','Long break']].map(x => <div className="routine-row" key={x[0]}><i className={'routine-dot ' + x[0]} /><div><b>{x[1]}</b><small>{x[2]}</small></div></div>)}</section><section className="surface focus-today"><h3>Today's progress</h3><strong>{durationLabel(todayMinutes)}</strong><span>focused today</span><ProgressBar value={todayMinutes / ((data.goal || 4) * 60) * 100} /><small>{todayMinutes} of {(data.goal || 4) * 60} minutes goal</small></section>{selectedTask && <section className="surface selected-focus-task"><small>SELECTED TASK</small><b>{selectedTask.title}</b><span>{projectById(selectedTask.projectId)?.name}</span></section>}</aside></div>}
      {page === 'Notes' && <NotesWorkspace
        notes={data.notes || []}
        setNotes={update => setData(current => ({ ...current, notes: typeof update === 'function' ? update(current.notes || []) : update }))}
        githubConnected={githubReady}
        driveStatus={driveStatus}
        driveFolder={driveFolder}
        driveBusy={driveBusy}
        driveMessage={driveMessage}
        driveConfig={driveConfig}
        onDriveConfigChange={setDriveConfig}
        onConnectDrive={connectDrive}
        onDisconnectDrive={disconnectDrive}
        onChooseDriveFolder={chooseDriveFolder}
        onUseDriveRoot={useDriveRoot}
        onImportDriveNotes={importGoogleDriveNotes}
        onSyncAllNotesToDrive={() => syncAllNotesToGoogleDrive(data.notes || [])}
        onSaveNoteToDrive={saveNoteToGoogleDrive}
        onDeleteNoteFromDrive={removeNoteFromGoogleDrive}
      />}
      {page === 'Mind Growth' && <div className="page-content mind-growth-page">
        <section className="mind-growth-hero">
          <div className="mind-growth-hero-copy">
            <span className="mind-growth-eyebrow"><Brain size={15}/> GROWTH · MENTAL VISUALISATION</span>
            <h2>Train your mind, one operation at a time.</h2>
            <p>Daily target: 200 mental-abacus operations. Visualise the beads and calculate in your mind—without a physical abacus.</p>
          </div>
          <div className="mind-growth-date-tools">
            <button className="button button-outline" onClick={() => selectAbacusDate(addDays(abacusDate, -1))} aria-label="Previous day"><ChevronLeft size={16}/></button>
            <input type="date" value={abacusDate} max={today} onChange={event => selectAbacusDate(event.target.value)} aria-label="Choose practice date"/>
            <button className="button button-outline" disabled={abacusDate >= today} onClick={() => selectAbacusDate(addDays(abacusDate, 1))} aria-label="Next day"><ChevronRight size={16}/></button>
            <button className="button button-outline" onClick={() => selectAbacusDate(today)}>Today</button>
          </div>
        </section>

        <section className="mind-growth-stats">
          <div className="mind-growth-stat mind-growth-stat-primary">
            <span>TODAY'S PRACTICE</span>
            <strong>{Number(abacusLogs[today]?.count) >= 200 ? 'Completed' : Number(abacusLogs[today]?.count) > 0 ? 'In progress' : 'Not practised'}</strong>
            <small>{Math.min(200, Number(abacusLogs[today]?.count) || 0)} / 200 operations saved</small>
          </div>
          <div className="mind-growth-stat"><span>200-OP STREAK</span><strong>{abacusStreak} days</strong><small>Days the full target was met</small></div>
          <div className="mind-growth-stat"><span>TOTAL OPERATIONS</span><strong>{abacusTotalOperations.toLocaleString('en-IN')}</strong><small>Across saved practice days</small></div>
          <div className="mind-growth-stat"><span>PRACTICE DAYS</span><strong>{abacusPracticeDays}</strong><small>Days with at least one operation</small></div>
        </section>

        <section className="surface mind-rank-panel">
          <div className="mind-rank-top">
            <div className="mind-rank-emblem">✦</div>
            <div className="mind-rank-title"><span>YOUR MIND RANK · LEVEL {abacusLevel.level}</span><h3>{abacusLevel.name}</h3><p>Earn XP through honest practice. Every operation counts; completing 200 unlocks a daily reward.</p></div>
            <div className="mind-rank-xp"><strong>{abacusTotalXp.toLocaleString('en-IN')} XP</strong><span>{abacusLevel.next ? abacusLevel.remaining.toLocaleString('en-IN') + ' XP to next level' : 'Highest level reached'}</span></div>
          </div>
          <div className="mind-rank-track"><i style={{width:abacusLevel.progress+'%'}}/></div>
          <div className="mind-rank-track-labels"><span>{abacusLevel.progress}% level progress</span><span>{abacusLevel.next ? 'Next: '+abacusLevel.next.name : 'Mind Master'}</span></div>
          <div className="mind-xp-rules">
            <span><b>+1 XP</b> per operation</span><span><b>+50 XP</b> for 200/200</span><span><b>+Reward XP</b> when scratched</span>
          </div>
        </section>

        <section className="surface mind-reward-section">
          <div className="section-heading">
            <div><h3>Daily scratch reward</h3><p>Complete 200 mental operations to unlock one card for the day.</p></div>
            <span className={'mind-reward-lock '+(Number(abacusLogs[abacusDate]?.count)>=200?'unlocked':'locked')}>{Number(abacusLogs[abacusDate]?.count)>=200?'UNLOCKED':'LOCKED'}</span>
          </div>
          {Number(abacusLogs[abacusDate]?.count)>=200 && abacusSelectedReward
            ? <ScratchRewardCard reward={abacusSelectedReward} revealed={abacusRewardRevealed} onReveal={revealAbacusReward}/>
            : <div className="mind-reward-locked">
                <div className="mind-reward-locked-icon">▧</div>
                <div><b>{Math.max(0,200-abacusSelectedSavedCount)} operations left to unlock</b><span>Finish and save the full 200/200 target. One card is earned per day; no purchases, money or extra retries.</span></div>
                <div className="mind-reward-lock-progress"><strong>{Math.round(abacusSelectedSavedCount/2)}%</strong><div className="mind-abacus-track"><i style={{width:(abacusSelectedSavedCount/2)+'%'}}/></div></div>
              </div>}
          <p className="mind-reward-rules">Rewards are virtual titles and bonus XP. The daily card has a fixed date-based reward, so refreshing cannot reroll it.</p>
        </section>

        <section className="surface mind-achievements-panel">
          <div className="section-heading"><div><h3>Milestones & achievements</h3><p>{abacusEarnedAchievements} of {abacusAchievements.length} milestones earned</p></div><span className="small-tag">MIND BUILDER</span></div>
          <div className="mind-achievements-grid">
            {abacusAchievements.map(item => <article key={item.id} className={'mind-achievement '+(item.earned?'earned':'locked')}>
              <div className="mind-achievement-emblem">{item.earned?item.emblem:'🔒'}</div>
              <div className="mind-achievement-copy"><b>{item.title}</b><span>{item.detail}</span><small>{item.earned?'UNLOCKED':item.progress.toLocaleString('en-IN')+' / '+item.target.toLocaleString('en-IN')}</small></div>
              {item.earned && <span className="mind-achievement-check">✓</span>}
            </article>)}
          </div>
        </section>

        <section className="surface mind-mindset-quote">
          <span>THE DAILY MINDSET</span>
          <blockquote>“{dailyMotivationQuote}”</blockquote>
          <small>One quote each day. Let the work give it meaning.</small>
        </section>

        <section className="surface mind-abacus-entry">
          <div className="mind-abacus-entry-head">
            <div>
              <span className="mind-growth-eyebrow">DAILY MENTAL ABACUS</span>
              <h3>{new Date(abacusDate + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>
              <p>Record the number of operations you actually solved mentally.</p>
            </div>
            <span className={'mind-abacus-status ' + (abacusSelectedCount >= 200 ? 'complete' : abacusSelectedCount > 0 ? 'partial' : 'empty')}>
              {abacusSelectedCount >= 200 ? '200 target complete' : abacusSelectedCount > 0 ? 'Practice started' : 'Not practised yet'}
            </span>
          </div>
          <div className="mind-abacus-progress">
            <div className="mind-abacus-progress-label"><strong>{abacusSelectedCount}<span> / 200 operations</span></strong><b>{abacusSelectedPercent}%</b></div>
            <div className="mind-abacus-track"><i style={{ width: abacusSelectedPercent + '%' }}/></div>
            <div className="mind-abacus-progress-foot"><span>0 operations</span><span>Daily target · 200</span></div>
          </div>
          <div className="mind-abacus-input-row">
            <label htmlFor="abacus-operation-count">Operations completed</label>
            <input id="abacus-operation-count" type="number" min="0" max="200" step="1" inputMode="numeric" value={abacusCountDraft} onChange={event => setAbacusCountDraft(Math.max(0, Math.min(200, Number(event.target.value) || 0)))}/>
            <span>operations</span>
          </div>
          <div className="mind-abacus-quick-actions">
            <span>Quick set</span>
            {[25, 50, 100, 150, 200].map(value => <button key={value} type="button" className={abacusSelectedCount === value ? 'active' : ''} onClick={() => setAbacusCountDraft(value)}>{value}</button>)}
            <button type="button" className="mind-abacus-add" onClick={() => changeAbacusCount(10)}>+10</button>
          </div>
          <div className="mind-abacus-save-row">
            <span>{abacusDate === today ? 'Update your count as you complete more operations.' : 'You are editing a previous day’s practice record.'}</span>
            <div>
              <button className="button button-outline" onClick={() => saveAbacusProgress(0)}>Reset</button>
              <button className="button button-primary" onClick={() => saveAbacusProgress(abacusCountDraft)}><Check size={15}/> Save progress</button>
              <button className="button button-success" onClick={() => saveAbacusProgress(200)} disabled={abacusSelectedCount >= 200}><CheckCircle2 size={15}/> Mark 200 complete</button>
            </div>
          </div>
          <div className="mind-abacus-check">
            <div className="mind-abacus-check-icon"><Brain size={18}/></div>
            <div><b>Did you practise today?</b><span>{Number(abacusLogs[today]?.count) >= 200 ? 'Yes — the full 200-operation target is saved.' : Number(abacusLogs[today]?.count) > 0 ? 'Yes — you have started. Complete the remaining operations to reach 200.' : 'Not recorded yet. Complete your mental practice and save your count.'}</span></div>
            <strong className={Number(abacusLogs[today]?.count) >= 200 ? 'yes' : Number(abacusLogs[today]?.count) > 0 ? 'partial' : 'no'}>{Number(abacusLogs[today]?.count) >= 200 ? 'YES' : Number(abacusLogs[today]?.count) > 0 ? 'STARTED' : 'NO'}</strong>
          </div>
        </section>

        <section className="surface mind-abacus-method">
          <div className="mind-abacus-method-icon"><Sparkles size={19}/></div>
          <div>
            <span className="mind-growth-eyebrow">HOW TO PRACTISE · NO PHYSICAL ABACUS</span>
            <h3>Use imagination, not your hands</h3>
            <ol>
              <li>Picture an abacus frame clearly in your mind, with its rods and beads.</li>
              <li>Read one number and imagine moving the correct beads mentally.</li>
              <li>Continue additions or subtractions in your imagination—do not use a physical abacus, fingers, paper or calculator.</li>
              <li>Check the answer after the mental calculation, then count only the operations you genuinely completed.</li>
            </ol>
            <p>Prioritise accuracy and clear visualisation first. Increase speed gradually without rushing or sacrificing correct answers.</p>
          </div>
        </section>

        <div className="mind-growth-chart-grid">
          <section className="surface mind-abacus-week">
            <div className="section-heading">
              <div><h3>Weekly operations</h3><p>{abacusWeekTotal.toLocaleString('en-IN')} / 1,400 operations this week</p></div>
              <span className="small-tag">TARGET 200 / DAY</span>
            </div>
            <div className="mind-abacus-bars">
              {abacusWeekDays.map(date => {
                const count = Math.max(0, Math.min(200, Number(abacusLogs[date]?.count) || 0))
                const future = date > today
                return <button key={date} className={'mind-abacus-bar-day ' + (date === abacusDate ? 'active' : '')} disabled={future} onClick={() => selectAbacusDate(date)} title={date + ': ' + count + ' / 200 operations'}>
                  <div className="mind-abacus-bar-track"><i style={{ height: (count / 2) + '%' }}/></div>
                  <b>{count}</b><span>{new Date(date + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                </button>
              })}
            </div>
          </section>

          <section className="surface mind-abacus-calendar">
            <div className="section-heading">
              <div><h3>Monthly mind-building progress</h3><p>{abacusMonthTotal.toLocaleString('en-IN')} operations recorded in {abacusMonthLabel}</p></div>
              <div className="mind-abacus-month-actions">
                <button className="icon-button" onClick={() => setAbacusCalendarMonth(month => shiftMonth(month, -1))} aria-label="Previous month"><ChevronLeft size={15}/></button>
                <b>{abacusMonthLabel}</b>
                <button className="icon-button" onClick={() => setAbacusCalendarMonth(month => shiftMonth(month, 1))} aria-label="Next month"><ChevronRight size={15}/></button>
              </div>
            </div>
            <div className="mind-abacus-calendar-grid">
              {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => <span className="mind-abacus-weekday" key={day}>{day}</span>)}
              {abacusMonthCells.map((date, index) => {
                if (!date) return <span key={'empty-' + index} className="mind-abacus-calendar-empty"/>
                const count = Math.max(0, Math.min(200, Number(abacusLogs[date]?.count) || 0))
                const hasLog = Object.prototype.hasOwnProperty.call(abacusLogs, date)
                const future = date > today
                const heat = future ? 'future' : !hasLog ? 'none' : count >= 200 ? 'target' : count > 0 ? 'partial' : 'zero'
                return <button key={date} type="button" disabled={future} className={'mind-abacus-calendar-day heat-' + heat + (date === abacusDate ? ' selected' : '') + (date === today ? ' today' : '')} onClick={() => selectAbacusDate(date)} title={date + ': ' + count + ' / 200 operations'}>
                  {Number(date.slice(-2))}
                </button>
              })}
            </div>
            <div className="mind-abacus-legend">
              <span><i className="heat-zero"/>0</span><span><i className="heat-partial"/>1–199</span><span><i className="heat-target"/>200 complete</span><span><i className="heat-none"/>No entry</span>
            </div>
          </section>
        </div>
      </div>}
      {page === 'Daily Routine' && <div className="page-content daily-routine-page">
        <section className="routine-intro">
          <div>
            <span className="routine-eyebrow"><CalendarDays size={14}/> CCE 2.0 · GROUP-B MAINS</span>
            <h2>Your daily study checklist</h2>
            <p>Follow the timetable, record what you completed and review missed blocks without guessing.</p>
          </div>
          <div className="routine-date-tools">
            <button className="button button-outline" onClick={() => selectRoutineDate(addDays(routineDate, -1))} aria-label="Previous day"><ChevronLeft size={16}/></button>
            <input type="date" value={routineDate} onChange={e => e.target.value && selectRoutineDate(e.target.value)} aria-label="Choose routine date"/>
            <button className="button button-outline" onClick={() => selectRoutineDate(addDays(routineDate, 1))} aria-label="Next day"><ChevronRight size={16}/></button>
            <button className="button button-outline" onClick={() => selectRoutineDate(today)}>Today</button>
          </div>
        </section>

        <section className="routine-score-grid">
          <div className="routine-score-card routine-score-main"><span>FOLLOW-THROUGH</span><strong>{routineSummary.score === null ? '—' : routineSummary.score + '%'}</strong><small>{routineSummary.scored ? 'Based on blocks due or marked' : 'No blocks due yet'}</small></div>
          <div className="routine-score-card"><span>DONE</span><strong>{routineSummary.done}</strong><small>Completed blocks</small></div>
          <div className="routine-score-card"><span>PARTIAL</span><strong>{routineSummary.partial}</strong><small>Partly completed</small></div>
          <div className="routine-score-card"><span>MISSED</span><strong>{routineSummary.missed}</strong><small>Not completed by end time</small></div>
          <div className="routine-score-card"><span>UPCOMING</span><strong>{routineSummary.pending}</strong><small>Not due / in progress</small></div>
        </section>

        <section className="surface routine-day-panel">
          <div className="section-heading">
            <div><h3>{new Date(routineDate + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3><p>{routineDayBlocks.length} scheduled study blocks · Rest periods are not scored.</p></div>
            <span className={'routine-day-score ' + (routineSummary.score === null ? 'neutral' : routineSummary.score >= 75 ? 'good' : routineSummary.score >= 40 ? 'medium' : 'low')}>{routineSummary.score === null ? 'Not started' : routineSummary.score + '% complete'}</span>
          </div>
          {routineDate < routineStartDate && <div className="routine-info-note"><Info size={15}/> Routine tracking starts from {new Date(routineStartDate + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. Earlier dates are not marked as missed.</div>}
          <div className="routine-block-list">
            {routineStatuses.map((block, index) => <article className={'routine-block ' + 'routine-' + block.status} key={block.id}>
              <div className="routine-block-time"><span>{String(index + 1).padStart(2, '0')}</span><b>{block.time}</b></div>
              <div className="routine-block-detail"><h4>{block.title}</h4><p>{block.detail} · {block.minutes === 25 ? '20–30 min target' : durationLabel(block.minutes)}</p></div>
              <div className="routine-status-side">
                <span className={'routine-status-label ' + block.status}>{block.status === 'done' ? 'Done · 100%' : block.status === 'partial' ? 'Partial · ' + getRoutinePercent(routineDayLogs[block.id]) + '%' : block.status === 'missed' ? 'Missed · 0%' : block.status === 'in-progress' ? 'In progress' : block.status === 'not-started' ? 'Not tracked' : 'Upcoming'}</span>
                <div className="routine-mark-actions">
                  <button className={block.status === 'done' ? 'selected done' : ''} onClick={() => { setRoutineStatus(block.id, 'done'); setRoutinePartialBlockId(null) }} aria-pressed={block.status === 'done'}>Done</button>
                  <button className={block.status === 'partial' ? 'selected partial' : ''} onClick={() => { setRoutinePartialBlockId(block.id); setRoutinePartialValue(getRoutinePercent(routineDayLogs[block.id])) }} aria-pressed={block.status === 'partial'}>Partial</button>
                  <button className={block.status === 'missed' ? 'selected missed' : ''} onClick={() => { setRoutineStatus(block.id, 'missed'); setRoutinePartialBlockId(null) }} aria-pressed={block.status === 'missed'}>Missed</button>
                </div>
                {routinePartialBlockId === block.id && <div className="routine-partial-editor">
                  <div className="routine-partial-editor-head">
                    <div><b>How much did you complete?</b><small>Estimate the planned work you finished, not just the time you sat.</small></div>
                    <strong>{routinePartialValue}%</strong>
                  </div>
                  <input className="routine-partial-slider" type="range" min="1" max="99" step="1" value={routinePartialValue} onChange={event => setRoutinePartialValue(Number(event.target.value))} aria-label="Partial completion percentage"/>
                  <div className="routine-percent-presets">
                    {[25, 50, 75, 90].map(value => <button type="button" key={value} className={routinePartialValue === value ? 'active' : ''} onClick={() => setRoutinePartialValue(value)}>{value}%</button>)}
                  </div>
                  <div className="routine-partial-example"><Info size={13}/><span>Example: 6 of 10 planned questions, pages or subtopics completed = <b>60%</b>.</span></div>
                  <div className="routine-partial-actions">
                    <button type="button" className="button button-outline" onClick={() => setRoutinePartialBlockId(null)}>Cancel</button>
                    <button type="button" className="button button-primary" onClick={() => { setRoutineStatus(block.id, 'partial', routinePartialValue); setRoutinePartialBlockId(null) }}>Save {routinePartialValue}% Partial</button>
                  </div>
                </div>}
                {routineDayLogs[block.id] && <button className="routine-reset-link" onClick={() => { setRoutineStatus(block.id, null); setRoutinePartialBlockId(null) }}>Reset status</button>}
              </div>
            </article>)}
          </div>
          <div className="routine-logic-note"><Info size={15}/><span>Past blocks without a saved status are automatically shown as missed after their scheduled end time. You can still correct the status later if you forgot to mark it.</span></div>
        </section>

        <div className="routine-chart-grid">
          <section className="surface routine-week-chart">
            <div className="section-heading"><div><h3>Weekly follow-through</h3><p>Completed and partial blocks for the selected week</p></div></div>
            <div className="routine-bars">
              {routineWeek.map(date => {
                const blocks = getRoutineBlocks(date)
                const summary = getRoutineSummary(date, blocks, data.routineLogs?.[date] || {}, routineStartDate, today)
                const score = summary.score
                return <button key={date} className={'routine-bar-day ' + (date === routineDate ? 'active' : '')} onClick={() => selectRoutineDate(date)} title={date + ': ' + (score === null ? 'No score yet' : score + '%')}>
                  <div className="routine-bar-track"><i style={{ height: (score === null ? 0 : Math.max(3, score)) + '%' }}/></div>
                  <b>{score === null ? '—' : score + '%'}</b>
                  <span>{new Date(date + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                </button>
              })}
            </div>
          </section>

          <section className="surface routine-calendar-panel">
            <div className="section-heading">
              <div><h3>Monthly consistency</h3><p>Calendar heatmap of your daily follow-through</p></div>
              <div className="routine-month-actions">
                <button className="icon-button" onClick={() => setRoutineCalendarMonth(month => shiftMonth(month, -1))} aria-label="Previous month"><ChevronLeft size={15}/></button>
                <b>{routineCalendarLabel}</b>
                <button className="icon-button" onClick={() => setRoutineCalendarMonth(month => shiftMonth(month, 1))} aria-label="Next month"><ChevronRight size={15}/></button>
              </div>
            </div>
            <div className="routine-calendar-grid">
              {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => <span className="routine-calendar-weekday" key={day}>{day}</span>)}
              {routineCalendarCells.map((date, index) => {
                if (!date) return <span className="routine-calendar-empty" key={'blank-' + index}/>
                const summary = getRoutineSummary(date, getRoutineBlocks(date), data.routineLogs?.[date] || {}, routineStartDate, today)
                const heat = summary.score === null ? 'none' : summary.score >= 80 ? 'high' : summary.score >= 50 ? 'medium' : summary.score > 0 ? 'low' : 'zero'
                return <button key={date} className={'routine-calendar-day heat-' + heat + (date === routineDate ? ' selected' : '') + (date === today ? ' today' : '')} onClick={() => selectRoutineDate(date)} title={date + ': ' + (summary.score === null ? 'No data' : summary.score + '%')}>
                  {Number(date.slice(-2))}
                </button>
              })}
            </div>
            <div className="routine-calendar-legend"><span><i className="heat-zero"/>Missed / 0%</span><span><i className="heat-low"/>1–49%</span><span><i className="heat-medium"/>50–79%</span><span><i className="heat-high"/>80–100%</span><span><i className="heat-none"/>No data</span></div>
          </section>
        </div>

        <section className="routine-guidance">
          <div><Info size={16}/><span><b>How the score works:</b> Done = 100%, Partial = your chosen 1–99%, Missed = 0%. The daily score is the average of the percentage earned across all blocks due or marked. Rest and sleep are never included.</span></div>
          <p><b>Timetable note:</b> Your PDF lists sleep as 11 PM–3 AM in the header, but its footer recommends 11 PM–5 AM. This tracker leaves sleep out of the score so that discrepancy does not distort your daily progress.</p>
        </section>
      </div>}
      {page === 'Analytics' && <div className="page-content"><section className="stats-grid"><StatCard icon={Clock3} label="TOTAL FOCUS TIME" value={durationLabel(totalMinutes)} detail="Across recorded sessions" tone="blue" /><StatCard icon={CheckCircle2} label="COMPLETED TASKS" value={completedCount} detail="Across all projects" tone="green" /><StatCard icon={Flame} label="CURRENT STREAK" value={streak + ' days'} detail="Consecutive active days" tone="orange" /><StatCard icon={Target} label="DAILY GOAL" value={(data.goal || 4) + 'h'} detail="Your daily target" tone="purple" /></section><div className="overview-grid analytics-grid"><section className="surface activity-panel"><div className="section-heading"><div><h3>Weekly study report</h3><p>Minutes focused each day</p></div></div><div className="weekly-chart analytics-chart">{last7.map((d, i) => <div className="chart-day" key={d.date}><div className="chart-bar-track"><div className={'chart-bar ' + (i === 6 ? 'current' : '')} style={{ height: Math.max(3, d.value / maxDay * 100) + '%' }} /><small>{d.value}m</small></div><small>{d.label}</small></div>)}</div></section><section className="surface project-investment-card">
          <div className="section-heading project-investment-heading">
            <div><h3>Time invested by project</h3><p>Focus sessions assigned to each project</p></div>
            <select aria-label="Project time range" value={projectTimeRange} onChange={e => setProjectTimeRange(e.target.value)}>
              <option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All time</option>
            </select>
          </div>
          <div className="project-investment-summary"><strong>{durationLabel(projectTimeTotal)}</strong><span>total focus time</span><i /> <b>{projectTimeStats.length}</b><span>projects with recorded time</span></div>
          {projectTimeStats.length ? <div className="project-investment-chart" aria-label="Focus time invested by project">
            {projectTimeStats.map(project => <div className="project-investment-row" key={project.id}>
              <div className="project-investment-label"><span><i style={{ background: project.color }} />{project.name}</span><b>{durationLabel(project.minutes)}</b></div>
              <div className="project-investment-track"><i style={{ width: (project.minutes / maxProjectMinutes * 100) + '%', background: project.color }} /></div>
              <small>{Math.round(project.minutes / projectTimeTotal * 100)}% of tracked focus time</small>
            </div>)}
          </div> : <div className="project-investment-empty"><Clock3 size={24}/><b>No project time recorded in this period</b><span>Start a Focus session, select a task linked to a project, then save the session. Your time will appear here.</span><button className="button button-outline" onClick={() => setPageTo('Focus')}>Open Focus timer</button></div>}
        </section></div></div>}
      {page === 'Settings' && <div className="page-content"><section className="surface settings-card">
        <div className="section-heading"><div><h3>Study preferences</h3><p>Set up the workspace around your goals.</p></div></div>
        <section className="github-storage-card">
          <div className="github-storage-head">
            <div className="github-storage-icon"><Cloud size={19}/></div>
            <div><h3>GitHub database connection</h3><p>Projects, tasks, notes and focus sessions are stored in your private data repository.</p></div>
            <span className={'github-storage-badge ' + (syncStatus === 'saved' ? 'connected' : '')}>{syncStatus === 'saved' ? 'Connected' : syncStatus === 'syncing' ? 'Syncing' : syncStatus === 'error' ? 'Needs attention' : syncStatus === 'loading' || syncStatus === 'checking' ? 'Connecting' : 'Not connected'}</span>
          </div>
          <div className="github-storage-files"><span><FileText size={14}/> studyflow-data.json <b>Full database</b></span><span><BookOpen size={14}/> README.md <b>Project focus log</b></span></div>
          <label className="github-token-field">Fine-grained GitHub token
            <input type="password" autoComplete="off" value={githubTokenDraft} onChange={e => setGithubTokenDraft(e.target.value)} placeholder={githubToken ? 'Connected for this browser tab; paste a replacement if needed' : 'Paste your GitHub token here (do not share it in chat)'} />
          </label>
          <div className="github-storage-actions">
            <button className="button button-primary" disabled={syncStatus === 'checking' || syncStatus === 'loading'} onClick={connectGitHub}>{githubToken ? 'Reconnect / update token' : 'Connect GitHub'}</button>
            <button className="button button-outline" disabled={!githubReady || syncStatus === 'syncing'} onClick={syncNow}><RefreshCw size={14}/> Sync now</button>
            {githubToken && <button className="button button-danger" onClick={disconnectGitHub}>Disconnect</button>}
          </div>
          <p className="github-token-help">First create a <a href="https://github.com/new" target="_blank" rel="noreferrer">private repository</a> named <b>study-tracker-data</b> and tick Add a README. Then create a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Fine-grained personal access token</a> for only <b>KavanKumarpatel/study-tracker-data</b>. Select that private repository and grant <b>Contents: Read and write</b>; Metadata read-only is the default. Do not grant access to other repositories. The token stays in this browser tab's session storage and is never committed to GitHub.</p>
          {syncMessage && <p className={'github-sync-message ' + (syncStatus === 'error' ? 'error' : '')}>{syncMessage}{lastSyncedAt && syncStatus === 'saved' ? ' Last saved: ' + new Date(lastSyncedAt).toLocaleTimeString() : ''}</p>}
        </section>
        <div className="setting-row"><div><b>Daily focus goal</b><small>How many hours do you want to study each day?</small></div><select value={data.goal || 4} onChange={e => setData(d => ({ ...d, goal: Number(e.target.value) }))}>{[1,2,3,4,5,6,7,8,10,12].map(n => <option key={n} value={n}>{n} hours</option>)}</select></div>
        <div className="setting-row"><div><b>Next exam date</b><small>Used by the dashboard countdown.</small></div><input type="date" value={data.examDate || SEED.examDate} onChange={e => setData(d => ({ ...d, examDate: e.target.value }))} /></div>
        <div className="setting-row"><div><b>Appearance</b><small>Switch between dark and light workspace.</small></div><button className="button button-outline" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Dark mode' : 'Light mode'}</button></div>
        <section className="theme-customizer">
          <div className="theme-customizer-heading">
            <div><span className="theme-kicker">PERSONALIZE WORKSPACE</span><h3>Theme Customizer</h3><p>Choose your colors, review the preview, then select Apply Theme. Unapplied edits will not change your workspace.</p></div>
            <button className="button button-outline theme-reset" onClick={resetThemeColors}>Reset {theme} colors</button>
          </div>
          <div className="theme-mode-note"><span className={'theme-mode-dot ' + theme} /> Editing <b>{theme === 'dark' ? 'Dark theme' : 'Google-style Light theme'}</b>. Each mode keeps its own color settings.</div>
          <div className="theme-presets">
            {Object.entries(THEME_PRESETS[theme]).map(([name, preset]) => <button key={name} className={'theme-preset ' + (THEME_COLOR_FIELDS.every(([key]) => draftThemeColors[key] === preset[key]) ? 'selected' : '')} onClick={() => applyThemePreset(name)}>
              <span className="theme-preset-swatches"><i style={{ background: preset.primary }} /><i style={{ background: preset.secondary }} /><i style={{ background: preset.background }} /><i style={{ background: preset.surface }} /></span><b>{name}</b>
            </button>)}
          </div>
          <div className="theme-color-grid">
            {THEME_COLOR_FIELDS.map(([key, label, help]) => <label className="theme-color-field" key={key}>
              <span className="theme-color-copy"><b>{label}</b><small>{help}</small></span>
              <span className="theme-color-control"><input aria-label={label} type="color" value={draftThemeColors[key]} onChange={e => changeThemeColor(key, e.target.value)} /><code>{draftThemeColors[key].toUpperCase()}</code></span>
            </label>)}
          </div>
          <div className="theme-preview" style={{ background: draftThemeColors.surfaceAlt, borderColor: draftThemeColors.border }}>
            <div className="theme-preview-copy"><span style={{ color: draftThemeColors.accent }}>PALETTE PREVIEW</span><b style={{ color: draftThemeColors.text }}>Your StudyFlow colors</b><small style={{ color: draftThemeColors.muted }}>The workspace changes only after Apply Theme.</small></div>
            <div className="theme-preview-samples"><button className="theme-preview-primary" style={{ background: draftThemeColors.primary }}>Primary</button><button className="theme-preview-secondary" style={{ background: draftThemeColors.secondary }}>Secondary</button><span className="theme-preview-chip" style={{ color: draftThemeColors.accent, background: draftThemeColors.surface }}>Accent</span></div>
          </div>
          <div className="theme-apply-row">
            <span className="theme-apply-status">{themeApplyMessage || (themeIsDirty ? 'You have unapplied color changes.' : 'Your current theme is saved.')}</span>
            <div className="theme-apply-actions">
              <button className="button button-outline" onClick={discardThemeDraft} disabled={!themeIsDirty}>Discard</button>
              <button className="button button-primary theme-apply-button" onClick={applyThemeChanges} disabled={!themeIsDirty}><Check size={15}/> Apply Theme</button>
            </div>
          </div>
        </section>
        <div className="setting-row"><div><b>Study data</b><small>Clear all projects, tasks, notes and sessions from the GitHub JSON database.</small></div><button className="button button-danger" onClick={() => { if (window.confirm('Clear all tasks, projects, notes and study sessions from GitHub?')) { setData({ ...SEED, projects: DEFAULT_PROJECTS, sessions: [], tasks: [], notes: [] }); setNotice('Workspace database cleared. GitHub will be updated automatically.') } }}>Clear workspace</button></div>
        <div className="privacy-callout"><CheckCircle2 size={16} /> GitHub is the permanent database. Browser storage is used only for one-time migration and the short-lived session token.</div>
      </section></div>}
      <footer className="app-footer">StudyFlow <span>·</span> Consistency over intensity</footer>
    </main>

    {timerSessionActive && <aside className="floating-focus-timer" aria-label="Persistent focus timer" aria-live="polite">
      <div className="floating-focus-heading">
        <span className={'floating-focus-icon ' + (running ? 'is-running' : '')}><Timer size={17}/></span>
        <div className="floating-focus-status">
          <small>{timeLeft === 0 ? 'SESSION COMPLETE' : running ? 'FOCUS SESSION RUNNING' : 'FOCUS SESSION PAUSED'}</small>
          <b>{timerMode}</b>
        </div>
        <strong className="floating-focus-clock">{fmtTime(timeLeft)}</strong>
      </div>
      <div className="floating-focus-progress"><i style={{width: (Math.max(0, Math.min(100, (1 - timeLeft / ((timerMode === 'Focus' ? 25 : timerMode === 'Short break' ? 5 : 15) * 60)) * 100))) + '%'}}/></div>
      <div className="floating-focus-context">
        <b>{selectedTask?.title || 'General study session'}</b>
        <span>{(selectedTask ? projectById(selectedTask.projectId)?.name : activeProject?.name) || 'No project selected'}</span>
      </div>
      <div className="floating-focus-actions">
        {timeLeft > 0 && <button type="button" className="floating-focus-toggle" onClick={toggleFocusTimer}>{running ? <Pause size={14}/> : <Play size={14}/>} {running ? 'Pause' : 'Resume'}</button>}
        {timeLeft === 0 && <button type="button" className="floating-focus-save" onClick={saveFocusSession}><Check size={14}/> Save session</button>}
        <button type="button" className="floating-focus-open" onClick={() => setPageTo('Focus')}><ArrowUpRight size={14}/> Open timer</button>
      </div>
    </aside>}

    {modal === 'task' && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setModal(null)}><section className="modal-card"><div className="modal-heading"><div><span className="modal-kicker">{editingTaskId ? 'UPDATE TASK' : 'NEW TASK'}</span><h2>{editingTaskId ? 'Edit task' : 'Create a task'}</h2><p>Define the next action, then make time for it.</p></div><IconButton title="Close" onClick={() => setModal(null)}><X size={18} /></IconButton></div><label>Task name<input autoFocus value={taskForm.title} onChange={e => setTaskForm(f => ({ ...f, title: e.target.value }))} onKeyDown={e => e.key === 'Enter' && saveTask()} placeholder="e.g. Complete chapter 4 revision" /></label><label>Project<select value={taskForm.projectId} onChange={e => setTaskForm(f => ({ ...f, projectId: e.target.value }))}>{projects.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label><div className="form-grid"><label>Due date<input type="date" value={taskForm.dueDate} onChange={e => setTaskForm(f => ({ ...f, dueDate: e.target.value }))} /></label><label>Priority<select value={taskForm.priority} onChange={e => setTaskForm(f => ({ ...f, priority: e.target.value }))}>{priorities.map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</select></label></div><div className="form-grid"><label>Estimated minutes<input type="number" min="5" step="5" value={taskForm.minutes} onChange={e => setTaskForm(f => ({ ...f, minutes: e.target.value }))} /></label><label>Subject<select value={taskForm.subject} onChange={e => setTaskForm(f => ({ ...f, subject: e.target.value }))}>{data.subjects.map(s => <option key={s}>{s}</option>)}</select></label></div><label>Notes / description<textarea rows="3" value={taskForm.details} onChange={e => setTaskForm(f => ({ ...f, details: e.target.value }))} placeholder="Add context, links or what you need to remember..." /></label><label>Subtasks <small>(one item per line)</small><textarea rows="3" value={taskForm.subtasks} onChange={e => setTaskForm(f => ({ ...f, subtasks: e.target.value }))} placeholder={'Read the topic\\nMake short notes\\nSolve 10 questions'} /></label><div className="modal-footer"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={saveTask}><Check size={16} />{editingTaskId ? 'Save changes' : 'Create task'}</button></div></section></div>}
    {modal === 'project' && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setModal(null)}><section className="modal-card"><div className="modal-heading"><div><span className="modal-kicker">{editingProjectId ? 'PROJECT SETTINGS' : 'NEW PROJECT'}</span><h2>{editingProjectId ? 'Edit project' : 'Create a project'}</h2><p>Give a goal its own space and task list.</p></div><IconButton title="Close" onClick={() => setModal(null)}><X size={18} /></IconButton></div><label>Project name<input autoFocus value={projectForm.name} onChange={e => setProjectForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. GPSC preparation" /></label><label>Description<input value={projectForm.description} onChange={e => setProjectForm(f => ({ ...f, description: e.target.value }))} placeholder="What do you want to achieve?" /></label><label>Project color<div className="color-picker">{['#8b83f6','#4f9be8','#49b99a','#e2a45e','#e57d9e','#67b6bd','#9aacc0'].map(c => <button key={c} className={projectForm.color === c ? 'chosen' : ''} style={{ background: c }} onClick={() => setProjectForm(f => ({ ...f, color: c }))} aria-label={'Choose ' + c} />)}</div></label><div className="modal-footer">{editingProjectId && editingProjectId !== 'inbox' && <button className="button button-danger" onClick={() => deleteProject(projects.find(p => p.id === editingProjectId))}><Trash2 size={15} /> Delete</button>}<span /><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={saveProject}><Check size={16} />Save project</button></div></section></div>}
  </div>
}
