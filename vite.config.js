// Build the React source (src/) into app/, the folder zet packs for Creator.
// Creator constraints: index file /app/widget.html, relative paths, one classic script (no ES module, no CDN).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// Vite emits <script type="module" crossorigin>; turn it into a deferred classic script for the Creator iframe.
function classicScript() {
  return {
    name: 'classic-script',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, '<script defer src="$1"></script>')
        .replace(/<link rel="stylesheet" crossorigin /g, '<link rel="stylesheet" ');
    }
  };
}

export default defineConfig({
  root: resolve(__dirname, 'src'),
  base: './',
  publicDir: resolve(__dirname, 'public'),
  plugins: [react(), classicScript()],
  build: {
    outDir: resolve(__dirname, 'app'),
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    target: 'es2018',
    rollupOptions: {
      input: resolve(__dirname, 'src/widget.html'),
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'js/widget.js',
        assetFileNames: 'css/widget[extname]'
      }
    }
  },
  server: { port: 4611 }
});
