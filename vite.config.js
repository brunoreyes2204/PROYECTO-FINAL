// Configurador de Vite
import { defineConfig } from 'vite';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
// Plugin de tailwindcss
import tailwindcss from '@tailwindcss/vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  // Carpeta de los archivos del frontend
  root: 'src',
  plugins: [tailwindcss()],

  // Servidor de desarrollo
  server: {
    port: 5173,
    strictPort: true,
  },

  // Configuracion para produccion
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    manifest: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/main.js'),
      },
    },
  },

  publicDir: false,
});
