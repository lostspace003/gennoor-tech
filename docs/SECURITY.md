# Keeping the site safe: the rules, and why each one exists

Read this before changing anything that takes a file name, an address, a search value, an email address or
HTML from a visitor, from the browser or from a model. That is most forms, every address under `src/app/api`,
the chatbot, the blog studio and the CRM's document library.

How this guide came to be. On 16 November 2026 someone signed up to the Learning Studio with web code typed
into the name field. It did nothing: the page showed it as text. The owner then asked (19 November 2026):
"I just want it to be fully secure", and "Whatever you will implement, keep this in the skill so that this is
followed for the every single time". A review of the code followed. Every rule below is a hole that review
found and that has been closed. The words of each rule say what happened, because a rule with its reason is
kept and a rule without one is deleted by the next person in a hurry.

## 1. The idea

- **Nothing that arrives is trusted for what it says it is.** A name is not a name until it has been checked
  to be one. This holds for a visitor's form, for what the browser sends back to us (it can be changed on the
  way), and for what a model writes (a web page it read may have told it what to write).
- **One gate, in the library, not a check in each address.** A check that lives in one address is forgotten in
  the next one. Each rule below names the one function that everything goes through.
- **Say what is allowed, never what is forbidden.** A list of bad things always misses one.
- **A staff account is not the whole site.** Someone who works leads must not be able to reach the payment
  records or the files of another part of the storage.

## 2. The rules

### Files

**A file name or a path that came from a request is never used to find a file by itself.**

- The training enquiry form sent the name of the brochure wanted. The server read whatever that name pointed at,
  from its own disk if need be, and emailed it to the address in the form. Asking for the file that holds the
  server's settings would have emailed every secret of the site to a stranger. Now a brochure is picked from the
  site's own list and read from the file store only: `attachPDF` in `src/lib/email-service.ts`.
- The CRM's document library took the name of the document to open, attach or delete. The storage library reads
  `../` in a name the way a file system does, so `email-attachments/../../crm-data/leads.json` was not a document:
  it was the leads store. Anyone signed in to the CRM could download it, email it or delete it. Now every name
  passes `libraryBlob` in `src/lib/crm/documents.ts`, which checks its shape and then where the storage library
  says it really points. A route asks `isDocumentName` first and answers 400.
- **Nothing private goes in `public/`.** Every file there can be downloaded by anyone who knows or guesses its
  address. A spreadsheet of 166 leads sat in `public/downloads/` for four months.
- **Deleting a file from `public/` does not take it off the live site.** A deploy copies the new files over the
  old ones on the server and removes none. On 20 November 2026, 166 of the 167 files that had been deleted from
  `public/` over the years still answered on gennoor.com, the spreadsheet among them. A file that must go has to
  be deleted on the server as well (Azure, the App Service's own file manager), and until that is done its
  address is closed by a rule in `next.config.js` (`beforeFiles`, as for `/downloads`).

### Questions to the database

**Every value put into the text of a table filter goes through `odq()`** (`src/lib/azure-storage.ts`), whoever
it came from. Where a value should be one of ours (the name of a blog post, the id of a course), it is also
checked against the list or the pattern before the question is asked. A visitor who typed
`x' or PartitionKey ne '` as the name of a blog post was once given every comment in the table.

### One record, one person

**A key made from an email address must lose nothing of the address.** A learner's record was kept under the
address with every unknown character taken out, so `a.b+2@x.com` and `a.b2@x.com` shared one record. Whoever
owned the first mailbox could reset "their" password and then sign in as the second person.

- `findLearnerRow` in `src/lib/azure-storage.ts` decides whose record a row is. The old key is still read,
  because today's records are there, but a row found under it belongs to an address only when the address saved
  inside the row is that very address. Any other address gets a record of its own, under a key no two addresses
  share. Nothing was moved or deleted.
- `getLearner`, `saveLearner` and `updateLearnerFields` are the only way to a learner's record. Do not read the
  `Learners` table by a key you built yourself.
- A new table keyed by a person uses the whole address in lower case (as `pk()` in `src/lib/lms.ts` does), never
  a shortened or cleaned one.

### The chatbot

**What one visitor sends must never shape what the next visitor is told.**

- An answer to an opening question is saved for a day and given to everyone who asks the same. It may be saved
  only when the request is exactly one message, in plain words (`isPlainQuestion` in `src/lib/bot/links.ts`), and
  the model was told no name. Before, a request could carry earlier "assistant" turns of the sender's own
  writing, a "name" that was an instruction, or hidden characters the saved key drops.
- **Only our own links are shown**: a path on this site, a page on gennoor.com, an @gennoor.com address, the one
  WhatsApp number. `botLink` decides, on the server before an answer leaves and again in the widget before a
  link is drawn. It reads the address the way a browser does. The test that stood there before looked for
  "gennoor.com" anywhere in the text and passed `https://gennoor.com.another-site/login`.
- **The chat is kept on the server** (`src/lib/bot/chats.ts`, 15 December 2026), under an id the server makes. The
  browser sends one question and that id. Before, it sent the whole chat back, so anyone could write what the
  assistant "had said" and have it carry on from there. The visitor's own browser keeps a copy to show (`localStorage`,
  since a link in the chat opens a new tab), until the cross is pressed or two hours pass: on a shared computer the next person
  must not find it.
