// Fails when any inline script in a page does not parse. index.html shipped dead
// from 2026-09-16 to 2026-12-27 because nothing checked this.
import { readFileSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';

let bad = 0;
for (const page of readdirSync('.').filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(page, 'utf8');
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const lineOffset = html.slice(0, m.index).split('\n').length - 1;
    try {
      new Script(m[1], { filename: page, lineOffset });
    } catch (e) {
      bad++;
      console.error(e.stack.split('\n').slice(0, 5).join('\n'));
    }
  }
}
console.log(bad ? `${bad} broken script(s)` : 'every page script parses');
process.exit(bad ? 1 : 0);
