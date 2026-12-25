<p align="center">
  <img src="docs/images/banner.png" width="100%" alt="Handsel. From first call to agreed project. Below the title, a golden thread makes three loops and ends in a needle.">
</p>

<p align="center">
  <a href="#why-handsel">Why Handsel</a> ·
  <a href="#who-it-is-for">Who it is for</a> ·
  <a href="#what-a-customer-sees">What a customer sees</a> ·
  <a href="#features">Features</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#privacy-and-access">Privacy and access</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

**Handsel is an open source proposal tool for freelancers.** It turns the text of a first call into a proposal that shows its sources. You finish it in one editor, and your customer comments and agrees on one page, without an account.

> [!IMPORTANT]
> **There is no release yet.** The features on this page are built, and you can [run Handsel on your computer](#run-it-on-your-computer). The AI and the emails are not tested with a real service yet, and a lawyer has not checked the agreement. The [roadmap](#roadmap) shows what is left. All pictures show the real app with made-up data. The draft text in them was prepared, not written by a live AI.

## Why Handsel

After a good first call, the work is to write down what was said, add prices and dates, and get a clear yes. The details end up in notes, documents and emails, and later nobody is sure which version was agreed. Handsel keeps the call, the proposal and the yes together.

| The question | Handsel shows |
| --- | --- |
| *Did the customer really ask for this?* | The words from the call, beside the line |
| *What is still missing?* | Each empty price and date, one after the other, before you can send |
| *What changed since the last version?* | The old and the new words of each changed line |
| *What did we agree?* | One exact text that can no longer change, with the name and the time |

Handsel is small on purpose. It ends when the project is agreed, and it leaves out the work that comes after.

## Who it is for

**Handsel is single tenant: one installation serves one freelancer.** You sign in with one access key, and you have as many projects, customers and documents as you need. Another freelancer installs their own copy, with their own database.

It is made to run within the free plans of [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/) and [D1](https://developers.cloudflare.com/d1/platform/limits/). This is a design target: nobody has measured it on a real account yet. You do not need a domain, because you send the links from your own mailbox. Only the optional emails need one.

Handsel is not made for teams, or for several freelancers in one installation.

## What a customer sees

<p align="center">
  <img src="docs/images/customer-page.webp" width="100%" alt="The page of a proposal called Online booking, from Northlight Studio for Saltmarsh Cooking School. A golden thread goes from version 1 to a needle at the words Your signature. Below it are the text of the proposal and a card to agree and sign.">
</p>

The **thread** shows how far you are. Each loop is a step that is done, such as a version or a change that the customer asked for. The needle is at the next step. One sentence says what to do now, such as "Please read “Online booking”, and agree and sign by Fri, Jan 8, 2027."

Your customer opens one personal link and finds all documents that you sent. They can comment on any line, and say if they want it changed before they agree. The page works on a phone, and without scripts.

After a new version, changed lines have a mark, and your customer can see the old words next to the new ones:

<p align="center">
  <img src="docs/images/what-changed.webp" width="100%" alt="Version 2 of the proposal. The item Gift vouchers has the mark Changed. Below its new text are the old text, crossed out, the question of the customer and the answer of the freelancer.">
</p>

## What you see

<table>
  <tr>
    <td width="50%"><img src="docs/images/first-draft.webp" alt="A first draft in the editor. The prices and dates are empty. One item has the mark Check this, because no words from the call belong to it."></td>
    <td width="50%"><img src="docs/images/editor.webp" alt="The editor with a complete proposal. Beside the item Booking and payment are the words from the call that it comes from."></td>
  </tr>
  <tr>
    <td><strong>From a call to a draft.</strong> Paste the text of a call, and the AI fills the empty sections. Prices and dates stay empty for you, and a line without proof says "Check this".</td>
    <td><strong>The proof is beside the line.</strong> You write on the page itself. Select an item to see the words from the call that it comes from.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/projects.webp" alt="The projects list with six projects. Each document has a state, such as Draft, With customer, Your turn or Agreed."></td>
    <td width="50%"><img src="docs/images/agreed.webp" alt="The page of the customer after the agreement. The thread has four loops: version 1, a change that the customer asked for, version 2 and the agreement."></td>
  </tr>
  <tr>
    <td><strong>Whose turn it is.</strong> Each document is a draft, with the customer, your turn, agreed or closed.</td>
    <td><strong>A clear yes.</strong> The page shows who agreed to which version and when. Your customer can print it or save it as a PDF.</td>
  </tr>
</table>

## Features

### You write the proposal

| Feature | What it does |
| --- | --- |
| **One page to write on** | Text, lists, pictures, video links, and items with a price and a date. Type `/` to add something. Handsel adds up the total |
| **Draft from a call** | Paste the text of a call, and the AI writes into the empty sections. It has no field for a price, a date or an effort. If it writes an amount or a date in a text, the line says "Check this". Optional |
| **Words from the source** | Each line of the draft shows the words of the call that it comes from. Handsel checks that these words are really in the call |
| **Other words** | Select a text and ask the AI to make it shorter or clearer, or to make two items from one. Nothing changes until you accept it |
| **What is missing** | A button counts what you must still fill in, and goes to each one |
| **Effort and assumptions** | Notes for each item. Your customer sees them only when you turn them on |
| **Nothing gets lost** | Your text saves by itself. It stays in the browser when the connection fails, and a second tab never overwrites newer text |
| **Paste from Word and Google Docs** | Headings, lists and links stay, and colors and fonts go. The tests use made-up examples. Copies from the real programs are still to be tested |

### Your customer answers

| Feature | What it does |
| --- | --- |
| **Personal link** | Each person gets their own link, with no account. You send it from your own mailbox, and you can replace it |
| **Comments on a line** | Your customer writes below the line that they mean. A change that they ask for stops the agreement until you answer it. If you say yes, they can agree after you send the new version |
| **Questions, options and checklists** | Your customer answers, chooses and ticks on the same page. The answers save while they write |
| **Agreement** | Your customer types their name and agrees to one exact version. You choose the last day for it |
| **Code from an email** | Ask for a code before an agreement, as more proof of who it is. Optional |
| **No, thank you** | A quiet way to refuse, with a reason if they want to give one. They can change their mind |
| **Languages** | The customer's page is in English, German or Arabic, with the page from right to left for Arabic. An AI wrote the German and Arabic texts, and **no native speaker has read them yet**. What you write stays in your language |

### You use good work again

| Feature | What it does |
| --- | --- |
| **Five templates** | Proposal, questionnaire, scope and estimation, technical document, and "Before we start". A new project starts with only the proposal, and you add others when you need them |
| **Your own templates** | Start from an empty page, from one of the five, or from a good document. Each section can have an instruction for the AI in normal words. Try it on an old call first |
| **Saved parts** | Keep an item or a section, and add it to another document with `/` |
| **One scope for each project** | The same items show in each document that uses them, and you change them in one place. Versions that you sent keep their own copy |
| **Your look** | Your customers see your name, logo and color first |
| **PDF and Word** | Save a document as a PDF with the print window of your browser, or download a copy for Word |
| **Email notices** | You get an email about each comment and agreement. Optional |

### Keys

| Key | What it does |
| --- | --- |
| `/` | Adds a heading, list, item, question, option, checklist, picture or video |
| `Enter` | Goes from the title of an item to its details, and then to a new item |
| `Alt` + `↑` or `↓` | Moves the line |
| `Ctrl` or `Cmd` + `K` | Makes a link from the selected text |
| `F8` | Goes to the next missing price or date |

### What is left out

Handsel leaves out meeting recording, page design tools, customer lists for sales, invoices, payments, time tracking and teams.

## How it works

```mermaid
flowchart LR
  you(["You"]) --> app
  customer(["Your customer"]) -- "personal link" --> app
  subgraph cf["Your Cloudflare account"]
    app["Handsel<br/>Hono on Workers"] --> db[("D1 database")]
  end
  app -. "text of a call, when you press the button" .-> ai["The AI that you choose"]
  app -. "notices and codes" .-> mail["Resend"]
```

The dotted lines are optional.

| Part | Choice | Why |
| --- | --- | --- |
| Language | TypeScript | One typed language from database to page |
| Runtime | [Cloudflare Workers](https://developers.cloudflare.com/workers/) | No server to maintain |
| Web framework | [Hono](https://hono.dev/) | Small, and built on web standards |
| Database | [Cloudflare D1](https://developers.cloudflare.com/d1/) | SQL, in the same account as the app. It also holds the pictures |
| Editor | [Tiptap](https://tiptap.dev/) | Open source, and it allows own parts such as an item with a price |
| AI | [Claude](https://platform.claude.com), a service that works like OpenAI, or [Workers AI](https://developers.cloudflare.com/workers-ai/) | Optional, and you choose who gets the text |
| Email | [Resend](https://resend.com/) | Optional |

<details>
<summary><strong>Data model</strong></summary>

<br>

An agreement has no connection to the other tables, so it stays when you delete the project.

```mermaid
erDiagram
  projects ||--o{ people : "has"
  projects ||--o{ documents : "has"
  projects ||--o{ sources : "has calls and answers"
  sources ||--o{ quotes : "prove lines with"
  documents ||--o{ versions : "is sent as"
  versions ||--o| closures : "can be closed by"
  documents ||--o{ comments : "has"
  people |o--o{ comments : "writes"
  documents ||--o{ answers : "has"
  people ||--o{ codes : "gets"
  versions ||--o{ codes : "asks for"
  agreements {
    text body "the full text"
    text hash "its SHA-256"
  }
```

</details>

## Privacy and access

A first call is confidential, and an agreement must be clear. So these rules come first:

- **A personal link is a secret.** It has a part that nobody can guess, and it is not in the database. Anyone who gets a forwarded link can act as that person. You can replace a link, and the old one stops at once. For more proof, turn on the code from an email.
- **Opening a link changes nothing.** An email scanner that opens each link cannot agree for your customer.
- **A customer sees only what you sent.** Drafts, notes and words from the call are not on their page. [Automated tests](test/access.test.ts) check which pages open without your sign-in.
- **A sent version never changes.** The database refuses it. Nobody can agree to an old version, after the last day, or while a change is open.
- **The record of an agreement stays.** It keeps the name, the email address, the company, the time, the full text and its SHA-256 hash, also when you delete the project. You run the server yourself, so it is not independent proof. **A lawyer has not checked if it is enough as a signature**, so use a signed contract where the law asks for one.
- **The AI gets a text only when you press the button.** The page names the service first. With the model that Handsel uses by default, Anthropic keeps texts for 30 days. Tell your customer before you send the text of a call to an AI.
- **Calls are deleted.** Handsel deletes the text of a call 30 days after the project is agreed or closed. You can delete it earlier.
- **Handsel never sends your documents.** With the optional emails, a notice to you contains the comment, and an email to your customer contains only the code and the title of the document.
- **Photos lose their hidden data.** The editor makes a new, smaller picture before the upload, so the place where a photo was taken does not go with it.
- **A video is only a link.** The page contacts YouTube or Loom only when your customer opens it.
- **Test keys stay on your computer.** A live site with the example keys shows no pages until you correct them.
- **Keys and codes are protected.** The database keeps only hashes of sessions and codes. A code works once, for 15 minutes and five tries, and wrong access keys are limited.

## Roadmap

- [x] Approve the plan of the first version
- [x] Choose the theme and approve the clickable design
- [x] Build the editor, with saving, pasting and use with only the keyboard
- [x] Add sending, the customer page, comments, new versions and the agreement
- [x] Add the PDF and the copy for Word
- [x] Add the draft from a call, with words from the source
- [x] Add questions, options and checklists
- [x] Add templates, saved parts, your own look and a sample project
- [x] Add German and Arabic pages, codes from an email, pictures and the AI of Cloudflare
- [ ] Try it with a real AI service and a real Resend account
- [ ] Let native speakers read the German and Arabic texts
- [ ] Let a lawyer check the agreement
- [ ] Write the installation guide
- [ ] Test it with real freelancers and customers
- [ ] Install it on a real Cloudflare account and make the first release

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22.19 or later. You do not need a Cloudflare account for this.

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run setup   # creates the local database
npm run dev
```

Open the address that the last command prints. Sign in with the `ACCESS_KEY` from `.dev.vars`, or select "Try a sample project". The sample needs no key and saves nothing.

`npm run check` runs the linter, the type check and the tests. `npm run test:browser` clicks through the main steps in Chromium. It needs `npx playwright install chromium` once.

### Turn on the AI

Handsel works without an AI. To use one, add these to `.dev.vars`, or as secrets of your Worker:

| Name | What it is |
| --- | --- |
| `AI_KEY` | A key from [Anthropic](https://platform.claude.com), or from the service in `AI_ADDRESS` |
| `AI_ADDRESS` | Optional. The address of a service that works like OpenAI, also one on your own computer |
| `AI_MODEL` | The name of the model. Optional with Anthropic, necessary with `AI_ADDRESS` |

**Without a key:** Cloudflare has its own AI with a [free amount for each day](https://developers.cloudflare.com/workers-ai/platform/pricing/). Remove the `//` before `"ai"` in `wrangler.jsonc`. Handsel then uses a small open model, or the one in `AI_MODEL`. Read [how Cloudflare uses data](https://developers.cloudflare.com/workers-ai/platform/data-usage/) first. It works only on Cloudflare or when you are signed in to it.

`npm run test:ai` checks the drafts of a real AI with twelve made-up calls. It needs `AI_KEY` and costs money, so `npm run check` does not include it. **Nobody has run it with a real AI yet.**

### Turn on emails

Notices for you and codes for your customers need a key from [Resend](https://resend.com) and a domain that you own. Add these to `.dev.vars`, or as secrets of your Worker:

| Name | What it is |
| --- | --- |
| `RESEND_API_KEY` | Your key from Resend |
| `EMAIL_FROM` | The sender, with your domain, such as `Northlight <hello@northlight.example>` |
| `FREELANCER_EMAIL` | Where the news about comments and agreements goes |

Then you can turn on the code on the page of each project. **Nobody has tested this with a real Resend account yet.**

## Install it

There is no installation guide yet. It comes with the first release, as the [roadmap](#roadmap) shows. The [spec of the first version](docs/superpowers/specs/2026-12-25-handsel-first-version-design.md) explains the decisions behind Handsel.

## License

Handsel is open source under the [MIT License](LICENSE).

---

<p align="center">
  Built by <strong>8tomic labs</strong>, a one-person software agency.
</p>
