import { defineConfig, type Plugin, transformWithEsbuild } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { transform as lightningTransform } from 'lightningcss';
import fs from 'fs';
import path from 'path';

const ROLLDOWN_CJS_TARGET =
  'function(e) {\n\tif (typeof require < "u") return require.apply(this, arguments);\n\tthrow Error("Calling `require` for \\"" + e + "\\"';
const ROLLDOWN_CJS_REPLACEMENT =
  'function(mod) {\n\tif (mod === "react") return e;\n\tif (mod === "react-dom") return a;\n\tif (typeof require < "u") return require.apply(this, arguments);\n\tthrow Error("Calling `require` for \\"" + mod + "\\"';

function patchRolldownRequireSource(code: string): string | null {
  if (
    code.includes('rolldown.rs/in-depth/bundling-cjs#require-external-modules') &&
    code.includes(ROLLDOWN_CJS_TARGET)
  ) {
    return code.replace(ROLLDOWN_CJS_TARGET, ROLLDOWN_CJS_REPLACEMENT);
  }
  return null;
}

/**
 * Fixes pre-bundled Rolldown CJS `require("react")` calls inside `@sonth87/device-layout`
 * in both Rollup production builds (`vite build`) and `esbuild` dev pre-bundling (`localhost`).
 */
function fixRolldownCjsRequire(): Plugin {
  return {
    name: 'fix-rolldown-cjs-require',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('@sonth87/device-layout')) {
        const patched = patchRolldownRequireSource(code);
        if (patched) {
          return { code: patched, map: null };
        }
      }
      return null;
    },
  };
}

function unwrapCssAtBlocks(css: string, atRulePrefix: string): string {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const idx = css.indexOf(atRulePrefix, i);
    if (idx === -1) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, idx);
    let j = idx + atRulePrefix.length;
    let parenDepth = 0;
    while (j < css.length) {
      if (css[j] === '(') parenDepth++;
      else if (css[j] === ')') parenDepth = Math.max(0, parenDepth - 1);
      else if (parenDepth === 0 && (css[j] === ';' || css[j] === '{')) break;
      j++;
    }
    if (css[j] === ';') {
      i = j + 1;
      continue;
    }
    if (css[j] === '{') {
      let depth = 1;
      let k = j + 1;
      while (k < css.length && depth > 0) {
        if (css[k] === '{') depth++;
        else if (css[k] === '}') depth--;
        k++;
      }
      out += css.slice(j + 1, k - 1);
      i = k;
    } else {
      out += css.slice(idx, j);
      i = j;
    }
  }
  return out;
}

function transformCssForSafari12(rawCss: string): string {
  let css = unwrapCssAtBlocks(rawCss, '@layer');
  css = unwrapCssAtBlocks(css, '@supports (((-webkit-hyphens:none))');
  css = css.replace(
    /@container(?:\s+[a-zA-Z0-9_-]+)?\s*\(\s*(?:width\s*>=\s*|min-width:\s*)([^)]+)\)/g,
    '@media (min-width:$1)'
  );
  css = css.replace(/min-height:\s*100dvh/g, 'min-height:100vh');
  css = css.replace(/:is\(\[open\],\s*:popover-open,\s*:open\)/g, '[open]');
  css = css.replace(
    /:where\(select:is\(\[multiple\],\s*\[size\]\)\)/g,
    ':-webkit-any(select[multiple],select[size])'
  );
  css = css.replace(
    /select:is\(\[multiple\],\s*\[size\]\)/g,
    ':-webkit-any(select[multiple],select[size])'
  );
  css = css.replace(
    /:where\(\[type=button\],\s*\[type=reset\],\s*\[type=submit\]\)/g,
    ':-webkit-any([type=button],[type=reset],[type=submit])'
  );

  for (let pass = 0; pass < 3; pass++) {
    css = css.replace(/:where\(([^(),]+(?:\([^()]*\)[^(),]*)*)\)/g, '$1');
  }

  css = css.replace(/(\.[^{};,()]+?):is\(\.dark,\s*\.dark \*\)/g, '.dark $1');
  css = css.replace(
    /(\.[^{};,()]+?):is\(\[data-os-theme=macos\] \*\)/g,
    '[data-os-theme=macos] $1'
  );
  css = css.replace(
    /(\.[^{};,()]+?):is\(\[data-os-theme=windows\] \*\)/g,
    '[data-os-theme=windows] $1'
  );
  css = css.replace(/(\.[^{};,()]+?):is\(\.group:hover \*\)/g, '.group:hover $1');
  css = css.replace(
    /(\.[^{};,()]+?):is\(\.group\\\/taskitem:hover \*\)/g,
    '.group\\/taskitem:hover $1'
  );

  for (let pass = 0; pass < 3; pass++) {
    css = css.replace(/:where\(([^(),]+(?:\([^()]*\)[^(),]*)*)\)/g, '$1');
    css = css.replace(/:is\(([^(),]+(?:\([^()]*\)[^(),]*)*)\)/g, '$1');
  }

  // Individual transform properties fallback for Safari < 14.1
  css = css.replace(
    /;translate:var\(--tw-translate-x\)\s+var\(--tw-translate-y\)/g,
    ';transform:translate(var(--tw-translate-x),var(--tw-translate-y));translate:var(--tw-translate-x) var(--tw-translate-y)'
  );
  css = css.replace(/\{translate:none/g, '{transform:none;translate:none');
  css = css.replace(
    /;scale:var\(--tw-scale-x\)\s+var\(--tw-scale-y\)/g,
    ';transform:scale(var(--tw-scale-x),var(--tw-scale-y));scale:var(--tw-scale-x) var(--tw-scale-y)'
  );
  css = css.replace(/\{scale:([0-9.]+)\}/g, '{transform:scale($1);scale:$1}');
  css = css.replace(/\{rotate:([0-9.]+deg)\}/g, '{transform:rotate($1);rotate:$1}');

  // Convert LTR logical properties directly so LightningCSS does not emit :is(:lang(ar)...) RTL rules
  css = css.replace(/margin-inline-start:/g, 'margin-left:');
  css = css.replace(/margin-inline-end:/g, 'margin-right:');
  css = css.replace(/padding-inline-start:/g, 'padding-left:');
  css = css.replace(/padding-inline-end:/g, 'padding-right:');
  css = css.replace(/border-inline-start-width:/g, 'border-left-width:');
  css = css.replace(/border-inline-end-width:/g, 'border-right-width:');
  css = css.replace(/border-start-start-radius:/g, 'border-top-left-radius:');
  css = css.replace(/border-start-end-radius:/g, 'border-top-right-radius:');
  css = css.replace(/border-end-start-radius:/g, 'border-bottom-left-radius:');
  css = css.replace(/border-end-end-radius:/g, 'border-bottom-right-radius:');

  const res = lightningTransform({
    filename: 'index.css',
    code: Buffer.from(css),
    targets: { chrome: 60 << 16, safari: 10 << 16 },
    minify: true,
  });
  return res.code
    .toString()
    .replace(/:is\(select\[multiple\],select\[size\]\)/g, ':-webkit-any(select[multiple],select[size])');
}

