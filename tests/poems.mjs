import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const load = file => readFileSync(file, 'utf8');
const links = runInNewContext(load('poem.js') + '\npoemLinks');
const tracks = runInNewContext(load('data.js') + '\ntracks');
assert.equal(tracks.length, 50);
for (const track of tracks) {
  const image = 'pages/' + (track.n + 6) + '.jpg';
  const files = new Set();
  assert.equal(links(track, files).image, null);
  assert.equal(links(track, files).pdf, null);
  files.add('diwan.pdf');
  for (const pdfPage of [undefined, 0, -1, 1.5, '7']) {
    assert.equal(links({...track, pdfPage}, files).pdf, null);
  }
  const numbered = {...track, pdfPage: track.n};
  assert.equal(links(numbered, files).pdf, 'diwan.pdf#page=' + track.n);
  assert.equal(links(numbered, files).image, null);
  files.add(image);
  assert.equal(links(numbered, files).image, image);
  assert.equal(links(numbered, files).pdf, 'diwan.pdf#page=' + track.n);
}
console.log('Poem link rules passed for all 50 catalog entries.');
