const APP_ORIGIN = 'https://kavankumarpatel.github.io'

window.addEventListener('message', event => {
  if (event.source !== window || event.origin !== APP_ORIGIN) return
  const message = event.data
  if (message?.source !== 'STUDYFLOW_APP') return

  let request
  if (message.type === 'REQUEST_BROWSER_TIME') {
    request = { type: 'GET_SITE_TIME' }
  } else if (message.type === 'SET_BROWSER_TRACKING_ENABLED') {
    request = { type: 'SET_TRACKING_ENABLED', enabled: message.enabled === true }
  } else {
    return
  }

  chrome.runtime.sendMessage(request, response => {
    const error = chrome.runtime.lastError
    window.postMessage({
      source: 'STUDYFLOW_EXTENSION',
      type: 'BROWSER_TIME_DATA',
      payload: error ? { connected: false } : (response || { connected: false })
    }, APP_ORIGIN)
  })
});
