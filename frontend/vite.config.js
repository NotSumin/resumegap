import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const defaultOnlyOfficeScript = 'http://localhost:8080/web-apps/apps/api/documents/api.js'
let onlyOfficeScriptUrl = defaultOnlyOfficeScript

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'onlyoffice-url-default',
      configResolved(config) {
        const configured = (config.env.VITE_ONLYOFFICE_URL || '').replace(/\/+$/, '')
        onlyOfficeScriptUrl = configured
          ? `${configured}/web-apps/apps/api/documents/api.js`
          : defaultOnlyOfficeScript
      },
      transformIndexHtml(html) {
        return html.split(defaultOnlyOfficeScript).join(onlyOfficeScriptUrl)
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})