/**
 * Downlevels production JS chunks and Tailwind v4 CSS so the full React 19 +
 * @sonth87/device-layout workbench runs natively on iOS 12 / Safari 12.
 */
function safari12Compat(): Plugin {
  return {
    name: 'safari12-compat',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_, bundle) {
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'chunk' && fileName.endsWith('.js')) {
          let code = item.code;
          if (fileName.includes('vendor-core')) {
            code = code.replace(
              /\b(0x[0-9a-fA-F]+|0b[01]+|\d+)n\b/g,
              'BigInt("$1")'
            );
          }
          const transformed = await transformWithEsbuild(code, fileName, {
            loader: 'js',
            target: 'safari11',
            sourcemap: false,
          });
          item.code = transformed.code
            .replace(/new RegExp\("\(\?<!\\\\\\\\\)\\\\\|",\s*"g"\)/g, '/\\|/g')
            .replace(/new RegExp\("\(\?<!\\\\\\\\\)\\\\\|"\)/g, '/\\|/')
            .replace(/\(\?<!\\\\n\)/g, '')
            .replace(/\(\?<!\[ \\t\]\)/g, '');
        } else if (item.type === 'asset' && fileName.endsWith('.css')) {
          const raw =
            typeof item.source === 'string'
              ? item.source
              : Buffer.from(item.source).toString('utf8');
          item.source = transformCssForSafari12(raw);
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [fixRolldownCjsRequire(), react(), tailwindcss(), safari12Compat()],
  optimizeDeps: {
    esbuildOptions: {
      plugins: [
        {
          name: 'fix-rolldown-cjs-require-esbuild',
          setup(build) {
            build.onLoad({ filter: /@sonth87[\\/]device-layout[\\/].*\.js$/ }, async (args) => {
              const source = await fs.promises.readFile(args.path, 'utf8');
              const patched = patchRolldownRequireSource(source);
              if (patched) {
                return { contents: patched, loader: 'js' };
              }
              return undefined;
            });
          },
        },
      ],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'safari11',
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('@sonth87/device-layout')) {
              // Let Vite preserve @sonth87/device-layout's internal lazy chunks
              return undefined;
            }
            return 'vendor-core';
          }
          if (id.includes('/src/data/curriculum/')) {
            return 'data-curriculum';
          }
          if (id.includes('/src/data/glossary/')) {
            return 'data-glossary';
          }
          if (id.includes('/src/data/practice/')) {
            return 'data-practice';
          }
          if (id.includes('/src/data/samples/')) {
            return 'data-samples';
          }
          if (
            id.includes('/src/data/flashcards/') ||
            id.includes('/src/data/exams/')
          ) {
            return 'data-assessments';
          }
        },
      },
    },
  },
});
