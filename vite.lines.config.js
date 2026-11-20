// Line Item samples build (separate from the production widget build — never packed into the Creator zip).
// Builds src/line-samples/ into ./line-samples-preview/: the real App with the sample data source and the Work Packages
// view replaced by the five sample layouts. Production files are not changed.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, sep } from 'path';

const LS = resolve(__dirname, 'src/line-samples');
const PREVIEW_CONSTANTS = resolve(__dirname, 'src/design-preview/constants.preview.js');
const SWAP = [
  ['api/source.js', resolve(LS, 'source.preview.js')],
  ['workpackages/WorkPackagesView.jsx', resolve(LS, 'SampleWorkPackages.jsx')],
  ['data/mockSku.js', resolve(LS, 'data.preview.js')]
];
function samples() {
  return {
    name: 'line-samples', enforce: 'pre',
    resolveId(source, importer) {
      if (!importer) return null;
      if (source.endsWith('config/constants.js') && importer !== PREVIEW_CONSTANTS) return PREVIEW_CONSTANTS;
      if (importer.startsWith(LS + sep)) return null;    // the sample modules use the real modules they wrap
      const hit = SWAP.find(([end]) => source.endsWith(end));
      return hit ? hit[1] : null;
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
  plugins: [samples(), react(), classicScript()],
  build: {
    outDir: resolve(__dirname, 'line-samples-preview'),
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    target: 'es2018',
    rollupOptions: {
      input: resolve(LS, 'index.html'),
      output: { format: 'iife', inlineDynamicImports: true, entryFileNames: 'js/samples.js', assetFileNames: 'css/samples[extname]' }
    }
  },
  preview: { port: 4640 }
});
