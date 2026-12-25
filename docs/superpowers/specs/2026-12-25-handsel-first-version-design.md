# Handsel first version spec

25 December 2026 · Arpan Mukherjee · Approved on 25 December 2026

**Handsel takes a freelancer from the first call to an agreed project, with one editor for the freelancer and one page for the customer.**

## What changed in this review

The earlier spec treated five documents as five tools. That gave each side too many screens, states and buttons. They are now five templates for one kind of document. A project starts with a proposal only, and the freelancer adds others if they are needed.

| Before | Now | Why |
| --- | --- | --- |
| Five document types, each with its own rules | One document made of parts, with five templates and the freelancer’s own | One thing to learn |
| Form with a preview beside it | The freelancer writes directly on the page that the customer sees | No difference between editing and result |
| Six screens | Four: Projects, Editor, Settings and the customer page | Less to find |
| Seven states | Five: Draft, With customer, Your turn, Agreed, Closed | Each state says who acts next |
| Question, change request, accept, sign | Comment and Agree | Two choices for the customer |
| Compare any two versions | See what changed since your last visit | The only comparison a customer needs |
| Price calculated from a day rate | The freelancer types the price; Handsel adds the totals | Less to set up |

**Last in the first release:** email codes, German and Arabic pages, images inside documents, and Cloudflare’s own AI as a fallback. They stay in the first release and are built after everything else.

## Purpose

Handsel is open source, helps freelancers and shows the engineering quality of 8tomic labs. It is not a business.

**For the freelancer:** paste a call, correct the draft, send it, and always know whose turn it is.

**For the customer:** open one link, understand it in seconds, comment on a line, and agree. No account and nothing to learn.

**It fails if** the AI invents a price, a date or a promise that reaches a customer, or if a customer agrees to a text that is different from the one they read.

**Not in this version:** page design tools, meeting recording, AI video, guided tour, CRM, invoices, time tracking, payments, teams.

## How it works

1. **Start.** Create a project with the customer’s name. The proposal is on, and other templates are one click away. Paste the transcript or notes.
2. **Write.** The draft appears on the page. Prices, dates and effort are empty and easy to see.
3. **Send.** Handsel gives one personal link for each person. The freelancer sends it from their own mailbox, so no domain is necessary.
4. **Discuss.** The customer comments on a line. The freelancer replies or changes the line, and sends the new version.
5. **Agree.** The customer types their name and agrees to one exact text.

## Templates

Each document is a page of parts. The freelancer can add any part to any document.

| Part | What it holds |
| --- | --- |
| Text | Headings, text, lists, links and a video link |
| Scope and estimation | Items with details, price, date, effort and assumptions |
| Questions | Short text, long text, one choice or many choices |
| Options | Two or three choices side by side, such as cloud hosting |
| Checklist | Points with an owner and a date |

**Handsel comes with five templates. Only the proposal is on in a new project.** The freelancer turns on others when the project needs them. The customer sees only documents that were sent.

| Template | In a new project | Starts with | The customer’s one action |
| --- | --- | --- | --- |
| Proposal | On | Text, scope and estimation, terms | Agree and sign |
| Questionnaire | Off | Questions | Send answers |
| Scope and estimation | Off | Scope and estimation | Agree |
| Technical document | Off | Text about parts, data and security; hosting options | Agree |
| Before we start | Off | Checklist for access, contacts, content and first payment | Complete the list |

### Custom templates

The freelancer can make a template from nothing, copy one of the five and change it, or save a good document as a template. All templates work in the same way, so the five are also examples.

- A template has a name, a list of sections and the customer’s one action.
- Each section has a title, the kind of part, and an **instruction for the AI** in normal words. The instruction says what to include, what to leave out and how to write it.
- A section can also hold fixed text, such as payment terms. The AI never changes fixed text.
- If the call has nothing for a section, the AI leaves it empty and says “Nothing about this in the call”. It does not invent content.
- “Try it” writes a draft from an old or sample transcript, so the freelancer can improve an instruction before using it.
- The freelancer can choose which templates are on in each new project.
- A change to a template never changes documents that already exist.

Example of a section:

| Title | Part | Instruction for the AI |
| --- | --- | --- |
| What you told us | Text | Describe the customer’s problem in two or three sentences, with their own words. Do not mention our solution. |

The template is written in the same editor as a document, with the instruction beside each section.

### Rules for all documents

