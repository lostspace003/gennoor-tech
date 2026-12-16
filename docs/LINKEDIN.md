# LinkedIn and the blog: the film campaign, and how everything is written

Read this before changing a post of the film campaign, its plan, the autopilot, the daily blog, or the
instructions any writer or reviewer follows.

## 1. The film campaign

The owner's words (13 November 2026): promote the AI Weekend with its film "every 2 days at different
time, one in the afternoon, one time in the evening, one time in the morning"; "a weekend way of
writing the post should be different"; "twice in a week, on the days when we do not have AI weekend
thing", the film about what Gennoor does; each post "from my account, reposted with a short post on
the channel"; "it should have tags"; "every time ... unique"; written "for the next 3 months, and then
we need to repeat"; "stating clearly the objectives and how to reach to that page".

| What | Where |
|---|---|
| The plan, and the job that posts | `src/lib/promo-campaign.ts` |
| The 49 posts for the AI Weekend film (35 for working days, 14 for a Saturday or Sunday) | `src/data/linkedin-campaign-weekend.ts` |
| The 28 posts for the film "What we do" | `src/data/linkedin-campaign-overview.ts` |
| The page where the owner reads, changes, leaves out, posts or pauses | Admin, LinkedIn, Film campaign (`src/app/admin/campaign/page.tsx`) |
| The check | `npx tsx scripts/campaign-check.ts` (must end with ALL OK) |

How it runs:

- A cycle is 14 weeks (98 days): about three months, a whole number of weeks, and an even number of
  days, so the rhythm carries into the next cycle and a weekend post always lands on a weekend. After
  the last post the cycle starts again by itself.
- The AI Weekend film goes out every second day; its time goes morning, afternoon, evening and round
  again. "What we do" goes out on four working days of every fortnight, never on a day of the other.
- Each post goes out from the founder's **profile** first, with the film attached and the link as the
  first comment. About 25 minutes later the **company page** reposts it with a short line of its own.
- `{when}` and `{dates}` in a post become the next AI Weekend dates as the post goes out (from
  `nextCohort()`), so a post is right in every cycle.
- It runs on the heartbeat (`src/lib/heartbeat.ts`), keeps what it did in the store
  (`promo-campaign/state.json`), and an email tells the owner if a post was missed.
- **Merging it starts real posts.** It is on by default from `START`. Change `START` only together
  with the owner.

## 2. What a post may say

- Only what the page it points to says: `src/data/ai-weekend.ts`, the film's own words in
  `src/data/films.json`, the presentation. Nothing invented.
- Nothing is called "free". No price, no fee, no discount.
- No story of a past weekend or a past learner, no client's name, no promised result.
- **Nobody is named as the trainer**: "an industry expert".
- **The AI Weekend is about AI, not one product.** Claude is named only where the thing itself is
  Claude's (skills, connectors), or as "one of the assistants used".
- Never the first person singular ("I", "my", "me"). The post speaks to the reader as "you" and of the
  company as "we".
- The Claude Partner line word for word: "Gennoor is Certified in the Claude Partner Network."

## 3. How everything is written: for a reader who is not technical

The owner's words (13 November 2026): "very much repetitive and very boring style of writing. A user,
when he reads, he never understands what is being written. I myself am not able to understand. Leave
about non-technical people." And: "the way it is writing, it's so complicated."

**One place holds the rules: `src/lib/writing-rules.ts`.** Read it; it is short. In brief:

- **Who reads:** a busy manager or business owner who is curious about AI and is NOT technical. If that
  reader cannot follow a sentence, the sentence is wrong, however correct it is.
- **Plain language:** say the point first (who did what); explain every technical word in a few plain
  words the first time, one explanation to a sentence; short sentences; no insider shorthand; no clever
  frame ("X is not a Y story, it is a Z story", "X turns Y into a Z problem"); a number comes with its
  meaning, and never a row of figures; no hype; the test is "could the reader repeat this to a colleague?".
- **A post:** one idea; for news the first line says what happened; then what it is, why it matters to a
  business, what to do. **An article:** the news in the first paragraph, plain headings, 1,100 to 1,600
  words, and never a word about the article itself.
- **A reviewer** reads as that reader first (`READER_CHECK`) and sends back any unexplained word, any
  sentence that must be read twice and any text that talks about its own drafting.

Who is given these rules: the autopilot's posts and polls, the daily blog, "Draft with AI" and the agent
team in Social Studio, the Blog Studio, the post that carries a blog link, the repost line and the first
comment. The website sends them to the agent service with every request (`rules` and `review_rules`), so
changing how we write needs **no redeploy** of the service. `agents.py` keeps a copy for a request that
carries none: keep the two in step.

The shape of the short post that carries a blog link is still `HOOK_BULLETS_RULES` in
`src/lib/linkedin-format.ts`; the film campaign's posts (section 1) are written by hand to the same rules.

### What the autopilot looks for, and what the writers are given

