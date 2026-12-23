// SPDX-License-Identifier: MIT
// After a deploy: Pages serves the files of site/, and every course on the page opens.
import fs from 'node:fs';
import {sentence} from '../site/counts.mjs';

const ROOT = 'https://snowch-labs.github.io/', site = new URL('../site/', import.meta.url);
const get = async address => {
  const reply = await fetch(address, {cache: 'no-store', signal: AbortSignal.timeout(30_000)});
  return {status: reply.status, body: Buffer.from(await reply.arrayBuffer())};
};
async function problems() {
  const found = [], look = async (address, wrong) => {
    try { const reply = await get(address); if (wrong(reply)) found.push(`${address} (${reply.status})`); } catch (error) { found.push(`${address} (${error.message})`); }
  };
  for (const name of fs.readdirSync(site)) await look(`${ROOT}${name}?t=${Date.now()}`, ({body}) => !body.equals(fs.readFileSync(new URL(name, site))));
  await look(`${ROOT}?t=${Date.now()}`, ({status}) => status !== 200);
  await look(`${ROOT}no-such-page-${Date.now()}`, ({status, body}) => status !== 404 || !body.equals(fs.readFileSync(new URL('404.html', site))));
  for (const [, address] of fs.readFileSync(new URL('index.html', site), 'utf8').matchAll(/href="\/([^"]+\/)"/g)) await look(ROOT + address, ({status}) => status !== 200);
  return found;
}
let found;
// Pages can serve old files for some minutes.
for (const seconds of [0, 15, 30, 60, 120, 240, 420]) {
  await new Promise(done => setTimeout(done, seconds * 1000));
  found = await problems();
  if (!found.length) break;
}
if (found.length) { console.error('These addresses do not answer as they should:\n' + found.join('\n')); process.exit(1); }
console.log('Every file and every course answers as it should.');
// A missing count does not fail the check: the page then has a text without a number.
for (const [, course] of fs.readFileSync(new URL('index.html', site), 'utf8').matchAll(/data-course="\/([^"]+)"/g)) {
  const text = await get(`${ROOT}${course}course.json`).then(({body}) => sentence(JSON.parse(body))).catch(() => null);
  console.log(text ? `${course} ${text}` : `::warning::${course}course.json gives no number of chapters`);
}
