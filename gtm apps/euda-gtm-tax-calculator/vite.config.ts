import { defineConfig, searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // One app serves every country: /tax-calculator/spain and /tax-calculator/uk (see src/lib/countries.ts).
  base: '/tax-calculator/',
  plugins: [react()],
  // The design system lives outside this app's folder: make sure it uses this app's single copy of React.
  resolve: { dedupe: ['react', 'react-dom'] },
  server: {
    fs: {
      // The calculator shares the landing page's design system copy and theme files (../../euda-landing-page).
      allow: [searchForWorkspaceRoot(process.cwd()), '../../euda-landing-page'],
    },
  },
})
