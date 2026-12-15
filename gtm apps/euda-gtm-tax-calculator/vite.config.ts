import { fileURLToPath } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const site = fileURLToPath(new URL('../../euda-landing-page', import.meta.url))

export default defineConfig({
  base: '/tax-calculator/',
  plugins: [react(), tailwindcss()],
  // Import the same shadcn components and use the React-only translation provider.
  // Resolve their packages here even when only the calculator is installed.
  resolve: {
    alias: { '@': site, 'next-intl': 'use-intl' },
    dedupe: ['react', 'react-dom', 'radix-ui', 'use-intl', 'lucide-react', 'cn', 'class-variance-authority'],
  },
  server: {
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), site] },
  },
})