- **One scope for each project.** The scope part shows the same items in each document. The freelancer changes them in one place, and a version that was sent keeps its own copy.
- **If the scope changes later**, documents that use it show “The scope changed”. Handsel never sends an update without the freelancer.
- **Effort and assumptions are hidden from the customer at first.** One switch on the scope part shows them.
- **Hosting options** hold monthly cost, effort, account owner and limits. The freelancer enters each cost with its date and a link to the price page.
- **“Agree” and “Agree and sign” keep the same record.** Only the words on the page are different.
- **Passwords do not belong in the checklist.** The page says so, and tells the customer to invite the freelancer to the account.

## The editor

The editor is the main feature of the product. It must feel like writing on a clean page, not like filling in a form.

### What makes it excellent

1. **The page is the document.** The freelancer clicks any text, price or date on the real page and changes it there. “View as customer” hides the tools.
2. **From a messy call to a page.** The freelancer pastes a transcript, and the draft appears part by part. They can write immediately and do not wait for the end.
3. **The proof is beside the line.** Select a scope item, and the words from the call or the answer show beside it. An item without a source has a clear mark.
4. **It shows what is missing.** “3 things before you can send” goes to each empty price, date or unconfirmed item. One key goes to the next one.
5. **Everything is one key away.** Type `/` to add a part, an item or a saved text. Drag or use the keyboard to move things.
6. **Help on the exact words.** Select text and ask the AI to make it shorter, clearer or two items. The result shows as a change that the freelancer accepts or refuses.
7. **Comments are on the line they are about.** The freelancer reads the customer’s words there, and replies or changes the line in place.
8. **Good work is used again.** Save any part or item, and insert it in the next project. Copy a complete document to a new customer.
9. **Nothing is lost.** It saves without a button, and undo also covers AI changes. After a lost connection, the text is still there.

### What the freelancer sees

The page is in the center. A narrow side area shows only what belongs to the selected line: its source, its comments or the AI help. The top has the document name, its state, “View as customer” and one main button. There is no permanent toolbar; formatting appears when text is selected.

### How we know that it is good

These targets are proposed and must be tested:

- A new user sends a first proposal from a one-hour transcript in 15 minutes or less.
- Typing stays immediate in a document with 100 items: 50 ms or less for each key.
- Text is saved within 2 seconds after a pause.
- All actions work with the keyboard alone.
- Text pasted from Word or Google Docs keeps headings, lists and links.
- On a phone, the freelancer can correct text, answer a comment and send.
- If the same document is open in two tabs, the older tab cannot overwrite newer text without a warning.

### Technology for the editor

