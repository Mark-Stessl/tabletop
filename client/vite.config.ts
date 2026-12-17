import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// On GitHub Pages the site lives under /<repo>/; BASE_PATH is set by the deploy workflow.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: { rollupOptions: { input: ['index.html', 'crocodoc.html'] } },
  plugins: [react(), tailwindcss()],
  server: { port: 5173, host: true },
});
