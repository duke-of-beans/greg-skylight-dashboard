// Opens the built page in Chrome, lets four minutes pass with nobody touching it
// (Chrome runs the clock forward), and fails unless the photos came up by themselves.
//   node scripts/check-left-alone.mjs [page]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const page = readFileSync(process.argv[2] || new URL('../index.html', import.meta.url), 'utf8');
const photo = 'file:///no-such-photo.jpg';
const probe = `<script>wallTest.photos([{url:'${photo}',w:1600,h:900,taken:1}]);
function look(){return document.getElementById('frame').classList.contains('on')?'photos':'wall'}
setTimeout(function(){document.title='early:'+look()},150000);setTimeout(function(){document.title+=' late:'+look()},240000);</script></body>`;
const dir = mkdtempSync(join(tmpdir(), 'wall-')), file = join(dir, 'page.html');
const at = page.lastIndexOf('</body>');
writeFileSync(file, page.slice(0, at) + probe + page.slice(at + 7));
const dom = execFileSync(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${join(dir, 'profile')}`,
  '--host-resolver-rules=MAP * ~NOTFOUND', '--virtual-time-budget=245000', '--dump-dom', `file://${file}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'], timeout: 120000 });
const got = /<title>([^<]*)</.exec(dom)?.[1];
if (got !== 'early:wall late:photos') { console.error(`Left alone, the wall should turn to photos after three minutes. Got "${got}".`); process.exit(1); }
console.log('left alone, the wall turns to photos');
