import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import 'whitelabel-ds/styles.css'
import './index.css'
import { loadLocale } from 'wuchale/load-utils'
import App from './App.tsx'

async function init() {
  // @wc-ignore
  await loadLocale('en');
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      {/* Vercel Web Analytics. On eudamoney.com and eudamoney.co.uk the page views land in the landing
          site's project (euda), next to the rest of the site. */}
      <Analytics />
    </StrictMode>,
  )
}

init();
