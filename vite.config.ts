import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // rutas relativas: la build funciona en cualquier carpeta o hosting
  server: { open: true },
  build: {
    chunkSizeWarningLimit: 800, // Three.js ocupa ~550 kB sin comprimir (~140 kB gzip)
  },
});
