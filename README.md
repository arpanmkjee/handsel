# Handsel

**From first call to agreed project.** Handsel is an open source tool for freelancers. It turns a meeting transcript into a proposal that shows its sources. The freelancer finishes it in one editor, and the customer comments and agrees on one page.

![The editor with a proposal, and the details of one item beside it](docs/editor.png)

> [!IMPORTANT]
> Handsel is not released yet. It has no installation guide, and real people have not tested it. A lawyer has not checked the agreement.

## What works now

- Sign in with one access key, and create a project that starts with a proposal.
- Write on the page itself: text, lists, pictures, video links, and items with a price and a date.
- Your text saves by itself. It stays in the browser when the connection fails, and a second tab never overwrites newer text.
- Paste from Word and Google Docs without their colors and fonts. The tests use made-up examples. Copies from the real programs are still to be tested.
- Paste the text of a call, and the AI writes a first draft into the empty sections. Each line shows the words of the call that it comes from. A line without a true source says "Check this". The AI never writes a price, a date or an effort. This is optional.
- Ask questions, offer options to choose from, and share a checklist. The customer answers on the same page.
- Start from five templates, or write your own with an instruction for the AI in each section. Keep good parts and use them again with `/`.
- Show your customers your own name, logo and color.
- Try a sample project without a key. It saves nothing.
- See what is missing before you can send.
- Send a version. Each person gets their own link, and you send it from your own mailbox. The text of a sent version never changes.
- The customer opens one page without an account. They comment on a line, see what changed, and agree with their name. This page works without scripts.
- Choose the language of the customer’s page: English, German or Arabic. An AI wrote the German and Arabic texts, and **no native speaker has read them yet**.
- Ask for a code from an email before an agreement. This is optional.
- Save a document as a PDF with the print window of your browser, or download a copy for Word.
- Get an email about each comment and agreement. This is optional.

## Keys

| Key | What it does |
| --- | --- |
| `/` | Adds a heading, list, item, question, option, checklist, picture or video |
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

## Emails are optional

Handsel never sends your documents. It can tell you about news, and it can send a code to your customer. Both need a key from [Resend](https://resend.com) and a domain that you own. Add these to `.dev.vars`, or as secrets of your Worker:

| Name | What it is |
| --- | --- |
| `RESEND_API_KEY` | Your key from Resend |
| `EMAIL_FROM` | The sender, with your domain, such as `Northlight <hello@northlight.example>` |
| `FREELANCER_EMAIL` | Where the news about comments and agreements goes |

Then turn on the code on the page of a project. A code works for 15 minutes and five tries. **Nobody has tested this with a real Resend account yet.**

## The AI is optional

Handsel works without an AI. To use one, add these to `.dev.vars`, or as secrets of your Worker:

| Name | What it is |
| --- | --- |
| `AI_KEY` | A key from [Anthropic](https://platform.claude.com), or from the service in `AI_ADDRESS` |
| `AI_ADDRESS` | Optional. The address of a service that works like OpenAI, also one on your own computer |
| `AI_MODEL` | Optional with Anthropic. The name of the model |

**Without a key:** Cloudflare has its own AI with a [free amount for each day](https://developers.cloudflare.com/workers-ai/platform/pricing/). Remove the `//` before `"ai"` in `wrangler.jsonc`. Handsel then uses a small open model, or the one in `AI_MODEL`. Read [how Cloudflare uses data](https://developers.cloudflare.com/workers-ai/platform/data-usage/) first. It works only on Cloudflare or when you are signed in to it. **Nobody has tested it with the real AI yet.**

- The text of a call goes only to the service that you choose, and only when you press the button. The page names the service first.
- Anthropic keeps texts for 30 days with the model that Handsel uses by default. Tell your customer before you send the text of a call to an AI.
- Handsel deletes the text of a call 30 days after the project is agreed or closed. You can delete it earlier.
- `npm run test:ai` checks the drafts of a real AI with twelve made-up calls. It needs `AI_KEY` and costs money, so `npm run check` does not include it. **Nobody has run it with a real AI yet.**

## Documents

- [Spec of the first version](docs/superpowers/specs/2026-12-25-handsel-first-version-design.md)
- [Build plan of the editor](docs/superpowers/plans/2026-12-25-editor.md)

License: [MIT](LICENSE)
