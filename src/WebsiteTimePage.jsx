import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Activity, Clock3, CalendarDays, RefreshCw, ShieldCheck, Globe2, Pause, Play, Download, ExternalLink, Info } from 'lucide-react'

const dateKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
const todayKey = () => dateKey(new Date())
const duration = seconds => {
  const value = Math.max(0, Number(seconds) || 0)
  if (value < 60) return Math.round(value) + 's'
  const mins = Math.floor(value / 60)
  if (mins < 60) return mins + 'm'
  return Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm'
}
const formatDate = key => {
  const date = new Date(key + 'T12:00:00')
  return { date: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), weekday: date.toLocaleDateString('en-IN', { weekday: 'long' }) }
}
const sumSites = sites => Object.values(sites || {}).reduce((sum, seconds) => sum + (Number(seconds) || 0), 0)

export default function WebsiteTimePage({ activity = {}, onImportActivity }) {
  const [extensionStatus, setExtensionStatus] = useState('checking')
  const [trackingEnabled, setTrackingEnabled] = useState(true)
  const [lastSync, setLastSync] = useState('')
  const onImportRef = useRef(onImportActivity)
  useEffect(() => { onImportRef.current = onImportActivity }, [onImportActivity])

  const requestBrowserData = useCallback(() => {
    setExtensionStatus('checking')
    window.postMessage({ source: 'STUDYFLOW_APP', type: 'REQUEST_BROWSER_TIME' }, window.location.origin)
    window.setTimeout(() => setExtensionStatus(current => current === 'checking' ? 'not-detected' : current), 1200)
  }, [])

  useEffect(() => {
    const receive = event => {
      if (event.source !== window || event.origin !== window.location.origin) return
      const message = event.data
      if (message?.source !== 'STUDYFLOW_EXTENSION' || message?.type !== 'BROWSER_TIME_DATA') return
      const payload = message.payload || {}
      if (!payload.connected) {
        setExtensionStatus('not-detected')
        return
      }
      setExtensionStatus('connected')
      setTrackingEnabled(payload.enabled !== false)
      setLastSync(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
      if (payload.daily && typeof payload.daily === 'object') onImportRef.current?.(payload.daily)
    }
    window.addEventListener('message', receive)
    window.addEventListener('focus', requestBrowserData)
    requestBrowserData()
    return () => {
      window.removeEventListener('message', receive)
      window.removeEventListener('focus', requestBrowserData)
    }
  }, [requestBrowserData])

  const setTracking = () => {
    window.postMessage({ source: 'STUDYFLOW_APP', type: 'SET_BROWSER_TRACKING_ENABLED', enabled: !trackingEnabled }, window.location.origin)
  }

  const today = todayKey()
  const todaySites = activity[today] || {}
  const todaySeconds = sumSites(todaySites)
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const d = new Date()
    d.setDate(d.getDate() - 6 + index)
    const key = dateKey(d)
    const sites = activity[key] || {}
    return { key, label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(d), seconds: sumSites(sites) }
  }), [activity])
  const weekTotal = weekDays.reduce((sum, day) => sum + day.seconds, 0)
  const domainTotals = useMemo(() => {
    const totals = {}
    Object.values(activity).forEach(day => Object.entries(day || {}).forEach(([host, seconds]) => {
      totals[host] = (totals[host] || 0) + (Number(seconds) || 0)
    }))
    return Object.entries(totals).map(([host, seconds]) => ({ host, seconds })).sort((a, b) => b.seconds - a.seconds)
  }, [activity])
  const total = domainTotals.reduce((sum, site) => sum + site.seconds, 0)
  const peak = Math.max(60, ...weekDays.map(day => day.seconds), ...domainTotals.map(site => site.seconds))
  const dailyHistory = Object.entries(activity).map(([key, sites]) => ({ key, sites, seconds: sumSites(sites), ...formatDate(key) })).filter(item => item.seconds > 0).sort((a, b) => b.key.localeCompare(a.key))
  const trackedSitesToday = Object.keys(todaySites).length
  const downloadUrl = 'https://github.com/KavanKumarpatel/study-tracker/archive/refs/heads/main.zip'

  return <div className="page-content browser-time-page">
    <div className="browser-time-toolbar">
      <div><span className="browser-time-eyebrow"><Globe2 size={14}/> BROWSER ACTIVITY</span><h2>Time across your websites</h2><p>See how much active time you spend on each website in your browser.</p></div>
      <div className="browser-time-actions">
        <span className={'browser-extension-status ' + (extensionStatus === 'connected' ? 'connected' : extensionStatus === 'checking' ? 'checking' : '')}><i />{extensionStatus === 'connected' ? 'Extension connected' : extensionStatus === 'checking' ? 'Checking extension…' : 'Extension not detected'}</span>
        <button className="button button-outline" onClick={requestBrowserData}><RefreshCw size={14}/> Refresh</button>
      </div>
    </div>

    <section className="time-summary-grid browser-time-summary">
      <div className="stat-card"><div className="stat-icon cyan"><Activity size={18}/></div><span className="stat-label">ACTIVE TODAY</span><strong>{duration(todaySeconds)}</strong><small>{trackedSitesToday} websites used today</small></div>
      <div className="stat-card"><div className="stat-icon blue"><CalendarDays size={18}/></div><span className="stat-label">LAST 7 DAYS</span><strong>{duration(weekTotal)}</strong><small>Across all tracked websites</small></div>
      <div className="stat-card"><div className="stat-icon purple"><Clock3 size={18}/></div><span className="stat-label">ALL-TIME BROWSER TIME</span><strong>{duration(total)}</strong><small>{domainTotals.length} websites recorded</small></div>
    </section>

    <section className="surface browser-week-report">
      <div className="section-heading"><div><h3>Daily browsing activity</h3><p>Active browser time across all websites, by day</p></div><span className="small-tag">LAST 7 DAYS</span></div>
      <div className="browser-week-bars">{weekDays.map((day, index) => <div className="browser-week-column" key={day.key}>
        <div className="browser-week-track"><span style={{ height: Math.max(day.seconds ? 4 : 0, day.seconds / peak * 100) + '%' }} title={duration(day.seconds)} /></div>
        <b>{duration(day.seconds)}</b><small>{day.label}</small>
      </div>)}</div>
    </section>

    <section className="surface browser-site-report">
      <div className="section-heading"><div><h3>Time by website</h3><p>Ranked by total active time since tracking began</p></div><span className="small-tag">{domainTotals.length} SITES</span></div>
      {domainTotals.length ? <div className="browser-site-list">{domainTotals.slice(0, 20).map(site => <div className="browser-site-row" key={site.host}>
        <div className="browser-site-name"><span className="browser-site-favicon">{site.host.slice(0,1).toUpperCase()}</span><b>{site.host}</b></div>
        <div className="browser-site-track"><i style={{ width: (site.seconds / Math.max(1, domainTotals[0].seconds) * 100) + '%' }} /></div>
        <strong>{duration(site.seconds)}</strong>
      </div>)}</div> : <div className="browser-time-empty"><Globe2 size={25}/><b>No websites recorded yet</b><span>Install the StudyFlow browser extension, browse a few websites in Edge, and return here to refresh.</span></div>}
    </section>

    <section className="surface browser-history-report">
      <div className="section-heading"><div><h3>Daily website history</h3><p>Exact date-wise totals and the websites used on each day</p></div></div>
      {dailyHistory.length ? <div className="browser-history-list">{dailyHistory.map(day => <article className="browser-history-day" key={day.key}>
        <div className="browser-history-date"><b>{day.date}</b><span>{day.weekday}{day.key === today ? ' · Today' : ''}</span><strong>{duration(day.seconds)}</strong></div>
        <div className="browser-history-sites">{Object.entries(day.sites).sort((a,b)=>b[1]-a[1]).map(([host,seconds])=><span key={host}>{host} <b>{duration(seconds)}</b></span>)}</div>
      </article>)}</div> : <p className="browser-history-empty">Your date-wise browsing history will appear here after the extension records activity.</p>}
    </section>

    <section className="surface browser-extension-setup">
      <div className="browser-setup-heading"><div className="browser-setup-icon"><Download size={18}/></div><div><span className="browser-time-eyebrow">ONE-TIME SETUP</span><h3>Connect your Microsoft Edge browser</h3><p>The StudyFlow website cannot see other tabs by itself. This small companion extension does the browser-level tracking.</p></div></div>
      <div className="browser-setup-steps">
        <div><b>1</b><span>Download and extract the StudyFlow repository ZIP.</span><a href={downloadUrl} target="_blank" rel="noreferrer">Download ZIP <ExternalLink size={12}/></a></div>
        <div><b>2</b><span>Open <code>edge://extensions</code> and turn on <b>Developer mode</b>.</span></div>
        <div><b>3</b><span>Select <b>Load unpacked</b> and choose the extracted <code>study-tracker/browser-extension</code> folder.</span></div>
        <div><b>4</b><span>Return to this page and press <b>Refresh</b>. The extension will start sending website totals to StudyFlow.</span></div>
      </div>
      <div className="browser-extension-controls">
        <div className="browser-extension-toggle-copy"><b>Browser website tracking</b><span>{trackingEnabled ? 'Recording the active website when Edge is focused and your computer is not idle.' : 'Paused. No new browser time is being recorded.'}</span></div>
        <button className={'toggle-switch ' + (trackingEnabled ? 'enabled' : '')} onClick={setTracking} disabled={extensionStatus !== 'connected'} aria-label="Toggle browser website tracking"><i/></button>
        <strong>{extensionStatus === 'connected' ? (trackingEnabled ? 'On' : 'Paused') : 'Not connected'}</strong>
      </div>
      <div className="browser-privacy-note"><ShieldCheck size={17}/><span><b>Privacy:</b> the extension stores website hostnames and active seconds only. It does not save full URLs, page titles, page content, passwords or form data. Tracking works for foreground browser tabs, not other desktop apps.</span></div>
      <p className="browser-last-sync">{lastSync ? 'Last synced from browser: ' + lastSync + '. ' : ''}When GitHub database sync is connected, imported browsing totals are also saved in your private StudyFlow database.</p>
    </section>
  </div>
}
