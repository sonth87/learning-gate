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

function unwrapCssLayersInOrder(css: string): string {
  const buckets: Record<string, string[]> = {
    properties: [],
    theme: [],
    base: [],
    components: [],
    utilities: [],
    other: [],
    unlayered: [],
  };

  let i = 0;
  while (i < css.length) {
    const idx = css.indexOf('@layer', i);
    if (idx === -1) {
      buckets.unlayered.push(css.slice(i));
      break;
    }
    if (idx > i) {
      buckets.unlayered.push(css.slice(i, idx));
    }
    let j = idx + 6;
    while (j < css.length && css[j] !== ';' && css[j] !== '{') {
      j++;
    }
    const layerName = css.slice(idx + 6, j).trim();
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
      const inner = css.slice(j + 1, k - 1);
      const targetBucket =
        layerName in buckets && layerName !== 'unlayered' ? layerName : 'other';
      buckets[targetBucket].push(inner);
      i = k;
    } else {
      buckets.unlayered.push(css.slice(idx, j));
      i = j;
    }
  }

  return [
    ...buckets.properties,
    ...buckets.theme,
    ...buckets.base,
    ...buckets.components,
    ...buckets.other,
    ...buckets.utilities,
    ...buckets.unlayered,
  ].join('\n');
}

function transformCssForSafari12(rawCss: string): string {
  let css = unwrapCssLayersInOrder(rawCss);
  css = unwrapCssAtBlocks(css, '@supports (((-webkit-hyphens:none))');

  // Remove `:host` and `::backdrop` from comma-separated selector lists so Safari 12
  // (which lacks forgiving selector-list parsing for Shadow DOM `:host`) never drops
  // the entire `:root, :host { --spacing: .25rem; --color-*: ... }` theme block!
  css = css.replace(/:root\s*,\s*:host\b/g, ':root');
  css = css.replace(/\bhtml\s*,\s*:host\b/g, 'html');
  css = css.replace(/,\s*::backdrop\b/g, '');
  css = css.replace(/:focus-visible\b/g, ':focus');

  // Pre-evaluate `calc(var(--spacing) * N)` and standalone `var(--spacing)` to direct `rem` values
  // so Safari 12 never fails on 3-level nested `calc(calc(var(--spacing) * N) * calc(...))`
  css = css.replace(
    /calc\(var\(--spacing\)\s*\*\s*(-?[0-9.]+)\)/g,
    (_, numStr) => {
      const val = Number((parseFloat(numStr) * 0.25).toFixed(4));
      return `${val}rem`;
    }
  );
  css = css.replace(/var\(--spacing\)/g, '0.25rem');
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

  // Convert LTR logical properties (including shorthand padding-inline/block, margin-inline/block, inset-inline/block with var(--spacing))
  // so Safari 12 renders all px-*, py-*, mx-*, my-*, inset-x-*, inset-y-* button & layout spacings properly
  css = css.replace(/padding-inline:([^;}]+)/g, 'padding-left:$1;padding-right:$1');
  css = css.replace(/padding-block:([^;}]+)/g, 'padding-top:$1;padding-bottom:$1');
  css = css.replace(/margin-inline:([^;}]+)/g, 'margin-left:$1;margin-right:$1');
  css = css.replace(/margin-block:([^;}]+)/g, 'margin-top:$1;margin-bottom:$1');
  css = css.replace(/inset-inline:([^;}]+)/g, 'left:$1;right:$1');
  css = css.replace(/inset-block:([^;}]+)/g, 'top:$1;bottom:$1');
  css = css.replace(/border-inline-style:([^;}]+)/g, 'border-left-style:$1;border-right-style:$1');
  css = css.replace(/border-block-style:([^;}]+)/g, 'border-top-style:$1;border-bottom-style:$1');
  css = css.replace(/border-inline-width:([^;}]+)/g, 'border-left-width:$1;border-right-width:$1');
  css = css.replace(/border-block-width:([^;}]+)/g, 'border-top-width:$1;border-bottom-width:$1');
  css = css.replace(/border-inline-color:([^;}]+)/g, 'border-left-color:$1;border-right-color:$1');
  css = css.replace(/border-block-color:([^;}]+)/g, 'border-top-color:$1;border-bottom-color:$1');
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

  // Grid gap prefix for older WebKit
  css = css.replace(/([;{])gap:([^;}]+)/g, '$1grid-gap:$2;gap:$2');
  css = css.replace(/([;{])column-gap:([^;}]+)/g, '$1grid-column-gap:$2;column-gap:$2');
  css = css.replace(/([;{])row-gap:([^;}]+)/g, '$1grid-row-gap:$2;row-gap:$2');

  // Flexbox gap fallback for Safari < 14.1 (activated when <html> has .no-flex-gap)
  const gapSizes: [string, string][] = [
    ['px', '1px'],
    ['0\\.5', '0.125rem'],
    ['1', '0.25rem'],
    ['1\\.5', '0.375rem'],
    ['2', '0.5rem'],
    ['2\\.5', '0.625rem'],
    ['3', '0.75rem'],
    ['3\\.5', '0.875rem'],
    ['4', '1rem'],
    ['5', '1.25rem'],
    ['6', '1.5rem'],
    ['8', '2rem'],
  ];
  let flexGapFallback = '';
  for (const [cls, val] of gapSizes) {
    flexGapFallback +=
      `.no-flex-gap .flex.gap-${cls}:not(.flex-col)>:not([hidden])~:not([hidden]),` +
      `.no-flex-gap .inline-flex.gap-${cls}:not(.flex-col)>:not([hidden])~:not([hidden]),` +
      `.no-flex-gap .flex.gap-x-${cls}:not(.flex-col)>:not([hidden])~:not([hidden]){margin-left:${val}}` +
      `.no-flex-gap .flex.flex-col.gap-${cls}>:not([hidden])~:not([hidden]),` +
      `.no-flex-gap .inline-flex.flex-col.gap-${cls}>:not([hidden])~:not([hidden]),` +
      `.no-flex-gap .flex.flex-col.gap-y-${cls}>:not([hidden])~:not([hidden]){margin-top:${val}}`;
  }
  css += flexGapFallback;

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

const isLegacyBuild = process.env.VITE_LEGACY_BUILD === '1';

/**
 * Downlevels production JS chunks and Tailwind v4 CSS so the full React 19 +
 * @sonth87/device-layout workbench runs natively on iOS 12 / Safari 12.
 */
function safari12Compat(): Plugin {
  return {
    name: 'safari12-compat',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      const polyfills = fs.readFileSync(
        path.resolve(__dirname, 'scripts/safari12-polyfills.js'),
        'utf8'
      );
      return html.replace(
        /<!--LEGACY_SWITCH_START-->[\s\S]*?<!--LEGACY_SWITCH_END-->/,
        `<script>\n${polyfills}\n    </script>`
      );
    },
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
            target: 'safari12',
            supported: {
              'dynamic-import': true,
            },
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
  base: isLegacyBuild ? '/legacy/' : '/',
  plugins: isLegacyBuild
    ? [fixRolldownCjsRequire(), react(), tailwindcss(), safari12Compat()]
    : [fixRolldownCjsRequire(), react(), tailwindcss()],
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
    outDir: isLegacyBuild ? 'dist/legacy' : 'dist',
    emptyOutDir: true,
    copyPublicDir: !isLegacyBuild,
    ...(isLegacyBuild ? { target: 'safari12' } : {}),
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
