'use strict'

// Apple Health totals and Claude usage arrive on the server from other devices.
let signals = null
async function refreshSignals() {
  if (!cloud || document.hidden) return
  try {
    const response = await fetch('/api/signals', {
      headers: { 'X-LifeOS-Client': '1' },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout?.(15000),
    })
    if (!response.ok) return
    const next = await response.json()
    if (JSON.stringify(next) === JSON.stringify(signals)) return
    signals = next
    // Only the React header shows readings. Leave open editors and drafts below it alone.
    header()
  } catch {
    // Keep the last reading. Planner sync already reports connection problems.
  }
}
function signalSetup(kind) {
  const hosted = cloud
    ? ''
    : '<p><strong>Readings appear in the hosted LifeOS only.</strong> This copy has no server to receive them.</p>'
  const secret =
    '<li>In Vercel, open the LifeOS project → Settings → Deployment Protection → Protection Bypass for Automation and create a secret. It opens the whole planner, so treat it like a password.</li>'
  if (kind === 'claude')
    return show(
      dialogTop('Claude usage') +
        hosted +
        '<p>Claude Code reports its 5-hour and weekly limits to the status line on your PC, which forwards them here. Usage from other Claude apps shows up after your next Claude Code reply.</p><ol>' +
        secret +
        '<li>Follow <strong>Claude usage</strong> in the README to save the secret on your PC and add the status line command.</li></ol>' +
        btn('close', 'Done', 'primary')
    )
  show(
    dialogTop('Apple Health') +
      hosted +
      '<p>Apple Health has no web sign-in. An iPhone Shortcut reads today’s totals and sends them here.</p><ol>' +
      secret +
      '<li>In Shortcuts, add <strong>Find Health Samples</strong> for Steps, Active Energy (kcal) and Walking + Running Distance (km). For each, set Start Date is today and Group by Day, then add <strong>Calculate Statistics</strong> → Sum.</li>' +
      '<li>Add <strong>Format Date</strong>: Current Date, custom format <strong>yyyy-MM-dd</strong>.</li>' +
      '<li>Add <strong>Get Contents of URL</strong>: <strong>' +
      esc(cloud ? location.origin : 'https://your-lifeos-address') +
      '/api/signals</strong>, method POST. Headers: <strong>X-LifeOS-Client</strong> = 1 and <strong>x-vercel-protection-bypass</strong> = your secret. JSON body: a dictionary <strong>health</strong> with <strong>date</strong>, <strong>steps</strong>, <strong>kcal</strong> and <strong>km</strong>.</li>' +
      '<li>Run it once and allow access. Then create a personal automation that runs it immediately, for example when you open an app you use often. Health data is unreadable while the iPhone is locked.</li></ol>' +
      btn('close', 'Done', 'primary')
  )
}
