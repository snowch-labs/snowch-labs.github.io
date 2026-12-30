// SPDX-License-Identifier: MIT
// What the published files may hold: node --test tests/site.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sentence} from '../site/counts.mjs';

const site = new URL('../site/', import.meta.url), read = name => fs.readFileSync(new URL(name, site), 'utf8');
const names = fs.readdirSync(site);

test('the site is small, and holds only the files listed here', () => {
  assert.deepEqual(names.sort(), ['404.html', 'LICENSE.txt', 'counts.mjs', 'icon.svg', 'index.html', 'style.css']);
  assert.ok(names.reduce((sum, name) => sum + fs.statSync(new URL(name, site)).size, 0) < 30_000);
  assert.equal(read('LICENSE.txt'), fs.readFileSync(new URL('../LICENSE', import.meta.url), 'utf8'));
});
test('the pages load nothing from other sites, and keep nothing in the browser', () => {
  for (const name of ['index.html', '404.html']) {
    const text = read(name);
    assert.match(text, /Content-Security-Policy" content="default-src 'none';/);
    // GitHub Pages shows 404.html at every address that has no page, so addresses start at the root.
    for (const [, address] of text.matchAll(/(?:src|href)="([^"]+)"/g)) assert.match(address, /^(\/(?!\/)|https:\/\/github\.com\/snowch-labs\/)/, name);
    for (const [, file] of text.matchAll(/(?:src|href)="\/([^"/]+)"/g)) assert.ok(names.includes(file), file);
    assert.ok(!/ style="|<style| on[a-z]+="|<script>/.test(text), name);
  }
  for (const name of names) assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|serviceWorker|@import|url\(/.test(read(name)), name);
});
test('the approved words are on the page, and a planned course has no link', () => {
  const text = read('index.html');
  assert.ok(text.includes('Learn by running real programs in your browser. Nothing to install.</h1>'));
  assert.ok(text.includes('NVIDIA and CUDA are trademarks or registered trademarks of NVIDIA Corporation. This is an independent project. NVIDIA did not make it, does not sponsor it and does not endorse it.'));
  const cards = text.match(/<li class="card[^]*?<\/li>/g);
  assert.equal(cards.length, 8);
  // A planned course has no Start link. It may have one link, to the issue where people vote for it.
  const vote = /<a class="button quiet" href="https:\/\/github\.com\/snowch-labs\/snowch-labs\.github\.io\/issues\/\d+" aria-label="Vote for [^"]+ on GitHub">Vote<\/a>/;
  for (const card of cards) {
    const planned = card.includes('Planned'), links = card.match(/<a /g)?.length ?? 0;
    if (planned) assert.ok(links === 0 || links === 1 && vote.test(card), card);
    else assert.ok(links > 0 && !vote.test(card), card);
  }
});
test('the count of chapters is shown only when the numbers make sense', () => {
  assert.equal(sentence({chapters: {ready: 5, planned: 16}}), '5 chapters ready. More are planned.');
  assert.equal(sentence({chapters: {ready: 1, planned: 0}}), '1 chapter ready.');
  for (const wrong of [null, [], 'text', {}, {chapters: null}, {chapters: {ready: 5}}, ...[0, -1, 1.5, '5', null].map(ready => ({chapters: {ready, planned: 1}}))]) assert.equal(sentence(wrong), null, JSON.stringify(wrong));
});
