import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Set PORT to run several checkouts side by side. Without it, Vite's defaults apply.
const port = process.env.PORT ? Number(process.env.PORT) : undefined;

export default defineConfig({
  // GitHub Pages serves the app from this path.
  base: '/addressed/',
  plugins: [
    react(),
    // Keeps the whole app on the device after the first visit, for use without a connection.
    VitePWA({
      manifest: false,
      workbox: {
        // From the first visit, without waiting for a reload.
        clientsClaim: true,
        // Everything, as fonts and parts of the app that load on demand are needed offline too.
        globPatterns: ['**/*.{js,css,html,svg,ttf,txt}'],
      },
    }),
  ],
  server: { port, strictPort: port !== undefined },
  preview: { port, strictPort: port !== undefined },
  test: { include: ['src/**/*.test.ts'] },
});