| Approach | For | Against |
| --- | --- | --- |
| **Tiptap core (proposed)** | [MIT license](https://www.npmjs.com/package/@tiptap/core), built on ProseMirror, supports own parts such as a scope item | Adds a build step for scripts |
| ProseMirror directly | Full control | More work for the same result |
| Own forms, as in Dayline | No library | Cannot give the experience above |

This is the one place where Handsel is different from Dayline: the editor needs scripts. The customer page still works without them.

## The customer page

- **One link for each person and project.** It opens one page with all documents that were sent, the newest first.
- **One sentence at the top** says what to do now, such as “Please read the proposal and agree by Friday.”
- **One main button**, from the table of templates. The only other action is Comment.
- **Comment on a line.** The customer selects a line and writes. One tick says “I want this changed before I agree”.
- **After a new version**, changed lines have a mark, and “Show what changed” shows the old and new words.
- **Answers save while the customer writes**, and they can stop and continue later.
- **“No, thank you”** is a quiet link at the end, with an optional reason.
- It must work well on a phone, and it prints or saves as a PDF.
- The freelancer can download each document from the editor as PDF or DOCX. The PDF looks the same as the customer page. The DOCX is a copy for Word: it keeps headings, text, tables and prices, with a simpler layout. Changes in it do not come back to Handsel, and the customer agrees only on the Handsel page.

**Target (proposed):** a person who sees the page for the first time can say what it is, what it costs and what to do next within 10 seconds.

## Rules

### States

| State | Meaning |
| --- | --- |
| Draft | Not sent |
| With customer | The customer must act |
| Your turn | A comment, an answer or a change waits for the freelancer |
| Agreed | The customer finished their action |
| Closed | Declined, expired or withdrawn; a new version opens it again |

### Before sending

Handsel stops the send if a scope item has no price or date, unless it is marked “included” or “no date”. It also stops for an unconfirmed item from the AI and a change that has no reply. A document with “Agree and sign” needs an expiry date. A scope that is sent alone can leave prices empty.

### Agreement

- A sent version never changes. The database refuses it.
- Nobody can agree while a requested change is open, or while a promised change is not sent.
- Only the newest version can be agreed to, and only one time.
- The record keeps the name, email, company, time, full text and its SHA-256 hash. It stays if the project is deleted.

### Links and sign-in

- The link is a secret for one person. The freelancer can replace it, and the old one stops at once. Anyone who gets a forwarded link can act as that person, and the record says that a personal link was used.
- Opening a link never changes anything, so an email scanner cannot agree.
- The freelancer signs in with one long access key from the installation. Attempts are limited.
- With a free Resend key, Handsel emails the freelancer about new activity. The freelancer tells the customer about news with a short text to copy.

### AI

- It uses the freelancer’s own key for the Claude API or a service with an OpenAI-compatible address. The key is a server secret. Without a key, everything except the AI help works.
- It can write drafts, suggest questions and improve selected text. It never sends anything.
- It has no field for a price, a date or effort. If it writes an amount or a date in a text, Handsel marks it for the freelancer.
- Handsel checks that each source quote is really in the transcript or the answers.
- Before the first use, the page names the AI service that gets the text. An instruction inside a transcript is treated as text. An instruction in a template guides the AI, but it cannot turn off the rules about prices, dates, effort and sources.
- If the AI fails, the pasted text stays, and the freelancer can try again or write by hand.

### Private data

Transcripts, notes and source words are deleted 30 days after the project is agreed or closed. The freelancer can delete them earlier. Source words never appear on the customer page, in its HTML, in print or in a downloaded file.

## Look

Handsel takes these choices from Dayline: one picture that carries real information, one status sentence, large serif headings, calm white cards, large controls and buttons that say what happens. The freelancer’s logo and color come first on the customer page.

**The theme is Thread.** One thread runs from the first call to the agreement, and each document is a knot on it. The colors are deep green, off-white and brass. On a phone, the names of the steps must stay easy to read.

## Data and technology

TypeScript, Hono, Cloudflare Workers and D1, as in Dayline, on a free `workers.dev` address. One installation serves one freelancer. MIT license.

| Table | Holds |
| --- | --- |
| `projects` | Customer, title, scope and estimation |
| `people` | Name, email and personal link for a project |
| `documents` | Template, title, state and current draft |
| `versions` | Frozen content of each version that was sent |
| `comments` | Words, line, whether a change is wanted, reply |
| `answers` | Replies to questions and ticks on checklists |
| `agreements` | The permanent record, with no connection to the other tables |
| `sources` | Transcript and notes, with a delete date |
| `library` | Templates with their sections and instructions, saved parts and items |
| `settings` | Name, logo, color and standard texts |

The content of a document is one structured text in which each line has a fixed identity. Comments, sources and comparison all use this identity.

## How it proves quality

- **A sample project without a key.** A visitor tries the editor and the customer page with made-up data. It runs in the browser and saves nothing.
- **Published AI tests.** At least 10 made-up transcripts with traps, such as spoken prices, vague dates, hidden instructions and a template that asks for a price.
- **Agreement tests.** They try to change an agreed text, agree to an old version and agree two times at once. Each attempt must fail.
- **Editor tests.** They cover typing, paste, undo, a lost connection, two tabs and use with only the keyboard.
- **Real people.** Three freelancers and three customers try it before the release (proposed).

## Order of work

1. Make one real project by hand from a transcript, to learn what the parts must hold. Try Quote and Sign with it, to learn from it.
2. Agree on the theme, then make a clickable design of the editor and the customer page.
3. Build the editor first, because it is the main feature and the largest risk.
4. Build sending, comments, new versions, agreement and the PDF and DOCX download.
5. Build the AI draft with template instructions, sources and questions.
6. Add options, checklist, custom templates, library and sample.
7. Add the last group: email codes, German and Arabic pages, images, and Cloudflare’s own AI. Then write the installation command and guide, test with real people, and release.

## Open points

- **For Arpan:** one real transcript, or the choice to start with a made-up one.
- **For a lawyer:** whether the agreement is a sufficient signature in each country where it is used. The freelancer runs the server, so the record is not independent proof.
- **Name:** trademarks are not checked.
