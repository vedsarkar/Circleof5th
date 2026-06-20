import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Port 3033 keeps clear of the other migration dev servers (3030/3031/3032),
// so every tool can run side-by-side.
//
// `base` is only applied for production builds so the bundle resolves under
// the GitHub Pages project path (https://vedsarkar.github.io/Circleof5th/).
// Local dev/preview keep `/` so http://localhost:3033/ works unchanged.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/Circleof5th/' : '/',
  plugins: [react()],
  server: {
    port: 3033,
    strictPort: true,
    open: true,
  },
  preview: {
    port: 3033,
    strictPort: true,
  },
}));