- **The model never writes a link, a course or a price.** It picks an offer by its number from a list the code makes,
  and answers in fixed fields that `readDecision` (`src/lib/bot/policy.ts`) reads as a stranger's words. Then
  `answerProblems` checks the words: nothing free, no amount, no Microsoft partnership, the Claude line word for
  word, no promise, nothing "booked" or "noted" that was not. A second try that still breaks a rule loses the sentence.
- **What stands before the model**, cheapest first: the switch, a limit for one visitor (minute and day), for one chat,
  and for the whole site (questions and tokens a day); fixed lines for attempts and insults; a pause after three
  attempts; a fixed line after four questions that are not for us. The numbers are set on the GennoorCare page,
  Controls, by a manager, inside the bounds of `src/lib/bot/settings.ts`.
- **A visitor's address is the LAST one in `x-forwarded-for`** (`clientIp` in `src/lib/rate-limit.ts`): Azure adds it
  there. The first one, read until 15 December 2026, is written by the caller, so a made-up one for each request
  went round every limit on the site. If a proxy of ours is put before the site, read this again.
- The details form: 3 a day for one visitor, 25 an hour for the whole site, no link in a name, one note a day on a lead
  that is already there.
- **What this does not do.** Someone with many real addresses can still use up the day's questions: the assistant then
  rests until the next day and gives our email address. And a checked answer can still be wrong about a fact.
- The check: `npx tsx scripts/bot-check.ts` (no network) must end with ALL OK; with `--live` it asks real questions.
- When the rules for what may be saved are tightened, change the mark in `questionKey` (`src/lib/bot/store.ts`),
  so answers saved under the old rules are not read again.

### Words written by a model

**HTML written by a model is rebuilt, not trusted.** A blog article is written from what a web search found, and
with the daily blog switched on it reaches the live site with nobody reading it first.

