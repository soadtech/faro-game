import { defineConfig } from 'vite';
import { levelSaver } from './scripts/level-saver';

export default defineConfig({
  base: './', // rutas relativas: la build funciona en cualquier carpeta o hosting
  server: { open: true },
  plugins: [levelSaver()], // guardar niveles desde el editor (solo en desarrollo)
  build: {
    chunkSizeWarningLimit: 800, // Three.js ocupa ~550 kB sin comprimir (~140 kB gzip)
  },
});
