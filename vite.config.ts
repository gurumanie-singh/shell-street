import { defineConfig, type Plugin } from 'vite';

// What the published page may use: its own files, and nothing else. No scripts written into the page,
// nothing from other websites, no sending anything anywhere, and no turning text into HTML.
// GitHub Pages can't send this as a header, so it goes in the page. The dev server needs more freedom
// than this, so use `npm run build && npm run preview` to see the game with the policy on.
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join('; ');

const lockDown: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' },
  ],
};

export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0 },
  plugins: [lockDown],
});
