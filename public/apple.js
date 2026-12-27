'use strict'

let appleBusy = false,
  appleRetry,
  appleSignature,
  appleMessage = '',
  appleAgain = false
async function calendarRequest(action, fields = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-LifeOS-Client': '1' }
  if (!cloud) headers.Authorization = 'Bearer ' + token
  const response = await fetch('/api/calendar', {
    method: 'POST',
    headers,
    cache: 'no-store',
    redirect: 'error',
    body: JSON.stringify({ action, ...fields }),
    signal: AbortSignal.timeout?.(35000),
  })
  if (!response.ok) throw Error('Calendar unavailable')
  return response.json()
}

// Only sync after a planner write has been acknowledged. A later save while a
// request is in flight triggers another pass against the latest server record.
async function refreshApple(force = false) {
  if (!paired || dirty || broken || !revision) return
  const signature = JSON.stringify(
    [...db.tasks, ...db.events]
      .filter((x) => x.start && !x.sample)
      .map((x) => [x.id, x.title, x.date, x.start, x.end, x.repeat, x.excluded])
  )
  if (!force && signature === appleSignature) return
  if (appleBusy) {
    appleAgain = true
    return
  }
  appleBusy = true
  clearTimeout(appleRetry)
  appleMessage = 'Checking calendar…'
  try {
    const result = await calendarRequest('sync')
    if (result.error || result.waiting) throw Error()
    appleSignature = signature
    appleMessage = result.connected ? 'Synced ' + result.count + ' time blocks to iCloud.' : ''
    if (result.connected && result.version < revision) appleAgain = true
  } catch {
    appleMessage = 'Calendar sync paused. LifeOS will retry automatically.'
    appleSignature = undefined
    appleRetry = setTimeout(() => refreshApple(true), 60000)
  } finally {
    appleBusy = false
    if ($('#appleState')) $('#appleState').textContent = appleMessage
    if ($('#appleSummary')) $('#appleSummary').textContent = appleMessage
    if (appleAgain) {
      appleAgain = false
      refreshApple(true)
    }
  }
}
async function appleSettings() {
  const title = dialogTop('Apple Calendar')
  if (!paired)
    return show(
      title +
        '<p>Open the paired LifeOS server or your private hosted site to connect iCloud. Standalone files stay offline.</p>'
    )
  show(title + '<p id="checkingApple">Checking connection…</p>')
  let state
  try {
    state = await calendarRequest('status')
  } catch {
    if ($('#checkingApple'))
      $('#checkingApple').textContent = 'Could not reach the calendar service. Reconnect and try again.'
    return
  }
  if (!modal.open || !$('#checkingApple')) return
  if (!state.available)
    return show(
      title +
        '<p>Calendar setup needs a private production deployment with LIFEOS_CALENDAR_KEY configured. See the setup guide in README.</p>'
    )
  const description =
    '<p>LifeOS sends scheduled tasks and events to your LifeOS calendar in iCloud. Make changes here. Unscheduling or deleting a block removes its calendar entry.</p>'
  if (state.connected) {
    show(
      title +
        description +
        '<p id="appleState" role="status">' +
        esc(appleMessage || 'Connected to iCloud') +
        '</p><div class="row footer">' +
        (state.canManage ? btn('appleDisconnect', 'Disconnect', 'danger') : '') +
        btn('appleSync', 'Sync now', 'primary') +
        '</div>'
    )
    return
  }
  if (!state.canManage)
    return show(title + '<p>Use the pairing link on your PC at 127.0.0.1 to connect iCloud privately.</p>')
  show(
    title +
      description +
      '<ol><li>In Calendar on your iPhone, add an iCloud calendar named <b>LifeOS</b>.</li><li>At <a href="https://account.apple.com/" target="_blank" rel="noopener noreferrer">account.apple.com</a>, open Sign-In and Security and generate an app-specific password.</li></ol>' +
      form(
        '<label>Apple Account email<input name="username" type="email" required maxlength="254" autocomplete="off"></label>' +
          '<label>App-specific password<input name="password" required type="password" autocomplete="off" pattern="[A-Za-z]{4}(-[A-Za-z]{4}){3}" placeholder="xxxx-xxxx-xxxx-xxxx" maxlength="19"></label>' +
          '<p>Use only the app-specific password. LifeOS encrypts it on your server and excludes it from backups.</p><p id="appleState" role="status"></p>',
        'Connect and sync'
      )
  )
  modal.querySelector('form').onsubmit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget,
      button = form.querySelector('[type=submit],button.primary')
    const fields = Object.fromEntries(new FormData(form))
    form.elements.password.value = ''
    button.disabled = true
    const status = $('#appleState')
    status.textContent = 'Connecting to iCloud…'
    try {
      const result = await calendarRequest('connect', fields)
      if (!result.connected) {
        status.textContent = result.error || 'Could not connect.'
        return
      }
      appleSignature = undefined
      appleMessage = 'Waiting for planner sync…'
      refreshApple(true)
      if (form.isConnected && modal.open) appleSettings()
    } catch {
      status.textContent = 'Connection failed. Check iCloud access and try again.'
    } finally {
      button.disabled = false
    }
  }
}
async function appleAction(action) {
  if (action === 'appleSync') {
    const el = $('#appleState')
    if (dirty || !revision) {
      el.textContent = 'Waiting for planner sync…'
      sync()
      return
    }
    el.textContent = 'Syncing your time blocks…'
    return refreshApple(true)
  }
  if (action === 'appleDisconnect')
    return confirmAction(
      'Disconnect iCloud?',
      'This removes the saved credential. Existing calendar entries will remain on your iPhone.',
      'appleRemove',
      'Disconnect'
    )
  try {
    const result = await calendarRequest('disconnect')
    if (result.connected !== false) throw Error()
    clearTimeout(appleRetry)
    appleMessage = ''
    modal.close()
    notify('Calendar disconnected')
  } catch {
    show(
      dialogTop('Could not disconnect') +
        '<p>Try again or revoke the app-specific password in your Apple Account.</p>'
    )
  }
}
