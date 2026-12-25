# Handsel

**From first call to agreed project.** Handsel is an open source tool for freelancers. It turns a meeting transcript into a proposal that shows its sources. The freelancer finishes it in one editor, and the customer comments and agrees on one page.

![The editor with a proposal, and the details of one item beside it](docs/editor.png)

> [!IMPORTANT]
> Handsel is not released yet. It has no installation guide, and real people have not tested it. A lawyer has not checked the agreement.

## What works now

- Sign in with one access key, and create a project that starts with a proposal.
- Write on the page itself: text, lists, video links, and items with a price and a date.
- Your text saves by itself. It stays in the browser when the connection fails, and a second tab never overwrites newer text.
- Paste from Word and Google Docs without their colors and fonts. The tests use made-up examples. Copies from the real programs are still to be tested.
- See what is missing before you can send.
- Send a version. Each person gets their own link, and you send it from your own mailbox. The text of a sent version never changes.
- The customer opens one page without an account. They comment on a line, see what changed, and agree with their name. This page works without scripts.
- Save a document as a PDF with the print window of your browser, or download a copy for Word.
- Get an email about each comment and agreement. This is optional and needs a free [Resend](https://resend.com) key.

## Keys

| Key | What it does |
| --- | --- |
| `/` | Adds a heading, list, scope, item or video |
| `Enter` | Goes from the title of an item to its details, and then to a new item |
| `Alt` + `↑` or `↓` | Moves the line |
| `Ctrl` or `Cmd` + `K` | Makes a link from the selected text |
| `F8` | Goes to the next missing price or date |

## Try it on your computer

You need Node.js 22.19 or newer.

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run setup
npm run dev
```

Open the address that the last command shows. The access key is in `.dev.vars`.

To run the tests: `npm run check`, and `npm run test:browser` after `npx playwright install chromium`.

## Documents

- [Spec of the first version](docs/superpowers/specs/2026-12-25-handsel-first-version-design.md)
- [Build plan of the editor](docs/superpowers/plans/2026-12-25-editor.md)

License: [MIT](LICENSE)
