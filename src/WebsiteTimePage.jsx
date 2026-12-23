import React, { useEffect, useRef } from 'react'
import { Activity, Clock3, CalendarDays, Eye, EyeOff, MousePointer2, ShieldCheck, Globe2, TrendingUp } from 'lucide-react'

const dateKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
const todayKey = () => dateKey(new Date())
const duration = seconds => {
  const mins = Math.floor(Math.max(0, Number(seconds) || 0) / 60)
  if (mins < 60) return mins + 'm'
  return Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm'
}
const formatDate = key => {
  const date = new Date(key + 'T12:00:00')
  return {
    date: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    weekday: date.toLocaleDateString('en-IN', { weekday: 'long' })
  }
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
  const activityEntries = Object.entries(activity)
    .map(([key, seconds]) => ({ key, seconds: Math.max(0, Number(seconds) || 0), ...formatDate(key) }))
    .filter(day => day.seconds > 0)
    .sort((a, b) => b.key.localeCompare(a.key))
  const total = activityEntries.reduce((sum, day) => sum + day.seconds, 0)
  const max = Math.max(60, ...days.map(day => day.seconds))
  const peakSeconds = Math.max(0, ...activityEntries.map(day => day.seconds))
  const averageSeconds = activityEntries.length ? Math.round(total / activityEntries.length) : 0

  return <div className="page-content website-time-page">
    <section className="time-summary-grid">
      <div className="stat-card"><div className="stat-icon cyan"><Activity size={18} /></div><span className="stat-label">ACTIVE TODAY</span><strong>{duration(todaySeconds)}</strong><small>Time spent on StudyFlow today</small></div>
      <div className="stat-card"><div className="stat-icon blue"><CalendarDays size={18} /></div><span className="stat-label">LAST 7 DAYS</span><strong>{duration(weekTotal)}</strong><small>StudyFlow usage this week</small></div>
      <div className="stat-card"><div className="stat-icon purple"><Clock3 size={18} /></div><span className="stat-label">ALL-TIME ON THIS SITE</span><strong>{duration(total)}</strong><small>Across {activityEntries.length} active days</small></div>
    </section>

    <section className="surface time-report">
      <div className="section-heading"><div><h3>StudyFlow usage — last 7 days</h3><p>How much active time you spent on this website each day</p></div><span className="small-tag">THIS WEBSITE</span></div>
      <div className="time-bars">{days.map((day, index) => <div className="time-bar-column" key={day.key}><div className="time-bar-track"><div className={'time-bar ' + (index === 6 ? 'today' : '')} style={{ height: Math.max(3, day.seconds / max * 100) + '%' }} title={duration(day.seconds)} /><small>{duration(day.seconds)}</small></div><span>{day.label}</span></div>)}</div>
    </section>

    <section className="surface daily-activity-detail">
      <div className="daily-activity-heading">
        <div><div className="daily-activity-kicker"><Globe2 size={14} /> WEBSITE TIME DETAILS</div><h3>Daily time spent on StudyFlow</h3><p>Complete date-wise history saved in your StudyFlow database.</p></div>
        <div className="daily-activity-count"><strong>{activityEntries.length}</strong><span>active days</span></div>
      </div>
      <div className="daily-activity-summary">
        <div><span>Total tracked time</span><b>{duration(total)}</b></div>
        <div><span>Daily average</span><b>{duration(averageSeconds)}</b></div>
        <div><span>Most active day</span><b>{duration(peakSeconds)}</b></div>
      </div>
      {activityEntries.length ? <div className="daily-activity-list">
        {activityEntries.map(day => {
          const percent = peakSeconds ? day.seconds / peakSeconds * 100 : 0
          return <div className="daily-activity-row" key={day.key}>
            <div className="daily-activity-date"><b>{day.date}</b><span>{day.weekday}{day.key === today ? ' · Today' : ''}</span></div>
            <div className="daily-activity-meter" aria-label={Math.round(percent) + '% of your busiest day'}><i style={{ width: Math.max(2, percent) + '%' }} /></div>
            <strong className="daily-activity-duration">{duration(day.seconds)}</strong>
          </div>
        })}
      </div> : <div className="daily-activity-empty"><Clock3 size={22} /><b>No website time recorded yet</b><span>Keep StudyFlow open and active. Daily time will appear here after tracking starts.</span></div>}
      <div className="tracked-site-label"><Globe2 size={14} /><span><b>Website being tracked:</b> StudyFlow (this app tab)</span></div>
    </section>

    <section className="surface tracking-info">
      <div className="tracking-info-icon"><MousePointer2 size={19} /></div>
      <div className="tracking-info-copy"><h3>How tracking works</h3><p>StudyFlow counts time while this app tab is visible and you have interacted within the last two minutes. It records active time in one-minute increments and pauses when you switch tabs or stay idle. It does not track other websites, browser tabs or desktop applications. Time is saved in studyflow-data.json and summarised in README.md when your private GitHub database is connected.</p><div className="tracking-toggle"><span>{enabled ? <Eye size={14} /> : <EyeOff size={14} />} Website tracking</span><button className={'toggle-switch ' + (enabled ? 'enabled' : '')} onClick={onToggle} aria-label="Toggle website time tracking"><i /></button><b>{enabled ? 'On' : 'Paused'}</b></div></div>
      <div className="tracking-privacy"><ShieldCheck size={17} /><span>Private<br />GitHub data</span></div>
    </section>
    <p className="time-footnote">A GitHub connection is required to keep this history after refresh and sync it across devices. Tracking is limited to StudyFlow itself; it is not a browser-wide website monitor.</p>
  </div>
}
