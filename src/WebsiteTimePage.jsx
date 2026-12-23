import React, { useEffect, useRef, useState } from 'react'
import { Activity, Clock3, CalendarDays, Eye, EyeOff, MousePointer2, ShieldCheck } from 'lucide-react'

const dateKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
const todayKey = () => dateKey(new Date())
const duration = seconds => {
  const mins = Math.floor(Math.max(0, Number(seconds) || 0) / 60)
  if (mins < 60) return mins + 'm'
  return Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm'
}

export function WebsiteTimeTracker({ enabled = true, onTick }) {
  const lastInteraction = useRef(Date.now())
  const callback = useRef(onTick)
  useEffect(() => { callback.current = onTick }, [onTick])
  useEffect(() => {
    if (!enabled) return
    const interact = () => { lastInteraction.current = Date.now() }
    const events = ['pointerdown', 'keydown', 'mousemove', 'scroll', 'touchstart']
    events.forEach(event => window.addEventListener(event, interact, { passive: true }))
    document.addEventListener('visibilitychange', interact)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastInteraction.current < 120000) {
        callback.current?.({ date: todayKey(), seconds: 60 })
      }
    }, 60000)
    return () => {
      window.clearInterval(timer)
      events.forEach(event => window.removeEventListener(event, interact))
      document.removeEventListener('visibilitychange', interact)
    }
  }, [enabled])
  return null
}

export default function WebsiteTimePage({ activity = {}, enabled = true, onToggle }) {
  const today = todayKey()
  const todaySeconds = activity[today] || 0
  const days = Array.from({ length: 7 }, (_, index) => {
    const d = new Date()
    d.setDate(d.getDate() - 6 + index)
    const key = dateKey(d)
    return { key, label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(d), seconds: activity[key] || 0 }
  })
  const weekTotal = days.reduce((sum, day) => sum + day.seconds, 0)
  const total = Object.values(activity).reduce((sum, value) => sum + Number(value || 0), 0)
  const max = Math.max(60, ...days.map(day => day.seconds))

  return <div className="page-content website-time-page">
    <section className="time-summary-grid">
      <div className="stat-card"><div className="stat-icon cyan"><Activity size={18} /></div><span className="stat-label">ACTIVE TODAY</span><strong>{duration(todaySeconds)}</strong><small>Visible, recently active tab time</small></div>
      <div className="stat-card"><div className="stat-icon blue"><CalendarDays size={18} /></div><span className="stat-label">LAST 7 DAYS</span><strong>{duration(weekTotal)}</strong><small>Activity this week</small></div>
      <div className="stat-card"><div className="stat-icon purple"><Clock3 size={18} /></div><span className="stat-label">ALL-TIME TRACKED</span><strong>{duration(total)}</strong><small>Saved in GitHub JSON database</small></div>
    </section>
    <section className="surface time-report">
      <div className="section-heading"><div><h3>Website activity</h3><p>Your StudyFlow active time over the last seven days</p></div><span className="small-tag">GITHUB DATABASE</span></div>
      <div className="time-bars">{days.map((day, index) => <div className="time-bar-column" key={day.key}><div className="time-bar-track"><div className={'time-bar ' + (index === 6 ? 'today' : '')} style={{ height: Math.max(3, day.seconds / max * 100) + '%' }} title={duration(day.seconds)} /><small>{duration(day.seconds)}</small></div><span>{day.label}</span></div>)}</div>
    </section>
    <section className="surface tracking-info">
      <div className="tracking-info-icon"><MousePointer2 size={19} /></div>
      <div className="tracking-info-copy"><h3>How tracking works</h3><p>StudyFlow counts time while this tab is visible and there has been mouse, keyboard, touch or scroll activity in the last two minutes. It pauses when you switch tabs or stay idle. It does not monitor other websites, browser tabs or desktop applications. Activity is saved to studyflow-data.json and summarised in README.md.</p><div className="tracking-toggle"><span>{enabled ? <Eye size={14} /> : <EyeOff size={14} />} Website tracking</span><button className={'toggle-switch ' + (enabled ? 'enabled' : '')} onClick={onToggle} aria-label="Toggle website time tracking"><i /></button><b>{enabled ? 'On' : 'Paused'}</b></div></div>
      <div className="tracking-privacy"><ShieldCheck size={17} /><span>Stored in<br />GitHub JSON</span></div>
    </section>
    <p className="time-footnote">Active time is estimated in one-minute increments. A GitHub connection is required to persist it across reloads and devices.</p>
  </div>
}