- `cleanArticleHtml` in `src/lib/article-html.ts` writes out again only the tags an article is made of, with the
  attributes and class names listed there, each value checked. Everything else becomes plain text. It runs where
  a body is saved (`createBlogDraft`, `reviseBlogDraft`, the editor's own changes), where it is read
  (`listBlogDrafts`, the admin preview) and where it becomes a page (`contentFile`).
- A new block for articles needs its class name added to `CLASSES` in that file. Never allow `style`, and never
  let a class through because it looks harmless: `fixed inset-0 z-50` is in the site's stylesheet and covers the
  whole window.
- A value that must be one line (a title, a summary) goes through `oneLine`. A line break in a title would have
  made the post's file a syntax error and stopped every later deploy.
- Structured data in a page is written with `ldJson` (`src/components/JsonLd.tsx`), so words inside it cannot
  close the script tag they sit in.
- **What this does not do.** The words of an article, and the outside pages it links to, are still chosen by a
  model. Cleaning stops code; it cannot tell a true sentence from a false one. Only a person reading the article
  before it is merged can. The daily blog is switched on and off on the Blog page of the admin centre; while it
  is on, its articles are merged with nobody reading them (`autoMerge` in `src/lib/blog-auto.ts`, which that
  page has no switch for). A draft published by hand has its own tick box, "Merge to the website automatically".
- **The autopilot's critic** (`src/lib/autopilot/critic.ts`) scores each post and writes reasons and fixes that go
  into an email to the owner and onto the Autopilot page. `readCritique` reads its reply as a stranger's words: the
  score is kept between 0 and 10, only text lines are kept, at most five, one line each, cut at 300 characters, with
  hidden characters taken out. `ratingEmail` escapes every word a model wrote (the post too); the only link in the
  email is the Autopilot page. A rewrite by the critic goes out only if it passes the same code check as every post
  (`ruleProblems`, banned topics, repeated openings and wording), so it cannot bring in a link, a made-up number,
  "free" or a restyled letter. `scripts/attack-check.ts` tries it.

### Comments on our LinkedIn posts

**An email that says it is from LinkedIn is a stranger's words until checked.** The admin centre reads LinkedIn's
emails about new comments (owner, 12 December 2026), because LinkedIn does not let an app read the comments on a
personal profile. Anyone can write to admin@gennoor.com and call themselves LinkedIn, and a comment can ask a model
to "share the link".

- `readNotice` in `src/lib/linkedin-comment-gates.ts` reads an email only when the sender's address is one of
  LinkedIn's own (`LINKEDIN_SENDERS`). That is why the Outlook.com rule must **redirect**, not forward: a forward
  would make the sender our own address.
- The comment's id is read from a link judged with `new URL()`: https, the host `www.linkedin.com` or
  `linkedin.com`, the path of a post. `commentRef` takes only digits; anything more is not a comment.
- The link the page shows is built by us from those digits (`commentLink`), never copied from the email.
- A drafted reply goes through `cleanDraft`, which takes out every link and web address. What a person approves
  goes through `cleanApproved` (their words, kept; empty or longer than LinkedIn takes is refused). Never more
  than 40 replies a day.
- **Replies posted by themselves** (owner, 13 December 2026: "Fully automatic"). With no person reading first, the
  gates are stricter (`autoHold`, `replyProblems`, `replyKey`; attack-check part 13). The email must have passed
  DMARC for linkedin.com by the receiving server's own verdict (`senderVerified`: the first `Authentication-Results`
  header only, since a sender can add any header below it, and the domain must end at `linkedin.com`). A comment that
  carries a link, is cut off, is older than two days or came before the switch was on is not answered by itself. The
  reply may hold no link, hashtag, bold letters, unasked emoji, amount or "free", and the page never says "I". One
  reply per person per post, 5 a heartbeat. **What this does not do:** a comment's words still reach the model, so a
  reply may answer what a stranger steered it to say within those limits; the evening email lists every reply so the
  owner can delete one on LinkedIn, and the switch turns it off.

### What the owner types for the autopilot

