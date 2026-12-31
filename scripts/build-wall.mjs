// Puts wall/ together into the one file the Skylight loads from its own storage.
//   node scripts/build-wall.mjs          writes index.html
//   node scripts/build-wall.mjs --check  fails when index.html is out of date
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../wall/${f}`, import.meta.url), 'utf8');
const font = readFileSync(new URL('../wall/inter.woff2', import.meta.url)).toString('base64');
const css = `@font-face{font-family:"Wall Inter";font-weight:100 900;src:url(data:font/woff2;base64,${font}) format("woff2")}\n${read('wall.css')}`;
const put = (html, mark, text) => {
  if (html.split(mark).length !== 2) throw new Error(`${mark} must appear once in wall.html`);
  return html.replace(mark, () => text);
};
let html = put(read('wall.html'), '/*CSS*/', css);
for (const [mark, file] of [['/*OLD*/', 'old.js'], ['/*LOGIC*/', 'logic.js'], ['/*WALL*/', 'wall.js'], ['/*MORE*/', 'more.js'], ['/*HOUSE*/', 'house.js'], ['/*SHOP*/', 'shop.js'], ['/*SHARE*/', 'share.js'], ['/*DISPLAY*/', 'display.js']]) {
  const js = read(file);
  if (/<\/script/i.test(js)) throw new Error(`${file} contains a closing script tag`);
  html = put(html, mark, `\n${js}`);
}
const out = new URL('../index.html', import.meta.url);
if (process.argv.includes('--check')) {
  if (readFileSync(out, 'utf8') !== html) { console.error('index.html is out of date: run node scripts/build-wall.mjs'); process.exit(1); }
  console.log('index.html matches wall/');
} else { writeFileSync(out, html); console.log(`index.html ${html.length} characters`); }
