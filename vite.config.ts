import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/Generador-de-Calendarios/' : '/',
  plugins:[react()],
  test:{ environment:'jsdom' },
});
