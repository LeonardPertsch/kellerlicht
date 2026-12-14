/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    react(),
    // Website-Variante (npm run build:web): auch für alte iPads (Safari ab iOS 12). Der Code wird in
    // älteres JavaScript übersetzt und fehlende Funktionen werden nachgerüstet. Ein einziger Bundle
    // für alle Browser – so gibt es auf alten Safaris keine halb unterstützten „modernen“ Dateien.
    ...(mode === 'lite'
      ? [legacy({ targets: ['ios_saf >= 12', 'safari >= 12', 'defaults'], renderModernChunks: false })]
      : []),
  ],
  server: { host: '127.0.0.1', port: 5199, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
}));
