# Handsel first version spec

25 December 2026 · Arpan Mukherjee · Approved on 25 December 2026

Handsel turns a meeting transcript into a scope that shows its sources, and handles each change request until the customer signs. This spec builds on the [approved plan](https://claude.ai/artifact/CWmCwaKPJxmpZapj2m6HZ9). Points marked **(proposed)** are new here and are not in that plan.

## Purpose

Handsel helps freelancers make offers, and it shows the engineering quality of 8tomic labs. It is not a business.

**Goals**

- A freelancer gets from a transcript to an offer that is ready to check, with the source words beside each scope item.
- A customer can ask, request a change on one item, see what changed, and sign on one page.
- A signed text can never change.
- A freelancer can install it at no cost, without buying a domain.

**Not in this version:** design editor, meeting recording, AI-generated video, guided tour, CRM, invoices, time tracking, card payments, teams.

**It fails if** the AI invents a price, a date or a promise that reaches a customer, or if a customer signs a text that is different from the one they read.

## Fixed points

- One installation serves one freelancer.
- The project lives on GitHub under the MIT license. No domain is bought. The app runs on a free `workers.dev` address.
- Handsel is separate from Dayline and does not need it.
- The AI never sends anything and never sets a price or a date.

## Approaches

### How to build it

The approved plan chose a new app that copies parts of [Dayline](https://github.com/arpanmkjee/dayline).

| Approach | For | Against |
| --- | --- | --- |
| **New app with parts of Dayline (chosen)** | Tested parts, MIT license, free hosting | Shared fixes must be made in two places |
| Add to [Quote and Sign](https://github.com/quoteandsign/quoteandsign) | Templates and signatures exist | AGPL license, and less proof of your own engineering |
| Add to Dayline | One installation | Mixes the time before and after the sale |

### How a customer proves who they are

**Arpan chose the personal link with an optional email code.** The plan asks for a code by email. [Resend sends to other people only from a verified domain](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain), and [Cloudflare’s free plan sends only to verified addresses](https://developers.cloudflare.com/changelog/post/2026-11-24-email-sending-workers-free/). A freelancer without a domain could not use the plan as written.

| Approach | Needs a domain | Trade-off |
| --- | --- | --- |
| **Personal link, email code optional (chosen)** | No | Two modes to test |
| Email code always | Yes | Stronger proof, but fewer freelancers can install it |
| Personal link only | No | Smallest build, but anyone with a forwarded link can sign |

## From transcript to signature

1. The freelancer selects a customer, pastes the transcript and adds notes.
2. The AI writes the sections and scope items. Each item has the words of the meeting that it came from.
3. The freelancer edits the draft and fills in each price and date.
4. Handsel checks the draft. If it passes, the freelancer sends version 1.
5. Handsel shows one personal link for each person, with a short text to copy. The freelancer sends it from their own mailbox.
6. The customer asks a question, requests a change, declines or signs.
7. The freelancer answers each request. Accepted changes go into the next version, and the customer sees the differences.
8. The customer signs the newest version. Both sides can print it or save it as a PDF.

### Checks before sending (proposed)

An offer cannot be sent while one of these is true:

- An item has no price and is not marked “included”.
- An item has no date and is not marked “no date”.
- An item from the AI has no matching source words, and the freelancer has not confirmed it.
- A change request has no answer.
- The expiry date is empty or in the past.

### States of an offer

| State | Meaning | What can happen next |
| --- | --- | --- |
| Draft | Never sent | Sent |
| Sent | The customer can act | Change requested, signed, declined, expired, withdrawn |
| Change requested | At least one request is open | Sent, when all requests have an answer |
| Signed | Final | Nothing |
| Declined | The customer said no, with an optional reason | Sent, as a new version |
| Expired or withdrawn (proposed) | The page opens, but nobody can sign | Sent, as a new version |

### Change requests

A request belongs to one item or to the complete offer. The freelancer has three answers: accept, accept with a different price, or refuse with a reason.

Proposed rules:

- Nobody can sign while a request is open. The customer can withdraw their own request.
- If all requests are refused, the same version stays open and no new version is necessary.
- A question does not block the signature.

### What changed

Each item keeps the same identity in all versions. The page marks items as new, removed or changed, and shows the changed words, price and date. It compares with the version before, and the customer can select an older one (proposed).

### Screens

| Screen | Who | What it does |
| --- | --- | --- |
| Offers | Freelancer | Lists each offer with its state and unread messages |
| New offer | Freelancer | Takes the customer, transcript and notes |
| Edit offer | Freelancer | Shows sections, scope and prices, with source words beside each item |
| Requests | Freelancer | Answers questions and change requests |
| Template and settings | Freelancer | Holds logo, color, standard sections, language and AI connection status |
| Offer page | Customer | Shows the offer, what changed, an optional video, and the actions |

The source words never show on the offer page, in its HTML or in the PDF. A video from YouTube or Loom loads only after a click.

## Design

Handsel makes the same kind of design choices as Dayline, but has its own theme. No design work starts before this spec is approved.

### What Handsel takes from Dayline

| Choice in Dayline | The same choice in Handsel |
| --- | --- |
| One picture carries real information: the sun stands above today | One picture shows where the offer stands, from the call to the signature |
| One sentence gives the status, made from real data | “Version 2. One item changed. Sign by Friday.” |
| Cards answer the client’s own questions | “What do I get?”, “What does it cost?”, “What changed?” |
| One card stands out: what the client must do | The next action of the customer stands out |
| “Your customer sees” is beside the form | The same preview is beside the offer editor |
| Buttons say what happens, such as “Publish and email customer” | “Send version 2”, “Sign this offer” |
| Expressive picture at the top, calm page below | The same |
| Large serif headings, plain sans-serif text of 17 px | The same contrast; the fonts depend on the theme |
| White cards with thin borders and round corners on a warm background | The same shapes; the colors depend on the theme |
| Controls at least 44 px high, a clear focus ring, less motion on request, right to left for Arabic | The same |
| Pages work without scripts, and fonts come from the app itself | The same |

### What must be different (proposed)

- **The freelancer’s brand comes first on the offer page.** Their logo and color lead there. The Handsel theme leads on the freelancer’s screens, the sample and the public page.
- **Any brand color must stay readable.** Handsel uses the color for accents and selects dark or light text on it.
- **The offer must print well.** On paper the picture becomes small, and the scope, prices and signature come first.

### Theme

**This choice is open.** A handsel is a gift or first payment that brings luck at the start of something new. Each direction below can carry real information, as the sun does in Dayline.

| Direction | Idea | Information it carries | Risk |
| --- | --- | --- | --- |
| **Thread (proposed)** | One thread runs from the first call to the signature. Deep green, ivory and brass | Each version is a knot, an open request is a loose end, and the signature ties it | Must stay simple to read |
| Letter and seal | A fine letter with ink and a wax seal. Ivory, ink blue and dark red | The seal closes at the signature | Looks traditional, and shows only signed or not signed |
| First coin | The first coin of the day, for luck. Brass on dark blue | The coin fills as the offer moves forward | Puts money before the work |

## Links, codes and sign-in

- **Personal link.** Each person at the customer gets their own secret link for one offer. The freelancer can replace it, and the old link stops at once.
- **Without email codes.** The link opens the offer and allows all actions as that person. To sign, the person types their full name and confirms that they accept this version.
- **With email codes.** The link only opens the offer. Each action needs a code that goes to the email address of that person. This mode needs a domain that is verified in Resend.
- **The record says which mode was used**, so nobody reads a link signature as a stronger proof than it is.
- **Freelancer sign-in.** The installation makes one long access key. The freelancer signs in with it, so no email is necessary. The number of attempts is limited.
- **Notices.** The Offers screen always shows new activity. With a free Resend key, Handsel also emails the freelancer at the address of their own Resend account, which needs no domain.

The access key, the full-name step and the notices are proposed.

**News for the customer (proposed).** The same personal link always shows the newest version and all answers. Without a verified domain, Handsel cannot email the customer, so it gives the freelancer a short text to send. With one, Handsel emails the customer about each answer and new version.

Link pages tell search engines not to list them, and they do not pass their address to other sites. Opening a link never changes anything, so an email scanner cannot sign.

## AI draft

**Connections.** Handsel supports the Claude API and any service with an OpenAI-compatible address. Cloudflare’s own AI is the fallback. Without AI, the freelancer fills in the template by hand. The key is a server secret and is never in the database or the browser.

**What the AI returns.** It returns sections and items as structured data. Each item has a title, a description and an exact quote. The structure has no field for a price or a date.

**What Handsel checks (proposed)**

- It looks for each quote in the transcript or notes, and ignores only differences in spaces and capital letters. An item without a match is marked “No source found”.
- It marks each amount of money or date in the text that the AI wrote. The freelancer must keep or remove it.
- It treats the transcript as data. The AI has no tools, so an instruction in a transcript cannot send or change anything.

**Language (proposed).** The draft is in the customer’s language: English, German or Arabic. The source words stay in the language of the meeting.

**Limits (proposed).** A transcript can have up to 200,000 characters. A longer one is refused with a clear message and is never cut in silence. If the AI fails or its answer has the wrong form, the transcript stays saved, and the freelancer can try again or continue by hand.

**Privacy.** The New offer screen names the AI service that will get the transcript, before anything is sent to it.

## Data

| Table | Holds | Belongs to |
| --- | --- | --- |
| `customers` | Company name and language |  |
| `people` | Name and email address | A customer |
| `templates` | Logo, color, standard sections, tax note |  |
| `offers` | Title, state, currency, expiry date, video link | A customer and a template |
| `offer_links` | Hash of the secret, replaced or active | An offer and a person |
| `sources` | Transcript or notes, with a delete date | An offer |
| `versions` | Number, date sent, sections, logo and color as sent | An offer |
| `items` | Item identity, text, price, date | A version |
| `item_sources` | Source words and confirmation | An item and a source |
| `messages` | Question or change request, answer, result | A version, a person and maybe an item |
| `signatures` | Name, email, company, time, mode, full signed text and its SHA-256 hash | No link, so it stays if the offer is deleted |

Proposed rules:

- An offer has at most one draft version. Database triggers refuse each change to a sent version, its items or a signature.
- One database step checks that the version is the newest, has no open request and is not expired, and then stores the signature. Two people cannot both sign.
- Money is stored in the smallest unit of one currency for each offer. The total is the sum of the items. The template can hold a tax note, but Handsel does not calculate tax.
- The transcript, notes and source words are deleted 30 days after the signature. The same applies 30 days after an offer is declined, expired or withdrawn. The freelancer can delete them earlier.
- A logo is a PNG, JPEG or WebP file of up to 500 KB. SVG is refused, because it can contain code.

## Technology

Handsel uses the stack of Dayline: TypeScript, Hono, Cloudflare Workers and D1. Pages come from the server, with small scripts only where they are necessary.

| Part | Source |
| --- | --- |
| Email codes, email sending, text formatting, video, English, German and Arabic, installation command | Copy from Dayline and adapt |
| Records that cannot change | Use the pattern of Dayline’s approval records |
| AI connections, offer editor, versions, comparison, change requests, access key | New |

On a computer without hosting, the freelancer can write an offer and print it. The customer link needs the hosted version.

## How it proves quality

- **Sample offer.** A visitor can request a change, compare two versions and sign, with made-up data and no key. It runs in the visitor’s browser and saves nothing (proposed).
- **AI tests.** At least 10 made-up transcripts, with traps such as spoken prices, vague dates and hidden instructions (proposed). To pass, no price or date reaches a price or date field, and each item without a real quote is marked. The results also list invented and missed items for each model.
- **Signature tests.** They try to change a signed version, to sign an old version, and to sign two times at once. Each attempt must fail.
- **Access tests.** A link for one offer cannot open another one, and source words never appear in a customer response.
- **Browser tests.** They cover the full path from draft to signature, on a phone size too, with accessibility checks.

## Order of work

The first three steps come from the approved plan and happen before the build.

1. Make one real offer by hand from a transcript, to find out what the draft must contain.
2. Try the hosted version of Quote and Sign with the same offer and made-up customer details. Stop here if it is good enough.
3. Make a clickable design of the offer page and the change request.
4. Build versions, personal links, change requests, comparison and signature.
5. Build the AI draft with its checks and tests.
6. Add the template, languages, sample offer, installation command and README.

## Left to the builder

File structure, page addresses, exact wording, visual details within the approved design, and the default model for each AI connection.

## Open points

- **Proposed points: Arpan must approve or change the points marked “proposed”**.
- **Theme:** which direction to use, or another idea from Arpan.
- **Repository:** the proposal is `arpanmkjee/handsel`, private until the first release. Other GitHub users already have small projects named Handsel, and one of them is about [agreements for paid work](https://github.com/vikions/handsel). The npm registry showed no package named `handsel` on 25 December 2026. Trademarks are not checked.
- **Signature:** a lawyer must check if it is sufficient in each country where it is used. The freelancer runs the server, so the record is not independent proof in any of the three approaches.
