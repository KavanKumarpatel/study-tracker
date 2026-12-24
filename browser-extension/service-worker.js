const STORAGE_KEY = 'studyflow-browser-tracker'
const ALARM_NAME = 'studyflow-browser-time-minute'
const SELF_HOSTS = new Set(['kavankumarpatel.github.io'])
const DEFAULT_STORE = { enabled: false, daily: {}, runtime: { host: null, eligible: false, lastAt: Date.now() } }

let store = { ...DEFAULT_STORE }
const ready = (async () => {
  const saved = await chrome.storage.local.get(STORAGE_KEY)
  store = { ...DEFAULT_STORE, ...(saved[STORAGE_KEY] || {}) }
  store.daily = store.daily && typeof store.daily === 'object' ? store.daily : {}
  store.runtime = store.runtime && typeof store.runtime === 'object' ? store.runtime : { ...DEFAULT_STORE.runtime }
  chrome.idle.setDetectionInterval(120)
  await chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 })
})()

function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

async function currentForegroundHost() {
  if (!store.enabled) return null
  try {
    const idleState = await chrome.idle.queryState(120)
    if (idleState !== 'active') return null
    const focusedWindow = await chrome.windows.getLastFocused({ populate: false })
    if (!focusedWindow || !focusedWindow.focused || focusedWindow.id === chrome.windows.WINDOW_ID_NONE) return null
    const tabs = await chrome.tabs.query({ active: true, windowId: focusedWindow.id })
    const urlValue = tabs[0]?.url || tabs[0]?.pendingUrl
    if (!urlValue) return null
    const url = new URL(urlValue)
    if (!['http:', 'https:'].includes(url.protocol)) return null
    const host = url.hostname.toLowerCase()
    if (!host || SELF_HOSTS.has(host)) return null
    return host
  } catch {
    return null
  }
}

async function saveStore() {
  await chrome.storage.local.set({ [STORAGE_KEY]: store })
}

async function checkpointNow() {
  await ready
  const now = Date.now()
  const previous = store.runtime || DEFAULT_STORE.runtime
  const elapsed = Math.min(65, Math.max(0, Math.floor((now - (previous.lastAt || now)) / 1000)))
  if (previous.host && previous.eligible && elapsed > 0) {
    const key = dateKey(new Date(previous.lastAt || now))
    store.daily[key] = store.daily[key] || {}
    store.daily[key][previous.host] = (Number(store.daily[key][previous.host]) || 0) + elapsed
  }
  const host = await currentForegroundHost()
  store.runtime = { host, eligible: Boolean(host), lastAt: now }
  await saveStore()
}

let checkpointQueue = Promise.resolve()
function checkpoint() {
  const next = checkpointQueue.then(checkpointNow, checkpointNow)
  checkpointQueue = next.catch(() => {})
  return next
}

chrome.tabs.onActivated.addListener(() => { void checkpoint() })
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.url || changeInfo.status === 'complete')) void checkpoint()
})
chrome.windows.onFocusChanged.addListener(() => { void checkpoint() })
chrome.idle.onStateChanged.addListener(() => { void checkpoint() })
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === ALARM_NAME) void checkpoint()
})
chrome.runtime.onStartup.addListener(() => { void checkpoint() })
chrome.runtime.onInstalled.addListener(() => { void checkpoint() })
ready.then(() => checkpoint()).catch(() => {})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'GET_SITE_TIME') {
    ready.then(async () => {
      await checkpoint()
      sendResponse({ connected: true, enabled: store.enabled, daily: store.daily })
    }).catch(() => sendResponse({ connected: false }))
    return true
  }
  if (message?.type === 'SET_TRACKING_ENABLED') {
    ready.then(async () => {
      await checkpoint()
      store.enabled = message.enabled === true
      await checkpoint()
      sendResponse({ connected: true, enabled: store.enabled, daily: store.daily })
    }).catch(() => sendResponse({ connected: false }))
    return true
  }
  return false
});
