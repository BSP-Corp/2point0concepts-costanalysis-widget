// UI concept preview build (separate from the production widget build — never packed into the Creator zip).
// Builds src/design-preview/ into ./design-preview/ and points the constants module at the sample data source.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

const PREVIEW_CONSTANTS = resolve(__dirname, 'src/design-preview/constants.preview.js');
function previewData() {
  return {
    name: 'preview-data',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!importer || importer === PREVIEW_CONSTANTS || !source.endsWith('config/constants.js')) return null;
      return PREVIEW_CONSTANTS;
    }
  };
}
function classicScript() {
  return {
    name: 'classic-script', apply: 'build', enforce: 'post',
    transformIndexHtml(html) {
      return html.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, '<script defer src="$1"></script>')
        .replace(/<link rel="stylesheet" crossorigin /g, '<link rel="stylesheet" ');
    }
  };
}

export default defineConfig({
  root: resolve(__dirname, 'src'),
  base: './',
  publicDir: resolve(__dirname, 'public'),
  plugins: [previewData(), react(), classicScript()],
  build: {
    outDir: resolve(__dirname, 'design-preview'),
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    target: 'es2018',
    rollupOptions: {
      input: resolve(__dirname, 'src/design-preview/index.html'),
      output: { format: 'iife', inlineDynamicImports: true, entryFileNames: 'js/concepts.js', assetFileNames: 'css/concepts[extname]' }
    }
  },
  preview: { port: 4620 }
});
