import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// On GitHub Pages the site lives under /<repo>/; BASE_PATH is set by the deploy workflow.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  build: { rollupOptions: { input: { app: 'index.html', karottenhuegel: 'karottenhuegel/index.html' } } },
  server: { port: 5173, host: true },
});
