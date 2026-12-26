# Working in this repository

gennoor.com: the website of Gennoor Tech (AI training from Mumbai), a Next.js app that also holds the
admin centre, the CRM, the Learning Studio, and the scripts that make the films and the presentation.
Every merge to `main` goes live by itself in about ten minutes.

Whichever assistant or person you are, these are the house rules. Each has a fuller guide; read the
guide before doing that kind of work.

| Doing this | Read first | Claude Code skill |
|---|---|---|
| Anything a visitor or a member of staff sees: a page, a component, a menu, a style | `docs/DESIGN.md` | `gennoor-site-design` |
| A film, the presentation, an Instagram or LinkedIn video, a YouTube Short, the catalogue; the voice and look of anything made to be watched (also for the Course Factory) | `scripts/show/HOUSE-STYLE.md`, then `scripts/show/README.md` | `gennoor-films` |
| A new page, a title or a description, the picture a shared link shows, a blog post, the sitemap | `docs/SEO.md` | `gennoor-site-design` |
| A LinkedIn post, a blog article, the autopilot, the film campaign, what any writer or reviewer is told | `docs/LINKEDIN.md` and `src/lib/writing-rules.ts` | |
| The CRM: leads, replies, the email series, the Today page | `docs/CRM.md` | |
| "Get new posts by email": a subscribe box, the email that confirms an address, the weekly email of new posts | `docs/NEWSLETTER.md` | |
| Anything that takes a file name, an address, an email address, a search value or HTML from a visitor, from the browser or from a model: a form, an address under `src/app/api`, the chatbot, the blog studio, the CRM's documents | `docs/SECURITY.md` | `gennoor-security` |
| An email the site sends: its top, its foot, its logo | `docs/DESIGN.md`, "Emails" | `gennoor-site-design` |
| Finishing: branch, pull request, merge, deploy | `.claude/skills/gennoor-ship/SKILL.md` | `gennoor-ship` |

The skills are in `.claude/skills/`. They are plain Markdown: any tool can read them.

## Rules that hold everywhere

1. **The look is decided.** Dark "stage" and light "day" for the public site. **The public site opens light at every hour** (owner,
   27 November 2026); a visitor may switch to dark. The admin centre and the CRM follow the same clock: light "paper" by day, their dark look at
   night, and the person working there can switch. Colours by name, the icon-tile kit, one-level menus. Do not restyle
   from taste; follow `docs/DESIGN.md`.
2. **Look at what you made.** A change to a page is checked in both themes, on a desktop and on a phone
   (`node scripts/shot.mjs`), before it is called done. In the light look every word must be readable:
   `node scripts/contrast-check.mjs <pages>` measures it.
3. **Never on `main`.** Branch, pull request, squash merge, then make the local folder identical to GitHub.
4. **Say what was not checked.** In the pull request and to the owner. Never claim more than was done.
5. **What is written for the public is plain and true.** No prices in the films, the presentation or the
   catalogue, and none on a page except where someone pays (a Learning Studio course).
   Courses are never called "free", and nothing else is either (owner, 4 December 2026: "nothing free"). No customer
   names. Only what exists or has been agreed. The Claude Partner line is used word for word.
   **The AI Weekend is archived** (owner, 4 December 2026: "That is not selling"): it is not on the website and is not
   offered. Its page is kept in `archive/ai-weekend` (the README there says how to bring it back).
   Nobody is named as the trainer: "an industry expert". The catalogue lists only what we really offer.
   **One price, in the visitor's own money.** Rupees in India, dollars everywhere else, never both on a
   page (owner, 14 November 2026). A course is ₹849 or $19.99, and that is
   the price paid, with the regular price crossed out beside it. Where a visitor is, is read from their
   device (`src/lib/money.ts`, `useIndia`); a price is drawn only once that is known. An email to many people
   names no amount.
   **The owner's LinkedIn profile is the one exception** (owner, 13 December 2026): the autopilot's weekly plan writes
   there as "I", for working AI and Microsoft professionals and students, and a course post may name the offer that
   applies ("complimentary", never "free"). Its rules are `proPostRules` in `src/lib/writing-rules.ts`, and code checks
   every such post before it goes out (`postProblems`).
   **The reader is not technical.** Posts, articles and emails are written for a manager who is curious
   about AI and is not a specialist: the point first, every technical word explained, short sentences, no
   clever framing. The rules are in one file, `src/lib/writing-rules.ts`, and every writer and reviewer is
   given them. A text never talks about its own drafting.
