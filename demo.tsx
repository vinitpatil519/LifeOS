import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import CorbelDashboard, { type CorbelDashboardProps } from '@/components/ui/corbel-sales-dashboard'

const root = createRoot(document.getElementById('top')!)
declare global {
  interface Window {
    renderLifeOS: (props: CorbelDashboardProps) => void
  }
}
// The existing keyboard shortcuts, calendar and dialogs use delegated data-action events.
// Finish mounting before they query the selected view and restore focus.
window.renderLifeOS = (props) => flushSync(() => root.render(<CorbelDashboard {...props} />))
