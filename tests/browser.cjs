// SPDX-License-Identifier: MIT
// The pages in a real browser: node tests/browser.cjs
// NODE_PATH names the folder with Playwright. CHROMIUM names another browser. SHOTS=DIR saves pictures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');

const site = path.join(__dirname, '../site'), FALLBACK = 'The course page lists the chapters.';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8'};
// Stands for GitHub Pages: the site at the root, and 404.html for every other address.
const server = http.createServer((request, response) => {
  const name = request.url === '/' ? 'index.html' : request.url.slice(1), found = fs.readdirSync(site).includes(name), file = found ? name : '404.html';
  response.writeHead(found ? 200 : 404, {'content-type': types[path.extname(file)]}).end(fs.readFileSync(path.join(site, file)));
});

// Runs in the page: what is too wide, too small to touch, cut off or too pale.
function faults() {
  const found = [], parse = text => (text.match(/[\d.]+/g) ?? []).map(Number);
  const light = rgb => rgb.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const back = node => { for (; node; node = node.parentElement) { const color = parse(getComputedStyle(node).backgroundColor); if (color[3] !== 0) return color; } };
  if (document.documentElement.scrollWidth > innerWidth) found.push(`the page is ${document.documentElement.scrollWidth} wide`);
  for (const link of document.querySelectorAll('a')) { const box = link.getBoundingClientRect(); if (box.height < 44 || box.width < 44) found.push(`small link: ${link.textContent}`); }
  for (const node of document.querySelectorAll('body *')) {
    const box = node.getBoundingClientRect();
    if (box.right > innerWidth + .5 || box.left < 0 || node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline') found.push(`cut off: ${node.tagName} ${node.className}`);
    if (![...node.childNodes].some(child => child.nodeType === 3 && child.data.trim())) continue;
    const [a, b] = [light(parse(getComputedStyle(node).color)), light(back(node))].sort((x, y) => y - x), ratio = (a + .05) / (b + .05);
    if (ratio < 4.5) found.push(`contrast ${ratio.toFixed(2)}: ${node.textContent.trim().slice(0, 30)}`);
  }
  return found;
}

(async () => {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const root = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch({executablePath: process.env.CHROMIUM || undefined});
  // Opens a page. `answers` holds what each course's course.json answers.
  async function open(address, options, answers = {}) {
    const context = await browser.newContext(options), page = await context.newPage(), seen = [], errors = [];
    page.on('request', request => seen.push(request.url()));
    page.on('pageerror', error => errors.push(String(error)));
    await page.route('**/course.json', route => {
      const answer = answers[new URL(route.request().url()).pathname.split('/')[1]];
      return answer === 'no network' ? route.abort() : answer === undefined ? route.fulfill({status: 404, contentType: 'text/html', body: 'Not found'}) : route.fulfill({contentType: 'application/json', body: answer});
    });
    await page.goto(root + address, {waitUntil: 'networkidle'});
    return {context, page, seen, errors, counts: () => page.locator('[data-course]').allTextContents()};
  }
  const good = {'c-foundry': '{"chapters": {"ready": 2, "planned": 68}}', 'riscv-assembly-lab': '{"chapters": {"ready": 5, "planned": 16}}', 'gpu-python-lab': '{"chapters": {"ready": 1, "planned": 30}}', 'xv6-lab': '{"chapters": {"ready": 1, "planned": 14}}'};
  try {
    for (const colorScheme of ['light', 'dark']) for (const width of [320, 390, 820, 1200]) for (const address of ['', 'no/such/page']) {
      const {context, page, seen, errors} = await open(address, {colorScheme, viewport: {width, height: 844}, deviceScaleFactor: 2}, good);
      assert.deepEqual(await page.evaluate(faults), [], `${address} ${width} ${colorScheme}`);
      if (process.env.SHOTS && width > 320) await page.screenshot({path: path.join(process.env.SHOTS, `${address && '404-'}${width}-${colorScheme}.png`), fullPage: true});
      // Text at 200 %, without the help that a zoomed page gets from its narrower layout.
      await page.evaluate(() => { document.documentElement.style.fontSize = '212%'; });
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), '33.92px');
      assert.deepEqual(await page.evaluate(faults), [], `${address} ${width} ${colorScheme}, text at 200 %`);
      assert.ok(seen.every(url => url.startsWith(root)), seen.join(' '));
      assert.deepEqual(errors, []);
      assert.deepEqual((await context.storageState()), {cookies: [], origins: []});
      await context.close();
    }
    console.log('ok   layout, touch size, contrast, text at 200 %, no other site, nothing kept');

    let opened = await open('', {}, good);
    assert.deepEqual(await opened.counts(), ['2 chapters ready. More are planned.', '5 chapters ready. More are planned.', '1 chapter ready. More are planned.', '1 chapter ready. More are planned.', FALLBACK, FALLBACK]);
    const focus = [];
    for (let i = 0; i < 12; i++) {
      await opened.page.keyboard.press('Tab');
      focus.push(await opened.page.evaluate(() => { const style = getComputedStyle(document.activeElement); return [document.activeElement.getAttribute('href'), style.outlineStyle, style.outlineWidth].join(' '); }));
    }
    assert.deepEqual(focus, ['/', '/c-foundry/', '/riscv-assembly-lab/', '/gpu-python-lab/', '/xv6-lab/', '/network-lab/', '/load-balancing-lab/', 'https://github.com/snowch-labs/snowch-labs.github.io/issues/12', 'https://github.com/snowch-labs/snowch-labs.github.io/issues/9', 'https://github.com/snowch-labs/snowch-labs.github.io', '/LICENSE.txt', '/course-and-lab-shared/'].map(href => `${href} solid 3px`));
    assert.deepEqual(await opened.page.getByRole('link', {name: /^Start /}).evaluateAll(links => links.map(link => link.ariaLabel)), ['Start C Foundry', 'Start RISC-V Assembly', 'Start GPU Programming in Python', 'Start Operating Systems with xv6', 'Start Network Lab', 'Start Load Balancing Lab']);
    await opened.context.close();
    console.log('ok   counts, and every link by keyboard with a visible focus');

    for (const [answers, wanted] of [
      [{}, [FALLBACK, FALLBACK, FALLBACK, FALLBACK, FALLBACK, FALLBACK]],
      [{'c-foundry': 'no network', 'riscv-assembly-lab': '<html>'}, [FALLBACK, FALLBACK, FALLBACK, FALLBACK, FALLBACK, FALLBACK]],
      [{'c-foundry': '{"chapters": {"ready": "2"}}', 'riscv-assembly-lab': good['riscv-assembly-lab']}, [FALLBACK, '5 chapters ready. More are planned.', FALLBACK, FALLBACK, FALLBACK, FALLBACK]],
    ]) {
      opened = await open('', {}, answers);
      assert.deepEqual(await opened.counts(), wanted);
      assert.deepEqual(opened.errors, []);
      await opened.context.close();
    }
    opened = await open('', {javaScriptEnabled: false}, good);
    assert.deepEqual(await opened.counts(), [FALLBACK, FALLBACK, FALLBACK, FALLBACK, FALLBACK, FALLBACK]);
    await opened.context.close();
    console.log('ok   without the numbers or without scripts, the text has no number');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
