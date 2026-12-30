import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  clearScreen: false,
  server: { port: 5173, strictPort: true, host: process.env.TAURI_DEV_HOST || false, watch: { ignored: ['**/src-tauri/**'] } },
  test: { include: ['tests/**/*.test.js'] },
});
