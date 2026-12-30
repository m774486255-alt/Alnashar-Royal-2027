import assert from 'node:assert/strict';
import {readFileSync, readdirSync, lstatSync} from 'node:fs';
import {runInNewContext, Script} from 'node:vm';

const read = path => readFileSync('dist/' + path, 'utf8');
const manifest = JSON.parse(read('manifest.webmanifest'));
const html = read('index.html');
const headers = read('_headers');
const assets = {};
runInNewContext(read('assets.js'), {window: assets});
const expected = new Set(['index.html', 'royal.css', 'app.js', 'poem.js', 'data.js',
  'assets.js', 'sw.js', '_headers', 'manifest.webmanifest', 'audio.mp3',
  'Alnashar_Books_Updated_Audio.mp4', ...assets.available]);
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.dir, 'rtl');
assert.equal(manifest.start_url, './');
for (const size of [192,512]) {
  const icon = manifest.icons.find(i => i.sizes === size+'x'+size);
  assert.equal(icon.src, 'icon-'+size+'.png');
  const bytes = readFileSync('dist/'+icon.src);
  assert.equal(bytes.readUInt32BE(16), size);
  assert.equal(bytes.readUInt32BE(20), size);
  expected.add(icon.src);
}
for (const entry of readdirSync('dist', {recursive:true})) {
  const stat = lstatSync('dist/'+entry);
  if (stat.isDirectory()) continue;
  assert.ok(stat.isFile() && stat.size && expected.delete(entry), 'Unexpected or empty file: '+entry);
  if (entry.endsWith('.js')) new Script(read(entry), {filename:entry});
  if (!['sw.js','assets.js'].includes(entry))
    assert.ok(readFileSync(entry).equals(readFileSync('dist/'+entry)), 'Content mismatch: '+entry);
}
assert.equal(expected.size, 0, 'Missing files: '+[...expected]);
const portal = 'https://alnashar-al-kubra.desiredemsky.chatgpt.site/?page=';
const sections = new Set('home community messages posts videos quran radio news yemen services works catalog admin studio settings'.split(' '));
for (const [,tag,path] of html.matchAll(/(<[^>]*?\s)(?:src|href)="([^"]+)"/g)) {
  if (path.startsWith(portal)) {
    assert.ok(sections.delete(path.slice(portal.length)), 'Unexpected portal link: '+path);
    continue;
  }
  if (path.startsWith('https://suno.com/song/')) continue;
  if (path==='diwan.pdf' && tag.includes('hidden data-book')) continue;
  assert.ok(lstatSync('dist/'+path).isFile(), path);
}
assert.equal(sections.size, 0, 'Missing portal sections: '+[...sections]);
assert.match(headers, /frame-ancestors 'none'/);
assert.match(headers, /Referrer-Policy: no-referrer/);
assert.match(read('sw.js'), /alnashar-shell-v36-[0-9a-f]{16}/);
assert.match(html, /datetime="2027-01-01T00:00:00\+03:00"/);
console.log('Release files, local links, PWA icons, scripts, headers and opening date verified.');