6. **Only the look changes when the look changes.** Page addresses, form field names and API paths stay.
7. **Not without being asked:** sending a real email, typing a password or a secret, closing the owner's
   PowerPoint or Excel, deleting data.
8. **Nothing that arrives is trusted** (owner, 19 and 20 November 2026: "keep this in mind for anything that is
   updated, created, deleted"). What a visitor types, what the browser sends back and what a model writes are a
   stranger's words until one of our own gates has checked them. A file is picked from a list of ours, never
   found by a name that came in. A link is read with `new URL()` and judged by its host. HTML is rebuilt from an
   allowed list. A question to the database never carries typed text unquoted. A new address under `src/app/api`
   says who may call it and checks that itself. Nothing private goes in `public/`, and a file deleted from it
   stays on the live site until it is deleted on the server too. The rules, each with what happened, are in
   `docs/SECURITY.md`; `npx tsx scripts/attack-check.ts` must end with ALL OK.

9. **Paused until 13 January 2027** (owner, 26 December 2026, to stop the Foundry bill): the heartbeat does nothing until
   midnight India time on 13 January (`PAUSED_UNTIL` in `src/lib/heartbeat.ts`), then starts again by itself. The indexing
   at start-up (`src/instrumentation.ts`) waits for the same day; the sitemap pings (`scheduled.yml`) go on. Visitors'
   own actions (forms, sign-in, the assistant, buying, their emails) keep working. Do not switch anything back on early
   unless the owner asks.
   **Two scheduled runs a day, nothing more** (owner, 27 November 2026). Everything on a schedule is in
   `.github/workflows/scheduled.yml`: 10:30 and 19:30 India time. Do not add another scheduled workflow; add a step there.
   The site's own 15-minute heartbeat (`src/instrumentation.ts`) keeps posts on their times in between. GitHub starts its
   runs many hours late, so the jobs with a set hour (CRM digest, YouTube comments, daily report) are started by the
   heartbeat, once a day each: `src/lib/daily-runs.ts`. Add a job with a set hour there, not to the workflow.
   **The autopilot plans the week** (owner, 13 December 2026, see `docs/LINKEDIN.md`, section 7): 3 or 4 posts a week
   on the owner's profile, in the owner's voice. The company page posts once a week: a repost, with one line, of the
   profile post that fits it best, and nothing of its own (owner, 13 December 2026). No more daily news on the page.
   The Claude video series and the film campaign still do not run (`src/lib/heartbeat.ts`), and the daily blog is for the
   website: it is never shared straight to LinkedIn. A news post of the weekly plan is written on a new article first,
   in the owner's voice, with the article's link as its first comment. Every LinkedIn post, from any tool, is checked
   against the rules as it goes out, and held if it still breaks one. Replies to comments on our LinkedIn posts are posted by
   themselves when they pass every check (owner, 13 December 2026: "Fully automatic"; the switch is on the LinkedIn
   comments page, and an email each evening lists them). Replies to students on Udemy and in the Learning Studio (the
   Student inbox) are drafted, and posted only when a person presses Approve. The inbox lists everything, also what needs no
   answer, and the team's heart goes on learners' community posts by itself (owner, 16 December 2026).
   **Comments on the Gennoor Tech YouTube channel** are answered once a day, in the morning run (owner, 14 December 2026):
   `src/lib/youtube-comments.ts`, the admin page "YouTube comments" (switch, Run now, edit a reply). After that run, an email to
   admin@gennoor.com lists the replies posted and the comments that wait for the owner (owner, 14 December 2026: "Set up YouTube too"). When the morning read fails (YouTube's daily allowance of the Google project,
   shared with video uploads, was used up; it starts again at 1:30 PM India time) the evening run reads once more; otherwise it does nothing. Every
   comment is listed, answered or not, with the replies inside threads; praise gets one of our fixed thank-yous (owner,
   16 December 2026: `ytThanks`). **Obscene and abusive comments**
   are removed by a fixed list of words, never by a model (owner, 16 December 2026: `src/lib/comment-rules.ts`): on YouTube
   within the hour, and the writer is hidden from the channel; on our own site they are refused before they appear, and the
   learner may no longer write (Community, Blocked). At most 190 replies a day. Other spam is skipped, never answered; a reply names no link but ours from the video's description, and the only offer it may name
   is the code YOUTUBE80 (80% off on the Learning Studio), never "free" or "bonus" (`src/lib/youtube-comment-gates.ts`).
   **The bell in the Learning Studio** (owner, 16 December 2026: no email) shows a signed-in learner a red number and a list:
   new courses, replies, new topics and announcements, and what is new in their courses. It fills itself: `src/lib/bell.ts`.
   **The look of what we send** is drawn line icons (`scripts/email-art/line-icons.mjs`), one ink and one blue, the
   Microsoft and Claude marks where they belong, few words, and the gently moving logo band (`header-motion.mjs`).

## Commands

```bash
npx next dev -p 3111                                  # the site on this machine
npx tsc --noEmit && npx next build                     # before every pull request
node scripts/shot.mjs <folder> --full [--light] home training   # photographs of pages, 1366 and 390 wide
python scripts/stage-codemod.py                        # lists colours written as fixed values
node scripts/seo-head.mjs http://localhost:3111 home training   # what a search engine and a shared link read
node scripts/contrast-check.mjs home ai-weekend        # can every word be read, in light and in dark
node scripts/look-check.mjs                            # the public look follows the visitor's clock: places, the edges of the day, the switch, no flash
node scripts/contrast-check.mjs --back-office admin/learners crm/queue   # the same for the admin centre and the CRM (made-up data)
python scripts/stage-codemod.py --admin                # fixed colours in the admin centre and the CRM (they would not turn dark)
npx tsx scripts/campaign-check.ts                      # the LinkedIn film campaign: the plan and all its posts
npx tsx scripts/autopilot-check.ts                     # the autopilot: what it sends is whole and fits, the day's plan, the writing rules (no network)
npx tsx scripts/autopilot-week-check.ts                # the weekly plan: the kinds take turns, the rules are checked, profile first then the page reposts (no network)
npx tsx scripts/plan-check.ts                          # the 30-day LinkedIn plan: the posts, the news gate, two days ahead, a bad picture never used (no network)
npx tsx scripts/crm-check.ts                           # the CRM: what a reply does, the Today lists, the hourly limit, has an email really gone (made-up leads)
npx tsx scripts/daily-report-check.ts <folder>         # the evening report from made-up people: the numbers, the email and the Excel file to look at
npx tsx scripts/daily-runs-check.ts                     # the daily jobs: at their hour, never twice, a late trigger does nothing (made-up clock, nothing sent)
npx tsx scripts/customers-check.ts                     # paid customers: one row a person, their lead marked, the series stopped once (made-up people)
npx tsx scripts/universities-check.ts                   # the university partnership campaign: the toolkit's data, the email, replies, next steps, the dashboard's numbers (made-up mail, nothing sent)
npx tsx scripts/newsletter-check.ts                    # new posts by email: which Thursday, which posts, who, never twice, the confirm link (made-up posts and people)
npx tsx scripts/attack-check.ts                        # the attacks that once worked, on made-up data: a learner's record, document names, the chatbot's links, an article's HTML (no network)
npx tsx scripts/bot-check.ts                           # GennoorCare, the website's assistant: what it understands, the gate on its answers, abuse, its limits (no network); --live asks real questions, saving nothing
node scripts/bot-shot.mjs <folder>                     # its window talking to the real model (start the site with GENNOORBOT_READONLY=true first)
node scripts/studio-filters-check.mjs [folder]         # the Learning Studio page: shelves, filters always in view, Back keeps the choices
node scripts/links-check.mjs [folder]                  # links open in the same tab, only the chat's open a new one, and the chat stays until its cross is pressed (made-up answer)
node scripts/bot-admin-shot.mjs <folder>               # its manager page, every tab, with made-up chats
node catalog/build.mjs                                 # the one-page catalogue: PDF (clickable), its picture, the tall picture for emails (catalog/README.md)
node scripts/email-art/logo.mjs --look <folder>        # draws the logo at the top of every email, in the brand's own lettering
npx tsx --env-file=.env.local scripts/autopilot-live-check.ts --fresh   # research now and one post written for real; nothing saved
npx tsx --env-file=.env.local scripts/blog-live-check.ts       # one whole article written for real; nothing saved
```

## Who may sign in

One file: `src/lib/crm/users.ts`. `ADMIN_USERS` open the admin centre and the CRM; `CRM_USERS` adds the
people who work leads only (they are taken to the CRM if they open `/admin`, and the admin centre's
addresses refuse them). A new colleague needs a Microsoft 365 account first, then a line in that file,
then a merge. Add their name for email signatures in `src/lib/crm/team.ts`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