- **The day's streams** come from `pillarsFor()` in `src/lib/autopilot/variety.ts` and change with the day
  of the week. The first post of every day is **the top story**: the AI news people are talking about
  today, on any subject (a launch, a deal, a new rule, a study), explained plainly. The poll is the day's debate. The
  second post follows `NEWS_DAYS`: on five days one of the news subjects (AI agents, machine learning research,
  AI in industries, AI ethics, AI governance), each with its own day; on Wednesday and Saturday the open stream
  `ai-news`: any new AI story that deserves attention and is not mainly about those five (chips and power, open
  models, robots, AI in science, consumer AI, jobs and skills, a security incident, a new word everyone uses). A day
  with a third post gives it the open stream, or a subject on the open stream's days. A story older than five days is
  not used. The owner's words (12 December 2026): "viral news ... AI and agents and machine learning and different
  industries and ethics and AI governance", and (13 December 2026): "not only this ... but any newe topics or news on
  AI that deserves attention". (The saved
  setting `slotPillars` is no longer read: saved settings win over new defaults, so a release could not
  change it.) The owner's words: "The hot news, the cake of the market needs to be found."
- **Old news is dropped in code** (`freshEnough()`): the research must give the day a story happened; a
  top story older than three days, or with no date, is not used, whatever the model called it.
- **The writers get the story, not a headline.** They have no web access. The research returns five to
  eight facts for each idea (who, what, when, the numbers and what they measure, one limit) and the words
  a reader would need explained, and those travel to the writers as the reference material
  (`sourcesText()` in `src/lib/autopilot/live.ts`). For an article there is a second search for that one
  story (`dossier()` in `src/lib/blog-auto-live.ts`). Before this, a writer had a title and a line; the
  article was padding, and a reviewer with no web access cut out whatever it could not trace. That is how
  the article on Claude 5.2 became an article about not being able to check the news, although the launch
  was real.
