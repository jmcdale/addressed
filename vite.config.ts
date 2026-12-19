import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Set PORT to run several checkouts side by side. Without it, Vite's defaults apply.
const port = process.env.PORT ? Number(process.env.PORT) : undefined;

export default defineConfig({
  // GitHub Pages serves the app from this path.
  base: '/addressed/',
  plugins: [react()],
  server: { port, strictPort: port !== undefined },
  preview: { port, strictPort: port !== undefined },
  test: { include: ['src/**/*.test.ts'] },
});
