// SPDX-License-Identifier: MIT
// Shows how many chapters of each course are ready. Each course publishes the numbers in its
// own course.json: {"chapters": {"ready": 5, "planned": 16}}. If the file is missing or wrong,
// the text in the page stays. That text has no number, so the page never shows a wrong one.
const whole = number => Number.isSafeInteger(number) && number >= 0;

export function sentence(course) {
  const {ready, planned} = course?.chapters ?? {};
  if (!whole(ready) || !whole(planned) || !ready) return null;
  return `${ready} chapter${ready === 1 ? '' : 's'} ready.${planned ? ' More are planned.' : ''}`;
}

for (const line of globalThis.document?.querySelectorAll('[data-course]') ?? []) {
  fetch(`${line.dataset.course}course.json`, {cache: 'no-cache', credentials: 'omit'})
    .then(reply => reply.ok ? reply.json() : null)
    .then(course => { line.textContent = sentence(course) ?? line.textContent; })
    .catch(() => { /* The text in the page stays. */ });
}
