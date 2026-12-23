import React, { useEffect, useRef, useState } from 'react'
import { Activity, Clock3, CalendarDays, Eye, EyeOff, MousePointer2, ShieldCheck } from 'lucide-react'

const STORAGE = 'studyflow-site-activity'
const ENABLED_KEY = 'studyflow-site-tracking-enabled'
const todayKey = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
const duration = seconds => {
  const mins = Math.floor(seconds / 60)
  if (mins < 60) return mins + 'm'
  const hours = Math.floor(mins / 60)
  return hours + 'h ' + (mins % 60) + 'm'
}
function loadActivity() {
  try { return JSON.parse(localStorage.getItem(STORAGE) || '{}') } catch { return {} }
}
function trackingEnabled() {
  return localStorage.getItem(ENABLED_KEY) !== 'false'
}

export function WebsiteTimeTracker() {
  const [enabled, setEnabled] = useState(trackingEnabled)
  const lastInteraction = useRef(Date.now())

  useEffect(() => {
    const toggle = () => setEnabled(trackingEnabled())
    window.addEventListener('studyflow-tracking-toggle', toggle)
    return () => window.removeEventListener('studyflow-tracking-toggle', toggle)
  }, [])
  useEffect(() => {
    if (!enabled) return
    const interact = () => { lastInteraction.current = Date.now() }
    const events = ['pointerdown', 'keydown', 'mousemove', 'scroll', 'touchstart']
    events.forEach(event => window.addEventListener(event, interact, { passive: true }))
    document.addEventListener('visibilitychange', interact)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastInteraction.current < 120000) {
        const key = todayKey()
        const current = loadActivity()
        const updated = { ...current, [key]: (current[key] || 0) + 15 }
        localStorage.setItem(STORAGE, JSON.stringify(updated))
        window.dispatchEvent(new CustomEvent('studyflow-activity-update', { detail: updated }))
      }
    }, 15000)
    return () => {
      window.clearInterval(timer)
      events.forEach(event => window.removeEventListener(event, interact))
      document.removeEventListener('visibilitychange', interact)
    }
  }, [enabled])
  return null
}

export default function WebsiteTimePage() {
  const [activity, setActivity] = useState(loadActivity)
  const [enabled, setEnabled] = useState(trackingEnabled)
  const today = todayKey()
  const todaySeconds = activity[today] || 0
  const days = Array.from({ length: 7 }, (_, index) => {
    const d = new Date()
    d.setDate(d.getDate() - 6 + index)
    const key = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
    return { key, label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(d), seconds: activity[key] || 0 }
  })
  const weekTotal = days.reduce((sum, day) => sum + day.seconds, 0)
  const total = Object.values(activity).reduce((sum, value) => sum + Number(value || 0), 0)
  const max = Math.max(60, ...days.map(day => day.seconds))

  useEffect(() => {
    const updateActivity = event => setActivity(event.detail || loadActivity())
    const updateSetting = () => setEnabled(trackingEnabled())
    window.addEventListener('studyflow-activity-update', updateActivity)
    window.addEventListener('studyflow-tracking-toggle', updateSetting)
    return () => {
      window.removeEventListener('studyflow-activity-update', updateActivity)
      window.removeEventListener('studyflow-tracking-toggle', updateSetting)
    }
  }, [])
  const toggleTracking = () => {
    localStorage.setItem(ENABLED_KEY, enabled ? 'false' : 'true')
    window.dispatchEvent(new Event('studyflow-tracking-toggle'))
    setEnabled(!enabled)
  }

  return <div className="page-content website-time-page">
    <section className="time-summary-grid">
      <div className="stat-card"><div className="stat-icon cyan"><Activity size={18} /></div><span className="stat-label">ACTIVE TODAY</span><strong>{duration(todaySeconds)}</strong><small>Visible, recently active tab time</small></div>
      <div className="stat-card"><div className="stat-icon blue"><CalendarDays size={18} /></div><span className="stat-label">LAST 7 DAYS</span><strong>{duration(weekTotal)}</strong><small>Activity this week</small></div>
      <div className="stat-card"><div className="stat-icon purple"><Clock3 size={18} /></div><span className="stat-label">ALL-TIME TRACKED</span><strong>{duration(total)}</strong><small>On this browser and device</small></div>
    </section>
    <section className="surface time-report">
      <div className="section-heading"><div><h3>Website activity</h3><p>Your StudyFlow active time over the last seven days</p></div><span className="small-tag">LOCAL REPORT</span></div>
      <div className="time-bars">{days.map((day, index) => <div className="time-bar-column" key={day.key}><div className="time-bar-track"><div className={'time-bar ' + (index === 6 ? 'today' : '')} style={{ height: Math.max(3, day.seconds / max * 100) + '%' }} title={duration(day.seconds)} /><small>{duration(day.seconds)}</small></div><span>{day.label}</span></div>)}</div>
    </section>
    <section className="surface tracking-info">
      <div className="tracking-info-icon"><MousePointer2 size={19} /></div>
      <div className="tracking-info-copy"><h3>How tracking works</h3><p>StudyFlow counts time while this tab is visible and there has been mouse, keyboard, touch or scroll activity in the last two minutes. It pauses when you switch tabs or stay idle. It does not monitor other websites, other browser tabs or desktop applications.</p><div className="tracking-toggle"><span>{enabled ? <Eye size={14} /> : <EyeOff size={14} />} Website tracking</span><button className={'toggle-switch ' + (enabled ? 'enabled' : '')} onClick={toggleTracking} aria-label="Toggle website time tracking"><i /></button><b>{enabled ? 'On' : 'Paused'}</b></div></div>
      <div className="tracking-privacy"><ShieldCheck size={17} /><span>Stored locally<br />on this device</span></div>
    </section>
    <p className="time-footnote">This is an estimate of active StudyFlow tab time, not a system-wide screen-time monitor. It is not synchronised to other devices.</p>
  </div>
}
