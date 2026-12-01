import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        // The NestJS server listens on IPv4 (0.0.0.0). Using `localhost`
        // can resolve to IPv6 (::1) on Windows, which the API is not bound to.
        target: process.env.VITE_API_PROXY_TARGET || "http://127.0.0.1:4000",
        changeOrigin: true,
      },
    },
  },
})
