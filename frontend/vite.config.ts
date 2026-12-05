import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the static build also works from a subpath (HashRouter handles routes).
export default defineConfig({
  plugins: [react()],
  base: './',
});
