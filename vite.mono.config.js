import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'src-mono',
  plugins: [react()],
  base: './',
  build: {
    outDir: '../dist-mono',
    emptyOutDir: true,
  },
});