**My record** (admin centre, Autopilot) is words the LinkedIn autopilot is allowed to state as facts in public
posts. Only ADMIN_USERS may read or change it (`verifyAdmin` on both doors of `/api/admin/autopilot/record`).
What arrives goes through `cleanRecord` in `src/lib/autopilot/record.ts`: the known fields only, one line each, cut
to length, at most 80 entries, an id of our own shape (never the one sent, if it is not), a kind, an issuer and a place
from our lists, an exam that looks like an exam code, a date that is real and, except for a course on the way, not
in the future. Then `recordProblems` refuses a
link, the word "free", restyled letters, emoji and symbols (letters are allowed from a list, as everywhere). The
stored file is cleaned again when read. **What this does not do:** it cannot tell a customer's name from any other
name, and a line is still given to the writer as a fact; only the admin who types it decides what is true.
The Autopilot analysis address (`/api/admin/autopilot/analysis`) only reads, for ADMIN_USERS, and takes a period
checked as dates (at most 400 days). Its Excel download puts a quote before any cell that starts like a formula.
What it reads from LinkedIn and Udemy for that page (`src/lib/autopilot/reach.ts`) is only ever a GET. A post address
goes into a request only when it matches `urn:li:share:<digits>` or `urn:li:ugcPost:<digits>`, only whole numbers are
kept from the answers, a Udemy link is kept only for a udemy.com course page, and a Udemy title loses markup and
control characters. `npx tsx scripts/attack-check.ts`, part 9.
The Microsoft Learn transcript (only when the autopilot's "more sources" switch is on; `src/lib/autopilot/learn.ts`) is
read from one fixed address on learn.microsoft.com, and an answer that lands on any other host is refused. Only numbers,
exam codes that look like exam codes, titles without markup or control characters, and dates are kept: the name and
email address the same answer carries are never read into anything. `npx tsx scripts/attack-check.ts`, the part on the
transcript.

**Real moments** (admin centre, Autopilot, "Real moments"; owner, 14 December 2026) are true moments from teaching
that a post may use as its proof: a learner's review, a learner's post, a number from our own data. Only ADMIN_USERS
may read, change or search (`verifyAdmin` on every door of `/api/admin/autopilot/moments`; a search at most once a
minute). What arrives goes through `cleanBank` in `src/lib/autopilot/moments.ts`: known fields only, one plain line
each, cut to length, at most 150 moments, an id and a key of our own shape, a source from our list, a date not in the
future, and a "may be named" mark only where a name is given. `momentProblems` then refuses a link or an email address,
"free", restyled letters, emoji and symbols, and a moment that names a person who has not agreed. What the daily search
finds (Udemy reviews through the instructor API, Learning Studio reviews and completion feedback, LinkedIn comments
read whole and checked from LinkedIn's own emails, counts from our learner data with staff and test accounts left out)
goes through `suggestion`: emoji taken out, the person never named, and it waits as "suggested" until the owner
approves it; a suggestion he turns down is never suggested again. Nothing is read from LinkedIn's site or any other
site. The moment given to a writer says not to name the person unless they agreed, and `ruleProblems` in the engine
holds a post that names them. **What this does not do:** a learner's words are quoted as written, so the owner reads
each suggestion before approving it. `npx tsx scripts/attack-check.ts`, "Real moments".
New suggestions are also emailed to the alert address, each with Approve and Not useful buttons
(`src/lib/autopilot/moment-actions.ts`, `/api/moment-action`). A link is signed for one moment, one action and that
moment's exact words, and expires after 7 days; opening it only shows the moment and a button (mail scanners open
links), and the button acts only while the moment still waits for approval with the same words, so a link acts once.
No secret set, no buttons. `npx tsx scripts/attack-check.ts`, "Real moments from email".

### The 30-day LinkedIn plan (news and a new opening written by a model)

A model searches the news two days before each plan post and may rewrite its first paragraph. Both are a stranger's
words. `usableNews` in `src/lib/social/plan.ts` keeps an item only when its link, read with `new URL()`, is https on a
known publisher's host (or a subdomain of one), and it is dated in the last 14 days. `freshOpening` keeps the approved
words unless the new opening keeps the series part and passes `postProblems` with the facts and the news item (no
link, no "free", nothing the facts do not say). The first comment is never written by a model: the approved one goes
out. The picture's words are checked one by one against the brief before it is used. Attack-check: "The 30-day plan".
Since 15 December 2026 the plan no longer calls `freshOpening`: every post goes out with the words written in the plan.
Its pictures are read from `plan-pictures/` by the post's id from our own list (`PLAN`), never by a name that came in.

**Complimentary codes are given once.** Anyone may ask, so nothing in the form proves who they are. `earlierRequest` in
`src/lib/complimentary.ts` refuses a second request from the same mailbox ("+" and Gmail dots are seen through) or the same
company domain, on the form and again at Approve. The answer never says who asked before.

### The plan's switch and the Social studio's fresh post (15 December 2026)

`api/admin/autopilot/plan` (the 30-day plan's list and its switch) and `api/admin/social/fresh` (one fresh picture
post) refuse anyone not on `ADMIN_USERS`. The switch takes one field and only `true` turns it on; a switch that cannot
be read counts as off, so nothing is scheduled by mistake. The fresh post's notes reach the news search only as a topic
(300 characters, no control characters), 6 an hour; what the model writes is checked in code (`freshProblems`), and its
first comment may link only to our own course pages, judged with `new URL()`. A draft opened from a link
(`/admin/social?draft=`) is selected only when that id is in the list.

### Models on the Autopilot page (an address, a key, deployment names)

The owner can point the autopilot at another Azure resource and other models (owner, 15 December 2026). The address,
the key and the names come from a browser, so `src/lib/ai-models.ts` checks them: the address is read with `new URL()`
and kept only when it is https, with no name, password or port, on an Azure AI host (`…openai.azure.com`,
`…services.ai.azure.com`, `…cognitiveservices.azure.com`), and only its origin is kept (`cleanEndpoint`). A
deployment name is letters, digits, dot, dash and underscore (`cleanDeployment`), so it cannot add a path. The key is
one line of key characters (`cleanKey`), kept sealed with AES-256-GCM under a key made from the site's secret
(`sealKey`), and never sent back: the page gets `viewOf`, which says only that a key is saved and its last four
characters. A key is used only with the address saved beside it. `/api/admin/autopilot/models` answers only people on
`ADMIN_USERS`; its test makes one small call to each model, at most 6 tests in 10 minutes. Attack-check: "Models".

### What students write, and the replies (Student inbox)

**Obscene and abusive words** (owner, 16 December 2026: "there should be a rule, not an AI model"). One fixed list,
`src/lib/comment-rules.ts`, for YouTube and our own site. Every new place where people write something others can read
asks it BEFORE saving: `refuseWriting` for a signed-in learner (it also keeps who may no longer write),
`commentRule` for an open form. An address typed into an open form is never blocked: anyone could type somebody
else's. Criticism is never on the list, nor a word that is also a name, a place or a technical term: a removal on
YouTube cannot be undone.

**YouTube comments, what a person presses.** "Remove and block" (`removeByHand`, `src/lib/youtube-comments.ts`) takes only a
comment of our own list that is already skipped, asks first, and counts in the day's 190. "Write another" and "Answer
after all" may draft from general knowledge when the video's description does not hold the answer. Such a draft is
marked on the page and always waits for a person (`needsOwner`): the daily run never posts it.

The Student inbox (admin centre, Learners) reads questions and reviews from Udemy and the Learning Studio every hour
and drafts a reply to each. Only ADMIN_USERS may use it (`verifyAdmin` on both doors of `/api/admin/student-inbox`).
What a student wrote is a stranger's words: `parseUdemyQuestions`, `parseUdemyReviews` and `studioItems` in
`src/lib/student-inbox.ts` keep ids only in Udemy's shape (`udemyId`: letters, digits, `_ = : -`; never a path) or our own (Studio), take out markup and control
characters, cut to length, shorten a name to a first name and an initial, and never put a learner's email address in a
key. An item is acted on only by a key that matches our pattern and an action from our list. A drafted or edited
reply goes through `cleanReply`: a link only to gennoor.com or udemy.com (read with `new URL()`, judged by its host),
never the word "free", not empty, cut to length. The hourly check never posts words; it may put the team's heart on a
learner's post (`teamHeartFits`: not on spam, anger or a problem). Everything read is listed: what needs no answer is
'noted' with the reason, and a row that could not be read is counted and said on the page, never dropped in silence
(until 16 December 2026 ids were taken as digits only, and every Udemy review was lost while the check said OK). A reply goes out only when a person
presses "Approve and post" and confirms; to Udemy it is escaped and sent to an address built from checked, encoded ids.
Reviews are never posted from here: the reply is copied and pasted by hand. `npx tsx scripts/attack-check.ts`, part 10.
**Approving from the email** (`/api/inbox-approve`, `src/lib/student-inbox-email.ts`). Each newly drafted item is
emailed to the owner once (at most 8 a run, only items of the last two weeks). A question's email has an Approve
button: a link signed (HMAC, the autopilot's secret) for that one item and for the exact words of its reply, that
expires after 72 hours. Opening it only shows the question, the reply and a button; the reply is posted when that
button is pressed (a POST), so a mail scanner that opens links never posts. Both doors check the signature first. The
POST posts only if the stored reply still has the emailed words and has not been posted, and never a review. No
secret set: no button, and no link accepted. What the student wrote is escaped in the email. Part 10b.

### "What's new in this course" emails (admin centre, Learners, What's new emails)

An email to many people. Only ADMIN_USERS may draft or approve one (`verifyAdmin` on both doors of
`/api/admin/course-updates`); a course is named by a slug of our own shape and a note by an id of ours. Nothing is
sent until a person presses "Approve and send": that alone fixes the list (`recipients` in
`src/lib/course-updates.ts`: addresses enrolled in that one course, each once, never anyone in the Unsubscribe
records), and the heartbeat sends a few each run within the site's hourly limit, checking the Unsubscribe records again
before each batch. The note goes through `noteProblems` (no "free", no amount, a link only to gennoor.com, no emoji),
is escaped in the email, and each email carries the person's own unsubscribe link and the one-click headers. A draft
can be deleted; an approved note is kept as the record of what was sent. Part 11.

### Courses open without buying (Jalal and Yusuf)

`opensEveryCourse` in `src/lib/learner-auth.ts` is the one gate: the two addresses in `ALL_COURSES_USERS`
(`src/lib/crm/users.ts`), and only from a Microsoft sign-in. `hasFullAccess` takes the whole signed-in person, not an
address, so the way they signed in is always part of the answer. They still press Enroll; no purchase is recorded.

### Coding exercises in the Learning Studio

**The learner's code runs in the learner's browser, never on our server.** A coding lesson runs Python (Pyodide) in a
Web Worker (`public/lms/coding-worker.js`); a run that does not end is stopped by killing the worker.

- `/api/lms/coding` answers only people who own the course (`requireEnrolled`) and only for an item of type `coding`.
  The solution goes out only after the learner has run the tests once (or passed).
- What the browser sends back goes through `cleanSubmittedFiles` and `cleanRunReport` (`src/lib/lms-coding.ts`): only
  the file names of that exercise, text only, at most one table value (30,000 characters); a run report is two whole
  numbers. The code is kept in the learner's own progress row and is only ever put into the editor, never into HTML.
- A pass is the browser's word. It marks the exercise done like a quiz and nothing else is built on it.
- A package's file names are Python module names (`parseCodingItem`), never paths.
- **"Try it live" keys never reach us.** The learner's own API key is kept in the page's memory (or that tab's
  sessionStorage when they tick the box), handed to the worker for one run and dropped there, and sent only to the
  provider's fixed address in `public/lms/coding-live.js`. It is never in a request to our site, in progress data or
  in a log, and a provider's error text is scrubbed of anything that looks like a key before it is shown.

### Email

**One email, a few people, one line of subject.** `sendEmail` (`src/lib/email-service.ts`) refuses a recipient
that is not a valid address, more than 25 recipients, and line breaks in a subject. A form once accepted a list
in place of one address and put the sender's own words in the subject: our mail, our name, a stranger's message.
A form still checks its own fields first; the mailer is the last gate, not the only one.

## 3. The check

```bash
npx tsx scripts/attack-check.ts
```

It tries each attack above on made-up data (no network, no real record) and must end with `ALL OK`. Run it
after any change to the files named in this guide. When you close a new hole, add the attack to it first, see
it fail, then fix the code.

## 4. Before you add something

- **A new address under `src/app/api`**: who may call it? A staff address starts with `verifyAdmin` or
  `requireCrmUser`; the sign-in check on pages (`middleware.ts`) does not cover `/api`. A public one needs a
  limit and a length for every field.
- **A new place that shows HTML** (`dangerouslySetInnerHTML`): where do the words come from? If a visitor, a
  lead's email or a model can reach them, they pass a cleaner first.
- **A new link built from data**: read it with `new URL()`, check the host you get back, never the text.
- **A new file read, attached or deleted by name**: the name is chosen from a list of ours.

## 5. Not done yet (20 November 2026)

The review found more than is fixed here. Waiting, in this order:

1. The branch `security-hardening`: sign-in by emailed code, limits that a caller cannot dodge, safety headers,
   and three unused addresses to remove. Written, type-checked, not yet built or tried.
2. The review of the staff-only addresses stopped after its first finding and has to be run again.
3. The smaller findings of the review (limits on forms and on the bots, coupon guessing, certificates).
