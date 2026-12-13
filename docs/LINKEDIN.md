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

## 6. The autopilot is back, and comments are answered from the admin centre (12 December 2026)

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
- Every comment gets a drafted reply. Nothing is posted until a person reads it and presses "Approve and post"
  (`replyToComment` in `src/lib/linkedin.ts`), at most 40 a day.

## 7. The weekly plan: what we offer, in the founder's own voice (13 December 2026)

The owner's words, after the Claude Duet posts did about 30 times better than the daily news: "i need variety and
planning and everything automated but follow the rules"; "see my mslearn, see my linkedin, see website and then act best
so that autopilot works best for us for everything that we have and next what may come up on our website in studio or
udemy courses, the autopilot checks that and creates best post and plan it for everything"; "customized training and
everything is so important, and we can build customized training and build LMS"; "company page should also grow well
organically".

**This replaces the daily news of section 6** (`planVersion: 2` in the saved settings; `upgradeToWeekly()` in
`src/lib/autopilot/engine.ts` moves a setting saved before once, and skips what the old plan still had waiting).

| What | Where |
|---|---|
| Who speaks, how often, at what times | `profileSlots`, `pageSlots`, `pageRepostMinutes` in `src/lib/autopilot/types.ts` (the Autopilot page, Settings) |
| The weekly planner: kinds of post, angles, the rotation | `src/lib/autopilot/week.ts` |
| What we offer and the founder's fact sheet | `src/lib/autopilot/offers.ts` |
| Reading our sources every morning | `src/lib/autopilot/watch.ts` |
| The rules every post must pass, in code | `src/lib/autopilot/gate.ts` |
| How the posts are written | `PRO_READER`, `PROFILE_VOICE`, `PAGE_VOICE`, `OFFER_CRAFT`, `OFFER_TRUTH`, `OFFER_CHECK` in `src/lib/writing-rules.ts` |

How it runs:

- **The founder's profile** posts 3 or 4 original posts a week, as "I" (default: Monday, Wednesday, Thursday, Saturday).
  It no longer reposts the page. **The company page** posts 2 or 3 original posts a week as "we" (default: Tuesday,
  Thursday, Friday), and reposts each of the founder's posts with one line of its own (`pageRepostLine`), two hours later.
- **Each week is planned ahead**: the current week when it has no plan, and next week every Saturday. The owner gets
  the week's plan by email, and it shows on the Autopilot page under "Coming up".
- **Kinds of post** rotate (`VOICE_STREAMS`). The profile: a course, custom training and LMS builds, the Claude Partner
  Network, career and certification proof, news. The page: a course, hands-on labs, custom training, an LMS build, the
  partner network. Never two of the same kind in a row (across weeks too); news only on the profile and at most one post
  in three (`newsAllowed`), with "What I would do about it:"; every week has at least one course; each kind tells its
  offer from a different angle each time (`ANGLES`); two course posts in a row come from different places (Learning
  Studio, AI Academy, Udemy, a website page).
- **Our sources are read every morning** (`watchSources`): the Learning Studio catalogue, the AI Academy, the website's
  sitemap (course and programme pages: `/studio/…`, `/claude/courses/…`, `/ai-academy/…`, `/services/training/…`,
  `/services/certifications/…`), the Udemy courses on the Autopilot page, and the public Microsoft Learn transcript
  (totals and active certifications only; never the name or e-mail address it also carries). **Something new** (a new
  course, a course that was coming and is now available, a new training programme) is announced by email and takes the
  next course post of the founder and of the page; the first reading announces nothing.
- **Udemy refuses automated readers** (403). Each Udemy course is a line on the Autopilot page: `link | title | one line`.
  A line with a title is used as given and nothing is fetched.
- **LinkedIn does not let an app read a personal profile.** What the owner wants posts to be able to say from it goes on
  the Autopilot page ("Your own facts"), one line each, and is used as written.
- **A post says only what the fact sheet and the offer say.** A course is named as its source names it; it is called
  available or coming, complimentary or paid, only as the source says; a price or "free" only when the offer states it.
  The partner line is word for word. No customer's name, no promised result. ("Nothing free, no price", AGENTS.md rule 5,
  still holds for the website, the films, the catalogue and the other writers.)
- **The shape** (the Claude Duet posts): a first line under 12 words; plain text (no bold letters, no ◆ or 💡, no emoji,
  no markdown); under 180 words; 2 or 3 hashtags alone on the last line; the link in the first comment; the reader is a
  working AI or Microsoft professional or a student, so exam codes and product names are not explained.
- **Written by the website, not the agent service.** `services/studio-agents` tells its writers never to write "I" and
  never to name a price, and changing it needs a redeploy by hand (section 4). The weekly posts are written and reviewed
  by `writeVoicePost()` in `src/lib/autopilot/live.ts`, with the rules above. **Nothing restyles them**: a plain draft
  (`createPlainDraft`, `plain: true`) goes out exactly as written and checked; `polishPost`, which made the hook bold,
  added ◆ and 💡 and rewrote "I", is not run on it.
- **The rules every post must pass** (`checkPost`) are checked in code after every draft: plain text, under 180 words,
  2 or 3 hashtags on the last line, a short first line that is not a question or a greeting, no link in the post, "I" on
  the profile and "we" (never "I") on the page, the partner line word for word, no price or "free" that the offer does
  not state. A broken rule goes back to the writer; a post that still breaks one after every rewrite is **held**, and the
  last look cannot release it. The reviewer's remarks about style still do not hold a post (section 3).
- **The company page's organic growth** beyond its own posts and the reposts is waiting for the strategy document.

To read a post of the weekly plan before it goes out (reads our sources, writes one post for real, checks it, saves and
posts nothing):

```bash
npx tsx --env-file=.env.local scripts/autopilot-live-check.ts --weekly profile course
npx tsx --env-file=.env.local scripts/autopilot-live-check.ts --weekly page custom-training
```

`npx tsx scripts/autopilot-check.ts` plans a year of weeks, checks the rotation and the rules, and runs a week of the
engine with LinkedIn and the models faked (no network). It must end with ALL OK.