- **A post has two steps, not four.** Autopilot posts have no picture, so the service runs its `text`
  mode: the writer, then the reviewer. (The four-step team with a researcher and a designer is still what
  Social Studio's "agent team" button runs.)
- **If the agent service does not answer, the website writes the post itself** (`writeDirect()`), with the
  same rules. A slot is no longer held because one service is down.

### A remark about style does not hold a post or an article

The owner's words (20 November 2026), on an email "Autopilot held a post for your review": "Why is autopilot
holding post for a review, they can do posting automatically and also same for blog post."

What had happened. The writer's reply reaches the reviewer as JSON (`{"text": "..."}`). The reviewer, told to
answer as `{"verdict", "notes"}`, judged the wrapping: "The reply is not in the required JSON shape: it uses
"text" instead of the required key "verdict"". No rewrite can fix such a note, so the post failed three times
and was held, with nothing wrong in its words.

What holds now, for posts and for articles alike:

- **The reviewer is told what it is checking** (the first paragraph of `READER_CHECK`), and **a note about the
  wrapping is thrown away** (`aboutTheWords()` in `src/lib/writing-rules.ts`). A review whose every note was of
  that kind counts as passed.
- **A text is held only when a rule that matters is broken.** When the reviewer is still not satisfied after
  every rewrite, one more question is asked once: the last look (`lastLookRules()`; `lastLook()` in
  `src/lib/autopilot/live.ts`). It is told not to judge style. It answers "hold" only for: a fact the reviewer
  called wrong or made up, the first person singular, something of ours called free or priced, a customer of
  ours named, a promised result, a text that talks about its own writing, a text that is not finished.
  Otherwise the text goes out, and what the reviewer still asked for is kept: on the slot (the Autopilot page
  shows it) or in the log (the Blog page).
- **What code can see still holds, without asking:** a topic on the never-post list, an opening that repeats a
  recent post, a poll that is not a poll, an article that talks about itself.
- **If the last look cannot be asked or read, the text is held**, as it always was. Never the other way round.

Do not make the reviewer gentler to get fewer holds: its notes are what the rewrites are made from. And do not
add a rule to the last look that is about how a text reads.

### An article must never talk about itself

On 13 November 2026 six published articles were found to describe their own revision ("What changed in
this revision", "the earlier draft stated...", "the source set provided for this article does not
support..."). The reviser had been told to "apply the reviewer's notes" and wrote about doing so. Now:
the reviser is told never to mention a draft, a reviewer, notes or what was removed (`NO_SELF_TALK` in
`src/lib/blog-studio.ts`); a review that passes is not accepted while `selfTalk()` finds such words; and
the last look before publishing holds the article if it still does.

### To read what it would write today, before it does

```bash
npx tsx scripts/autopilot-check.ts                                        # the rules and the plan, no network
npx tsx --env-file=.env.local scripts/autopilot-live-check.ts --fresh     # research now, one post written, nothing saved
npx tsx --env-file=.env.local scripts/autopilot-live-check.ts --fresh use-case --direct
npx tsx --env-file=.env.local scripts/blog-live-check.ts                  # one whole article written, nothing saved
```

Read the result as the reader would. If you would not understand it over lunch, change the rules, not the post.

## 4. The agent service is put out by hand

`services/studio-agents` is a separate service (the container app `ca-gennoor-studio`). A change to
`agents.py` or `app.py` does nothing until it is put out again; the steps are in
`docs/studio-agent-terminated-issue.md`. The website sends the writing rules and the list of emoji the
blog can draw with every request, so those work without it. Put the service out BEFORE merging a website
change that sends it something new (a new mode, a new field): the service takes what an older website
sends, but an older service refuses a mode it does not know.

After putting it out, try the real thing: `npx tsx --env-file=.env.local scripts/autopilot-live-check.ts`
builds the autopilot's own request for the newest planned post, sends it to the live service and prints
the post that comes back. It saves nothing and posts nothing. It must end with ALL OK.

## 5. The two days no post could be written (12 and 13 November 2026)

What happened: from 12 November every slot of the autopilot was held with "drafting failed: Agent
service returned 500" (posts) or "Invalid body: failed to parse JSON value" (polls). GitHub showed
nothing, because nothing in GitHub failed.

Why: the change of 11 November added the opening lines of recent posts to the writers' notes. Those
lines are kept in Unicode bold, where one letter is two units of a JavaScript string. `firstLine()` cut
them at "the first 200", sometimes through the middle of a letter. Half a letter cannot be sent: Azure
refused the request, and the Python service answered 500 while trying to describe it.

What holds it now, and must stay:

- Text is cut with `cut()` and every request body is written with `safeJson()` (`src/lib/safe-text.ts`).
  Never `.slice()` a text that may hold bold letters or emoji, and never `JSON.stringify` a body that
  carries text from an earlier post.
- `firstLine()` gives plain letters, so a new opening can also be compared with an old one.
- The notes are built to a fixed size by `buildBrief()` (`src/lib/autopilot/variety.ts`): the rules, the
  format and the fixes whole, then as many recent openings as fit, newest first. The website's limit is
  `BRIEF_MAX` (6,000); the service's is 12,000 (`RunBody.brief` in `app.py`). Keep the second above the first.
- The service drops half letters before it looks at anything (`whole_text` in `app.py`) and refuses a
  request that does not fit with a short reason, which the Autopilot page now shows.
- `npx tsx scripts/autopilot-check.ts` runs all of this with no secret and no network. It must end with
  ALL OK before any pull request that touches the autopilot, the writing rules or `safe-text.ts`.

When the Autopilot page says "drafting failed", read the words after it, then run the live check above.

## 6. The autopilot is back, and comments are answered (12 and 13 December 2026)

The owner's words: "I want to write viral post on the viral news ... I want both of the posts to be controlled
from ... the admin panel ... see the new post comments ... reply on that", then "complete everything".

- **The autopilot runs again** from the heartbeat (`src/lib/heartbeat.ts`), with the five news subjects above.
  The video series and the film campaign stay off. Its switch, times and targets are on the Autopilot page; a
  saved setting there wins over the defaults in code.
- **How a post opens** is in `POST_CRAFT` (`src/lib/writing-rules.ts`): a first line under 14 words with what is
  at stake, a point of view, and a closing question that is specific (never "Thoughts?").
- **Comments** are on the admin page "LinkedIn comments" (`src/app/admin/linkedin-comments/page.tsx`). Two ways in:
  - *The profile.* LinkedIn does not let an app read the comments on a personal profile ("granted to select
    developers only"). It does email the owner about each one, with the comment's id. An Outlook.com rule
    **redirects** those emails to admin@gennoor.com, and the heartbeat reads them (`sweepMail` in
    `src/lib/linkedin-comments.ts`). The gates are in `docs/SECURITY.md`, "Comments on our LinkedIn posts".
  - *The page.* With the Community Management API approved, "Connect page with comments" asks LinkedIn for
    `r_organization_social` (env `LINKEDIN_PAGE_READ_SCOPE` to change it), and the page's own posts are read
    once an hour (`sweepPage`).
- Every comment gets a drafted reply, at most 40 replies a day (`replyToComment` in `src/lib/linkedin.ts`).
- **Replies go out by themselves** (owner, 13 December 2026, asked how replies should run: "Fully automatic"). The
  heartbeat posts a drafted reply when every gate passes (`autoHold`, `replyProblems`, `replyKey` in
  `src/lib/linkedin-comment-gates.ts`):
  - the comment is new, under two days old, and came after automatic replies were switched on;
  - on the profile, the email passed LinkedIn's sender check: the receiving server's own first `Authentication-Results`
    header says `dmarc=pass` for linkedin.com (a From address can be typed by anyone); a page comment is read from
    LinkedIn itself;
  - its words are whole (an email shows only the start of a long one) and carry no link;
  - one reply per person per post, and at most 5 a heartbeat;
  - the reply passes the same plain rules as the posts: under 350 characters, no link, hashtag, bold letters, emoji
    the commenter did not use, amount or "free"; "I" on the profile as the owner's posts, "we" on the page.
  Anything else keeps its draft and the reason, and waits on the admin page for "Approve and post". After 8 pm India
  time an email lists every reply posted by itself that day, and the comments waiting. The switch at the top of the
  LinkedIn comments page turns it off; turned on again, it answers only comments from then on.
- **What LinkedIn allows** (as known on 13 December 2026): replying as the owner works with the profile's own
  permission to post (`w_member_social`). Reading the comments on a personal profile is not open to apps, so profile
  comments come only from LinkedIn's emails, and only those that reach admin@gennoor.com through the Outlook.com
  redirect. The page's comments are read only once LinkedIn has granted the page app `r_organization_social`
  (Community Management API); the admin page says whether it has.

## 7. The weekly plan: the owner's profile first (13 December 2026)

The owner's words: "i need variety and planning and everything automated but follow the rules". The owner's own
posts about Claude did about 30 times better than the page's daily news. Those posts were written as "I", for people
who already work with AI, in plain text, and short.

**What runs now** (`Config.plan = 'weekly'`, the default. It is a new setting, so a saved older one cannot keep the daily news running):

| | When | Voice | What |
|---|---|---|---|
| The owner's profile | Mon, Tue, Thu 08:30, Sat 09:30 (`Config.week.profile`) | "I" | career and certification, our courses, the Claude Partner Network, news with "what I would do". They take turns |
| The company page, reposting | once a week, 90 minutes after one profile post | "we", one line | the week's profile post most about what we offer: a course first, then Claude Partner work, then career, then news |

- **The company page posts once a week, and only that repost** (owner, 13 December 2026: "Once a week, repost of what
  is presented via the profile should be good enough"). It writes nothing of its own any more (`assignPageReposts` in
  `src/lib/autopilot/engine.ts`; saved page times are ignored). **Why:** on Sunday 13 December the page's own Sunday
  12:00 post (a course post, planned because a new course was on the way) went out, hours after the weekly plan went
  live: the planner plans today as well as the days ahead, and the page had a Sunday time. Its quality was not good
  enough and the owner did not want it. A plan made before the change is put right on the next check: the page's own
  posts still to go are set aside, and only one repost a week is kept.

- **Quiet days** (owner, 14 December 2026: when a post of the owner's own is already scheduled in LinkedIn, the autopilot
  posts nothing that day, "as of now"). `Config.quietDates` holds the dates; the default holds 15 to 24 December 2026
  (not the 20th), the days of the owner's own scheduled posts. A quiet day is not planned, a slot already planned for it
  is neither drafted nor posted (not even late the next day), and the page's weekly repost goes to another post. Settings
  on the Autopilot page, "Quiet days", one date a line: take a date off and the autopilot plans and posts that day again.
  **Why:** on Monday 14 December the owner's own scheduled post went out at 08:30 and the autopilot's course post at
  08:42; both stayed near 100 impressions, while a single post on Friday and Saturday had reached over 7,000 each.
- **More sources, switched off** (owner, 16 December 2026: add them "but don't enable"). `Config.moreSources`, the box
  "Also read my Microsoft Learn transcript and the AI Academy courses" in the Autopilot page's settings, is off unless the
  owner ticks it. When on: the public Microsoft Learn transcript is read once a day (`src/lib/autopilot/learn.ts`; only the
  totals, the exams and the active certifications, never the name or email address it also carries) and the fact sheet
  uses its numbers (`factSheet` in `src/data/autopilot-record.ts`); an exam taken since `credentialsAsOf` that
  `credentials.ts` does not hold becomes a career post of its own (`newExams`); and the 48 AI Academy courses on
  gennoor.com join the course posts after the owner's own Studio and Udemy courses, never called the owner's own. When
  Microsoft does not answer, the last copy read is used. Off, everything is exactly as before.
- **The critic scores every post, and the owner gets it by email** (owner, 14 December 2026: "can't we have a critique
  who can reevaluate and make it better and better in the autopilot ... and then give me over an email the post in a
  proper format and the rating"; and "Add a flavor of student, learner ... Do not hallucinate"). After a post passes the
  rules, a second call to the same model scores it out of 10 (`RUBRIC` in `src/lib/autopilot/critic.ts`: first line 2,
  a real fact from the record 2, a clear opinion and something useful 2, the learner's side 1, the ending 1, shape and
  house rules 2; a broken house rule caps it at 4), with reasons and fixes. The post is rewritten with the fixes and
  scored again until it reaches 8, at most 3 rewrites. A rewrite is kept only if it passes every code check and scores
  higher, so the post that goes out is never worse than the one that passed. The learner's side may be the owner's
  general experience as a trainer ("learners often ask me ..."), never a particular learner, quote, number or result
  that is not in the facts. Then one email per post to the alert address on the Autopilot page (admin@gennoor.com):
  the post exactly as it will appear, its score, why, what the critic would still change if it fell short, when it goes
  out (India time) and where to edit it. In review mode the email carries the Approve and Skip buttons. The score shows
  on the post on the Autopilot page. A critic that does not answer never stops a post: it goes out unscored, and the
  email says so. Settings: `Config.critic` (on, target, rewrites, email), changed through the Autopilot address.
- **Real moments** (owner, 14 December 2026: "we want to use this real moment from the autopilot", then "It can search
  for the moment also"). A post may use one true moment from teaching as its proof: a learner's review, a learner's
  post, a number from the owner's own data. They are kept on the Autopilot page, under "Real moments"
  (`src/lib/autopilot/moments.ts`, stored in `autopilot/moments.json`). The owner adds, edits, pauses or removes them; a
  person is named only when he ticks that they agreed. Once a day, at the research time, the autopilot searches his own
  sources (`findMoments` in `moments-live.ts`): Udemy reviews of 4 stars or more with words, Learning Studio reviews
  and completion feedback, LinkedIn comments read from LinkedIn's own emails, and counts from the Learning Studio and
  complimentary access. What it finds waits as a suggestion, anonymised, until he presses Approve; the post email lists
  new suggestions, and an email with Approve and Not useful buttons goes out when a search finds new ones (owner,
  14 December 2026: "send to me over an email. I can tap it over the email and it will be approved"). A post is offered at most one approved moment, about its own course when it is about one, and never
  one used in the last 30 days (`pickMoment`). The writer must quote it exactly or retell it with nothing added; the
  critic scores a faithful use highest and anything invented as a broken rule, and says whether the post used it; the
  email names the moment. With no moment, a post speaks of learners only as a general pattern. The first four moments
  were seeded on 14 December 2026 from the owner's Udemy dashboard and a learner's LinkedIn post, unnamed.
- **Planned 7 days ahead** (`planWeek` in `src/lib/autopilot/engine.ts`), and each day's plan is shown on the Autopilot page.
  The kinds take turns (`nextProfileType` in `src/lib/autopilot/weekly.ts`). No two posts of the same kind come in a row.
  News is at most one post in any three. Courses and the partner network come up most. A news post finds its story
  on its day, because news must be fresh.
- **Only real facts.** The writer is given the fact sheet (`FACT_SHEET` in `src/data/autopilot-record.ts`, read from
  `credentials.ts`) and the facts of that one post. Course facts come from the Learning Studio as it is now, with the
  offer that is switched on, given as a percent, because a post is read in both rupees and dollars. Partner services
  come from the Claude page. The partner line is used word for word.
- **My record, typed by the owner** (owner, 13 December 2026: "dont i have place where i can enter it myself cleanly in
  admin panel?", then "build it properly with all important options and easy filters and process"). On the Autopilot
  page of the admin centre, the section *My record* holds what the site cannot know by itself, as entries of four
  kinds, each with a title, a date, a topic, an exam code and one more line of detail, and a switch to pause it:
  - a **training delivered** (no customer's name) is a career post, and lets the "a class I taught" opening be used;
  - a **certification** (with who issued it) is a line of the fact sheet and a career post, newest first;
  - a **milestone** (a talk, a number of learners) is a line of the fact sheet and a career post;
  - an **upcoming course** (Studio or Udemy, with the month it is planned for) is a course post ("I am building")
    and a page post ("We are building"), until the Studio or Udemy shows a course of the same title.
  Anything dated in the last 90 days is also "what is new in my work". The list can be narrowed by kind, by in use or
  paused, and by words, and each entry says when it was last posted and when it is planned next. Every change is
  saved at once, kept in the store (`autopilot/record.json`) and read from the next check (`loadRecord` in
  `src/lib/autopilot/catalogue.ts`; `src/lib/autopilot/record.ts`). Each entry has an id of its own, the key the
  planner uses, so editing the words does not make it "new". Every line becomes a fact the number check accepts.
  The address (`/api/admin/autopilot/record`) is for ADMIN_USERS only; what it receives is cleaned and refused if it
  holds a link, the word "free", bold letters or symbols. Until a training is in use, the weekly email asks for one
  and points to this section.
- **Autopilot analysis** (admin centre, LinkedIn, Autopilot analysis; owner, 13 December 2026: "can we have a
  dashbaord view for analysis with simple charts in admin panel? with filters"). Posts per week (posted, planned,
  not posted), by kind of post, by account, the posts with most comments, how each ended, and the list of posts,
  with filters for the period, the account, the kind and the status, and an Excel download. It is counted from the
  autopilot's own plan and the comments the site reads (`src/lib/autopilot/analysis.ts`).
  **The results beside the plan** (owner, 13 December 2026: "In dashboard, I want everything: impression, how many
  sales, whatever is possible"): an "At a glance" row (LinkedIn impressions; reactions, comments and reposts; page
  followers; website sales with rupees and dollars kept apart; website enrolments; Udemy students), the most seen posts,
  page followers day by day, website enrolments per week, website sales by course, the Udemy courses, and the
  impressions, reactions and reposts of each post in the list. Filters add the source (LinkedIn, website, Udemy) and the
  course. LinkedIn and Udemy are only read (`src/lib/autopilot/reach.ts`), at most once an hour unless Refresh is
  pressed; the page's followers and the Udemy students are also kept once a day from the heartbeat
  (`autopilot/reach-history.json`). Website sales come from the learner analytics (`src/lib/learner-analytics.ts`).
  **Only figures the site really reads are shown** (owner, 13 December 2026: "When the figures are not available, why
  to have those kind of things from LinkedIn? Not required."): a tile, chart or column whose figure could not be read is
  left out, and why goes to the site's log (`[reach] not read: …`). Not read today: saves (LinkedIn gives them to no
  app), the profile's post figures and followers (need LinkedIn's member analytics permission), Udemy revenue (the
  Instructor API has no money).
  Profile comments are those LinkedIn emailed about; page comments are counted while the page's comment permission works.
- **A post that promises the link in the first comment needs a link** (`postProblems`, `hasLink`): if there is none to
  put there, the post is rewritten without that line, or held.
- **Every LinkedIn post from any tool follows the same rules** (owner, 13 December 2026: "Yes, fix both"; the Social
  studio had written bold letters, ▪ bullets, an emoji and 185 words). `src/lib/social/rules-gate.ts`:
  - the Social studio writes and revises with `proPostRules` in the owner's voice, and keeps the text plain; "Format for
    LinkedIn" now puts a post under the rules instead of restyling it;
  - a post the autopilot did not check (published now, scheduled, queued from before; a carousel caption; an event
    announcement) is checked in the voice of where it goes as it goes out, rewritten if it breaks a rule, and **held** if
    it still does: not tried again, and the owner is emailed;
  - a post for both accounts goes to the profile, and the page reposts it with one line;
  - an article is no longer shared straight to LinkedIn: it reaches LinkedIn through the weekly plan.
- **An article reaches LinkedIn as a post on its topic** (owner, 13 December 2026: "we can even have a post on that in
  the next time on LinkedIn. And the comment can be a blog link"). When a news post of the plan is due, it first takes
  the newest of our articles of the last 14 days that no post has used (`blog` in the catalogue, `blogSubject`): the
  post is written in the owner's voice from the article's summary and takeaways, "what I would do about it" as for
  every news post, and the article's address is its first comment. With no such article, the news post looks for what
  changed for one of our courses (next point), and only then finds the story of the day. So the rule of news at most
  one post in three holds for these too.
- **What changed for our courses is a news post too** (owner, 13 December 2026: "if this can also be used to generate
  some post, if there is something really good"). The `course-watch` stream searches primary sources only, for the
  courses in the catalogue: an exam's skills-measured outline, a new or retired exam, a release or retirement in a
  product a course teaches, a security notice for a tool a course uses. A finding is used only if it names one of our
  courses by its exact title and carries a source the search really found; the post is tied to that course ("This
  matters to people taking my course ..."), the source is its first comment, and it ends on a question. The news brief
  in `writing-rules.ts` says how: the tension first, one thing to do this week, never a claim of work that is not in
  the record (no "I updated the lab" unless My record says so).
- **What the daily blog writes about, and how** (same day: "The blog should be relevant, what people want to learn,
  what people want to search"). The research looks first for what managers, AI and Microsoft professionals and students
  are trying to learn and searching for this week, then for the big story. `ARTICLE_CRAFT` in
  `src/lib/writing-rules.ts`: one reader and one search question; open with the reader's problem; a source named for
  every number; a first-hand element only where the facts give it, never invented; a next step that fits the topic;
  a title under 60 characters; a length by format; a list of words never used.
- **A link to our own site leads to a real page** (`realSiteLinks` in `src/lib/article-html.ts`). Ten published
  articles linked to guides that were never written ("AI strategy for managers" and nine more): four now point to the
  real article of the same title, and the sentences that promised the other six are gone. A new article may link only
  to an article that is live or to the main pages in `ARTICLE_SITE_PAGES`; any other link to our own site is taken out
  as the draft is saved and again as it is published, its words kept.
- **The first comment is tried again** (13 December 2026: a page post said "Link in the first comment" and had none).
  LinkedIn sometimes refuses a comment on a post made a moment earlier, so the comment is tried three times in the
  first quarter minute (`commentWithRetry`), then again on each heartbeat for a day, at most four times in all
  (`commentAgain`). The Autopilot page shows an amber line on a post whose comment is missing, and after the fourth
  refusal the owner is emailed once.
- **Which app a connection runs on** (14 December 2026: a first comment on a profile post was refused,
  `partnerApiSocialActions.CREATE`). A first comment needs the feed scopes of the Community Management API:
  `w_member_social_feed` on a profile post, `w_organization_social_feed` on a page post. Only the page app
  (`LINKEDIN_PAGE_CLIENT_ID`, Page Publisher) has that product; the member app (`LINKEDIN_CLIENT_ID`, Blog Publisher)
  does not, and asking an app for a scope it was not granted makes LinkedIn refuse the whole login. So when the page
  app is configured, the profile connection runs on it too (`connectionApp` in `src/lib/linkedin.ts`), and the member
  token, the profile posts and their first comments all come from that app (`memberApp` in the saved state says which).
  With no page app, or with `LINKEDIN_MEMBER_FEED=off`, the profile connection stays on the member app and asks for no
  feed scope (no first comments on the profile). The LinkedIn connection page says "Reconnect LinkedIn to enable first
  comments" while a saved token lacks the feed scope and a reconnect would bring it.
  **One sign-in serves both** (16 December 2026): LinkedIn cancels an app's earlier approval when it is approved again with
  other permissions, so connecting the page killed the profile's token ("Could not authenticate"). `withLiveMember` now uses
  the page's token for the profile, and either Connect button asks for everything the page has.
  **The sign-in is tried before a post is due** (owner, 16 December 2026): when a scheduled post is due within 6 hours,
  the heartbeat makes one read-only call with the sign-in it will use, profile and page apart, at most once an hour
  (`src/lib/linkedin-signin-watch.ts`, `probeLinkedIn`). If LinkedIn answers 401, or the token runs out before the post,
  admin@gennoor.com gets one email that day with the link to LinkedIn publishing. A 403 or no answer sends nothing. A
  scheduled post that LinkedIn refuses for its sign-in is reported at the first try, not after the third.
  Check: `npx tsx scripts/signin-watch-check.ts`.
  **Posting a draft by hand clears a schedule of it that had failed** (owner, 16 December 2026), so the studio shows it
  as published and not "schedule failed" (`src/lib/social/publisher.ts`).
- **The Social studio has a box for the first comment** (owner, 13 December 2026: "Yes, add both"). What the owner
  types there is posted exactly as written, right after the post, on the profile (`firstComment` on the draft,
  `src/lib/social/first-comment.ts`). Only its shape is checked: at most 1,250 characters, hidden characters taken out,
  and every link read with `new URL()` (https or http, no name or password in it). It is tried three times as the post
  goes out, then at the next heartbeats for a day, four times in all (`studioCommentCatchUp`), and the owner is emailed
  the words after the fourth refusal. A link typed there counts as the post's link for the rules. Left empty, a first
  comment is written for the post as before. The company page's one-line repost carries no comment of its own.
- **The page speaks as "we", and the founder's record stays the founder's.** The page's writer gets the owner's
  facts as "Our founder passed …" (`forPage` in `src/lib/autopilot/live.ts`), is told that exams, certifications,
  trainings and talks belong to the founder, and code refuses "we passed", "we earned", "we are certified" and the
  like on the page. The page's first line must be concrete, since it is the only line shown before "…more".
- **The courses are found, not listed by hand** (owner, 13 December 2026), by `src/lib/autopilot/discover.ts`:
  - Learning Studio: a published course is available, and an imported but unpublished one is on the way.
  - Udemy: the owner's own courses come from the Udemy Instructor API, with `UDEMY_INSTRUCTOR_TOKEN` set on the website
    (Udemy, Instructor, Tools, API). Published courses are available and unpublished ones are on the way. Until the token
    is set, Udemy is left out and the weekly email asks for it. If Udemy fails, the last list found is used. The API
    has no coupons, so a Udemy post names none.
  - Each course is remembered with the day it was first seen, in the store, in `autopilot/courses-seen.json`.
    For 14 days after a course comes out it is "new": it is promoted first, and the page announces it. Courses that
    were already there the first time a source is read are not called new.
  - What Udemy sends is untrusted: a link is kept only when it is a udemy.com course page, and titles are cut short.
- **Every post starts from something current, and none reads the same** (owner, 13 December 2026: not robotic, not the
  same every time):
  - *The angle.* As a post is drafted, the `market` stream finds this week's changes for AI and Microsoft professionals:
    Claude and Azure AI releases, Microsoft exams that are new or retiring, and shifts in hiring. The catalogue adds
    what is new in the owner's work: a course just out or on the way, and an exam passed in the last 90 days. The
    writer picks one, links it to the subject where that is true, and says why it matters this week. These facts
    join the number check.
  - *The shape.* Openings take turns (`SHAPES` in `weekly.ts`): a tension line, a question, a lesson learned, "what I
    would do", and a story from a class only when the record holds one. Endings take turns too, and a third of the
    posts have no call to action.
  - *No repeats.* A draft whose wording is too close to any post of the last four weeks (`repeatsPost`, 0.4) is
    written again, and held if it still repeats. The autopilot's own posts and those posted from Social Studio both
    count.
- **The rules are checked by code** (`postProblems` in `src/lib/writing-rules.ts`) after the reviewer, and again as
  the post goes out. A post must be plain text, with no bold letters and no ◆ or 💡. It must be under 180 words, with
  2 or 3 hashtags alone on the last line. It must have no link (the link goes in the first comment), a strong first
  line and the right voice. No number may appear that is not in the facts, and nothing may be called "free". A news
  post must say what I would do. A post that keeps breaking a rule after the rewrites is held, and the last look
  cannot release it.
- **Nothing is restyled.** The weekly posts are drafts marked `plain`. `polishPost` and its bold hook and symbols are
  skipped, and `plainForLinkedIn` only takes styling out.
- **Written by the website, not the agent service.** The agent service is told never to write "I"
  (`services/studio-agents/agents.py`), so the weekly posts use the website's own writer and reviewer (`generateWeekly`
  in `src/lib/autopilot/live.ts`).
- `npx tsx scripts/autopilot-week-check.ts` checks all of this on made-up data, and must end with ALL OK.
- To go back to the old daily news: set `plan` to `daily` through the Autopilot API (`PATCH /api/admin/autopilot`).

## 8. The 30-day plan: one picture post a day, 16 December 2026 to 15 January 2027 (15 December 2026)

The owner's words: "prepare everything ... for the next 30 days and then run it on the specified time where there will
be a maximum reach", "the first comment also will be made by you", and "see the real world scenario and then link it to
our thing". The owner approved the whole calendar on 15 December 2026 ("Yes, build and schedule"); it was shown on one
page, post by post, with its words, its picture and its first comment.

- **The posts** are data: `src/lib/social/plan-posts.ts`, 28 posts, at most one a day, at 9:00 or 10:30 India time. Each
  teaches one thing on one picture (an infographic, a cheat sheet, a notebook page, or a GIF drawn by code) and its
  first comment points to the course that covers it. Four are reposted by the company page with one line, at most one
  a week. 5 January belongs to a carousel the owner had already booked, so that post moved to 15 January.
- **Two days before each post** (`planTick` in `src/lib/social/plan.ts`, called by the heartbeat, one post a turn; the
  posts of 9 to 14 January eight days before, so they are made one extra a day from 1 to 6 January, `leadMs`; owner,
  15 December 2026: "The batch starting from 9th of Jan till 14th of Jan should be written prior to 9th of Jan"):
  1. the draft gets the words and first comment written in the plan, exactly as written. Nothing rewrites them, the
     news included (owner, 15 December 2026: "All of the posts are written by you"). A draft that an earlier version
     opened with the week's news gets the plan's words back, unless it has been posted. `freshOpening` and
     `usableNews` stay in the file, but the plan no longer calls them;
  2. its picture is the one drawn ahead of time, in `plan-pictures/<post id>.png` (owner, 15 December 2026: "all the
     28th post picture will be drawn by you"). They were drawn once with `scripts/plan-pictures.ts` (gpt-image-2, read
     back word by word, `makePicture`) and looked at one by one before they were added. No model writes or draws
     anything when a post is made. The deploy copies the folder next to the server; it is never served to visitors.
     A draft made before that, with a picture the site drew, gets the one drawn ahead, unless it has been posted. A
     missing picture counts as a failure. The two GIFs are drawn by code (`levelsScene`, `loopScene`);
  3. it is scheduled in the Social studio at its time as an approved draft (`plan-NN-name`), with its first comment,
     the page reposting it where the plan says so, while the switch "Schedule them by themselves" on the Autopilot page
     is on (`social/plan-settings.json`; on until the owner turns it off: owner, 15 December 2026, "Yes, go ahead" to
     the plan going out in the daytime; a switch that cannot be read counts as off). With the switch off, it waits as a
     draft for the owner to approve and schedule. The Social studio's scheduler posts it, checks the rules once more
     and adds the first comment. The Autopilot page lists the 28 posts and where each stands, with a link to each draft.
- **The autopilot is kept quiet** on plan days (`Config.quietDates`) only while that switch is on. Turned on later, it also schedules the drafts already made for their own times (owner, 15 December 2026: old posts in the evening, the plan in the daytime).
- **Cost** goes to the Social studio's spend ledger, per post. The two tests on 15 December cost $0.37 and $0.78.
- **When something fails**, a post is tried 3 times, then set aside, and the owner gets one email. Later posts go ahead.
- **To stop or change one**: open it in the Social studio and cancel or edit its schedule. A post the owner cancelled
  is never scheduled again. `npx tsx scripts/plan-check.ts` checks the data and the turn, with made-up services.

**Fresh, never repetitive** (owner, 15 December 2026: "Fresh idea fresh design will be created rather then
repetitive?"). Every picture post wears one of seven looks (four for clean pictures: white, navy, cream, blueprint;
three for notebook pages: plain, squared, dotted), taken in turn so two posts in a row never look alike (`planLooks`).
No two posts in a row share a format. The reviewer is shown the last two pictures and refuses a near copy, which is
then drawn again from the start. A new opening from the news is refused when it reads like a recent post (`tooClose`).
After the plan, `writeFreshPost` (`src/lib/social/fresh-post.ts`) plans a post from this week's news: it is shown the
recent posts with their format, kind of opening and look, must pick another of each, and is checked in code
(`freshProblems`) before its picture is drawn. `npx tsx scripts/fresh-sample.ts <folder>` makes two for real, saving
nothing.

**Weak spots made rules** (owner, 15 December 2026: "Just add those weak spots so that it does not occur again"),
from the two test posts:
- the opening must be about the news item's subject. A number from the owner's record that is not about it is refused
  by a reviewer step (`fitProblems`, the writing model, a few cents);
- the course linked in the first comment must teach what the post names: a post that names AI-103 but links another
  course is refused in code, and the reviewer also judges whether the course fits;
- a feature the news calls a preview is called a preview in the post (checked in code);
- every word of a picture appears once: a brief that gives a word twice is refused, and the picture check refuses a
  label drawn in several boxes (`repeated`), which is drawn again;
- the logo strip is always added: by the agent service, or else on this server from the real logo file (`localBrand`
  in `src/lib/social/studio.ts`).

**In the Social studio** (owner, 15 December 2026: "Same process"): "Fresh picture post from this week's news", under
New, runs the same route (`makeFreshDraft` in `src/lib/social/fresh-live.ts`, `api/admin/social/fresh`) and saves a
draft with its picture and first comment. Nothing is scheduled. It costs about half a dollar, at most 6 an hour.

**Models** (owner, 15 December 2026). The Autopilot page has a Models section: the Azure address, an API key (no Entra
ID needed) and the deployment names of the writing model, the picture check model and the image model, with Test
connection. An empty field keeps the site's own setting. They are used by the Social studio, the autopilot's writing,
the pictures and their check. The research search (shared with the CRM) and the agent service keep their own settings.

