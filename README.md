# snowch-labs courses

The home page at <https://snowch-labs.github.io/>. The page lists the courses and links to each one.

`site/` holds the whole page. There is no build step.

## Number of chapters

Each course publishes a small file, `course.json`, at the top of its own site:

```json
{"chapters": {"ready": 5, "planned": 16}}
```

`site/counts.mjs` reads that file when someone opens the page, so nothing changes here when a
chapter goes live. If the file cannot be read, the card says that the course page lists the
chapters, and shows no number.

## Add a course

Copy a card in `site/index.html` and change its name, text and addresses. A planned course has
no Start link. It may have a Vote link to a public issue in this repository, where people
give it a 👍 (see Distributed Systems Lab). Then update the tests in `tests/`, which count the cards and the links, and the links in
`site/404.html`.

## Check a change

You need Node.js 22, and Playwright with Chromium for the second command.

```sh
node --test tests/site.test.mjs
node tests/browser.cjs
```

Every pull request runs both. A merge into `main` puts `site/` online, and `tests/live.mjs` then
checks the live site. To go back, revert the pull request.

## Licence

[MIT](LICENSE). Each course has its own licences.
