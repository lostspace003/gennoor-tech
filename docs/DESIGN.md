# The look of gennoor.com

This is the rule book for anything a visitor sees. Read it before changing a page, and
follow it rather than your own taste: the look was chosen by the owner and is the same as
the films and the presentation (`scripts/show/`).

- **Where it is carried out:** `src/styles/stage.css` (themes, kit, motion), `src/styles/globals.css`
  (paper values, component classes), `tailwind.config.js` (colour names), `src/components/stage/` (the kit in React).
- **How to check your work:** the last section. A change is not finished until it has been looked at
  in both themes, on a desktop and on a phone.

## 1. Three looks, one set of colour names

| Look | Class on `<html>` | Who sees it |
|---|---|---|
| **Stage** (dark) | `stage` | Every public page, in the evening and at night: from 18:00 to 07:00 on the visitor's own clock. |
| **Day** (light) | `day` | The same public pages by day: from 07:00 to 18:00 on the visitor's own clock. Soft grey paper, never pure white, and **no navy blocks**. |
| **Paper** | none | The admin centre, the CRM, the lesson players. Light and compact. |
| **Paper, dark** | `stage` | The admin centre and the CRM, when the person working there switches it on. The same pages with the stage's colour values. Light stays the default. |

- **Since 27 November 2026 the public site opens light at every hour** (owner: "default view on website should always be light theme"); `lookAt` in `src/lib/theme.ts` gives light, and the switch still gives dark until the next 07:00 or 18:00. What follows is how it worked before.
- **The public site followed the visitor's clock** (owner, 13 November 2026: "If it is the daylight, it
  will be light. If it is the dawn or the night time, it will be dark", "as per the zone in which the
  website is being opened"). The clock of the visitor's device is already in their own zone, so nothing
  is asked of them and nothing is sent anywhere. The two hours are `DAY_FROM` and `DAY_UNTIL` in
  `src/lib/theme.ts`; change them there and nowhere else.
- **Both looks are now the first thing somebody sees.** A visitor by day meets the light look without
  pressing anything, so a page that is right only in the dark is wrong for most working hours.
- A small script in `src/app/layout.tsx` puts the class on `<html>` before the page is drawn;
  `PortalShell` keeps it right while moving between pages and while a page stays open (it turns by
  itself at 07:00 and at 18:00). `ThemeSwitch` (foot of the menu, top bar on a phone) still changes it:
  a choice made by hand lasts until the clock next changes the look, then the clock decides again. It is
  kept in the visitor's browser (`gennoor.theme.choice`); the older `gennoor.theme` decides nothing and
  is removed when met. `node scripts/look-check.mjs` proves all of this on the real pages.
- A picture or a measurement must not depend on the hour it is made: `scripts/shot.mjs` and
  `scripts/contrast-check.mjs` set the look themselves.
- Which pages get no theme is decided in one place, `isChromelessRoute()` in `src/lib/chrome.ts`,
  and repeated in `THEME_SCRIPT` in `src/lib/theme.ts`. Change both together.
- **The light look is light all the way down** (owner, 2026-11-13: "the light theme also reflects
  black, which should not be"). A lit band, a solid card, a drawn window and a deep panel are navy on
  the stage and a deeper, bluer tint of the page on the day look, with dark words on them. Only a film
  or a photograph is dark there. So inside `<Ground>`, `st-solid`, `st-deep` and `st-win` the words are
  written with the colour names (`text-gray-900`, `text-gray-600`), never `text-white`.
- A block that already exists with white words on navy takes the class `st-night`: it stays navy on
  the stage and turns into the deep tint with dark words on the day look. Do not write new blocks that
  way. The class `stage` on a part of a page still forces the dark values; it is for a player or a
  preview window around a video, nothing else.

## 2. Colours: write the name, never the value

Every Tailwind colour reads a variable that each look sets. The same class is right everywhere.

| Write | It is |
|---|---|
| `bg-surface` | the page |
| `bg-raised` | a card or a field lifted off the page |
| `bg-gray-50`, `bg-gray-100` | a band across the page, a soft panel, a hover |
| `border-gray-200`, `border-gray-300` | a hairline, a stronger line |
| `text-gray-900` | main text |
| `text-gray-600`, `text-gray-500`, `text-gray-400` | quieter text, in three steps |
| `text-primary-600`, `bg-primary-50`, `bg-primary-100` | the blue: a link, a tint behind it, the selected row |
| `green-*`, `amber-*`, `red-*` | done, take care, wrong. For status only. |
| `bg-inverse` | something small that is dark on every look: a tooltip, a toast. Never a block of a page. |

Rules:

1. **Never a hex in brackets for a neutral or the blue** (`text-[#6e6e73]`), and **never `bg-white`**.
   They cannot change with the theme. `python scripts/stage-codemod.py` finds and converts them.
2. `gray` is a ramp of **roles**, not of lightness: on the stage `text-gray-900` is near-white.
   Do not use `bg-gray-800/900` to mean "dark"; use `<Ground>`, `st-deep` or `st-card st-solid`.
3. A fixed colour is right only when it is the same on every look: brand colours (the gold
   `#ffc24b`, WhatsApp, LinkedIn, Trustpilot), the cream card behind the Claude Partner badge
   (`#f0eee6`, dark text on it), a white label on a photograph (`bg-[#fff]`). WhatsApp is drawn with
   its own mark, `src/components/icons/WhatsAppIcon.tsx`, in white on its green or in its green on a
   plain ground: never a chat bubble from the icon set, and never recoloured.
4. Inline `style={{ color: '#...' }}` follows the same rule: use `'rgb(var(--gray-900))'`.

## 3. The kit

React pieces are in `src/components/stage/`; their classes start with `st-`.

| Piece | Use it for |
|---|---|
| `<Ico icon tone size />` | The icon tile: a lucide icon on a calm tile, a soft wash of its colour with the drawing in that colour. One per idea. 40 to 44 pixels in a card. |
| `<SparkIco code />` | The Claude spark, with a certification code under it. |
| `<Ground glow>` | A lit part of a page: the top, and one or two bands that should be noticed. Navy with glows on the stage, a deeper tint with soft glows on the day look. |
| `<Reveal>` | Holds the arrival of what is inside until it is on screen. |
| `<Ring>`, `<Mark>` | The dotted ring of the logo. The only ornament. Behind a statement, never behind a list. |
| `<BrandName>` (`src/components/BrandName.tsx`) | The logo in words, on the menu, the phone's top bar, the admin menu and the sign-in page: the ring of dots is the G of "Gennoor", on one line with the other letters and resting on their line. Never a ring beside a second G. Emails, films and the catalogue still carry the older drawing. |
| `<StudioButton>` | The small round way into the Learning Studio on the home page, above the chat button. It comes and goes; it does not turn. |
| `<ProcessFlow>` | The picture of a process done by hand, then running by itself. |
| `st-run` | The green bar of such a picture ("now it runs by itself"): deep green on the stage, a light green tint on the day look, with the look's own words on it. |
| `st-card` | A card. `st-gold` for the AI Weekend, `st-lit` for the one to notice, `st-solid` for one with more weight (navy on the stage, a deeper tint on the day look). |
| `st-deep` | A deep panel where a card would be too light: the top of a course page. Follows the theme like `st-solid`. |
| `st-ico` with `<b>3</b>` inside | A numbered tile: the step of a path, the number of a module. |
| `st-justify` | Reading text of more than two lines: both edges straight from tablet width up, ragged on a phone. |
| `st-gold-ink` | Gold words that stay readable on both themes. |
| `st-pill` | The main button. `st-gold` for the AI Weekend, `st-ghost` for a second button, `st-sm` small. |
| `st-link` | A text link, with `›` after the words. |
| `st-chip` | A small label; `<i />` first inside it is its dot (`--dot` sets the colour). |
| `st-kicker` | The small gold label above a heading. Only where it says something the heading does not. |
| `st-grad` + `st-serif` | The one accented phrase of a page. Once per page at most. |
| `st-num` | The large pale number behind a step. Only when the steps really are a sequence. |
| `st-win`, `st-win-bar` | A window drawn in a picture (a lesson, a process). It follows the theme. |
| `<BlogArt post main />` | The picture of a blog post: its icon tile with two smaller tiles on a band in its colour (`st-art`). Give it a height with a class. |
| `st-deck` (`<CourseDeck>`) | One card of a course's carousel, as posted on LinkedIn: the carousel's own paper white and blue on the light look (owner, 14 December 2026: "I like this color"), the stage's colours on the dark one. With `st-deck-num`, `st-deck-label`, `st-deck-rule`. Only in the featured-course strip at the top of the home page. |

**Sound on a video.** Every player uses the one sound button, `src/components/media/VolumeControl.tsx`,
with `useBoostedVolume` (`src/hooks/useBoostedVolume.ts`). The owner's words (2026-11-13): "rather than
muting, unmuting, it should allow me ... to slide ... from 0 to 200%", and "the moment I hover over it,
it should show the percentage in small". So: pointing at the button shows the level; pressing it opens a
slider from 0 to 200 percent; sliding to 0 is "off". Above 100 the sound goes through the browser's
audio engine with a limiter. Where a video cannot be made louder (a phone's own streaming player, a
video on another site that does not allow it) the slider ends at 100 and nothing else changes. Do not
write a mute button of your own in a new player.

**A button on a video is an icon, with no words.** The owner's words (2026-11-13): "with sound, not
required to write that text ... just having that simple icon can be good." A video that plays without
sound shows one round button with the muted-speaker icon (`VolumeX`), with what it does in `aria-label`
and `title`. Never a pill that says "Play with sound" or "Turn on sound".

**Every button on a video is small, quiet, and in the top right corner.** The owner's words (14 November
2026), of the yellow button on the AI Weekend film and the white "Watch" pill with its blue disc: "Those
are very big. They can be smaller in size and they can be little less shiny, like too much flashy they
look ... keep every of the play button on the same side. On the right corner of the video, check the
entire website." So there is one class, `st-play` (`src/styles/stage.css`), and every player of ours uses
it: the button that turns the sound on, the one that plays a stopped video, "Watch it again", and the
"Watch · 9 min" of the Learning Studio walkthrough (the one button that keeps its words, as a small pill).

- 36 pixels, dark glass with a thin light line, the drawing in white; `st-gold` draws it in the AI Weekend's
  gold. No solid yellow, white or blue disc, no shadow, nothing that grows when pointed at. It can be
  pressed over 48 pixels.
- **The top right corner**, never the middle and never the left: the foot of a video has its slider, and a
  film has its spoken words written there. Where the gold "% off" ribbon lies across that corner (the top of
  a course page), the button sits just under the ribbon on the same edge: `underRibbon` on `PromoPlayer`.
- A stopped video is also played by a click anywhere on its picture, so the small button costs nothing.
- **One exception: a course card in the Learning Studio catalog.** Its picture is a still one (no slider, no
  spoken words at its foot) and the gold ribbon takes the top right corner, so the play button sits in the
  **bottom right** corner (`st-play st-play-foot`), on the same edge. A click elsewhere on the card opens the
  course page, not the preview.
- Not covered by this, and unchanged: the players inside a course once someone is learning (`LmsPlayer`,
  the Claude course reader), which keep their own large button in the middle. They are behind the sign-in
  and could not be looked at when this was done.

**A video always has a slider to move through it.** The owner's words: "we should be able to see the
video slider so that we can move it forward the moment we hover over it." Every player of our own uses
the one bar, `src/components/media/PlayerBar.tsx`: the slider, play or pause, the sound button above,
the time and full screen. On a course promo it is always there. On a film that plays by itself
(`src/components/home/FilmPlayer.tsx`) it shows while the pointer is on the film, after a tap on a
phone, while the film is paused and whenever the keyboard is in it, and is out of the way otherwise,
because the spoken words are written at the foot of the picture. Do not turn on the browser's own
controls instead, and do not build a second bar.

**The colour of an icon tile says what kind of thing it is.** Keep to this:

| Tone | Means |
|---|---|
| `blue` | something to watch or read: a lesson, a page, the Learning Studio |
| `violet` | something to do or practise: a lab, a build, a workshop |
| `green` | help, or something done: the assistant, a result, automation running |
| `gold` | earned, live, or not to be missed: a certificate, the AI Weekend |
| `claude` | anything Claude |
| `rose` | a check or a question: a quiz, the question board, a judgement |
| `cyan` | a connection between things |
| `ink` | off, not yet, or "no" |

Gold is the scarce one: **one gold thing in view** is the thing we want noticed.

**An icon tile is calm.** The owner's words (14 November 2026): "I just feel too many flashy icons are
there. I want the icons, but I don't want to be flashy. I want it to be professional, very much subtle ...
Size should not be too much on the eyes. It's hitting the eyes right now rather than making me get a calm
feeling when I see those colors." Until that day a tile was a glossy glass square with a white shine, a
coloured glow under it and a white drawing, 48 to 72 pixels in a card; the home page showed a dozen of them
in five strong colours. So:

- **The tile is a soft wash of its colour with a thin line round it, and the drawing is in that colour**: a
  light tint of it on the dark look, a deep shade of it on the light one. No shine, no glow, no shadow under
  it, no white drawing on a strong colour. It is all in one place, `.st-ico` in `src/styles/stage.css`, and
  the sixteen colours are with the two looks at the top of that file (`--st-ico-*`). Each was measured
  against its own tile on every ground a tile sits on (4.5 to 1 or better), so a number on a tile reads too.
  Change a colour there and measure it again; never give one tile a colour of its own on a page.
- **Sizes.** In a card 40 to 44 pixels (`size={44}`, or 40 where five cards share a row); in a line of text
  30 to 36; the one tile above the heading of a page 72 (`w-[72px] h-[72px]`); the picture at the top of a
  page 88 to 112 at most. If a tile looks too small, the card has too little in it: do not make the tile bigger.
- **A tile lets what is behind it show through.** Where something passes behind a tile, or a tile lies on
  another tile or on a coloured bar, add `st-ico-solid` (`className="st-ico-solid"` on `<Ico>`): the same wash
  on a ground of its own. The process drawing uses it; without it the joining line showed through its tiles.
- **An icon on a button or in a list is drawn the same way.** Never a solid colour square with a white icon
  and a glow (`bg-primary-600 text-white shadow-[...]`): the play tiles of a course's preview lessons and the
  small tiles beside "Certification prep" on the Learning Studio were that, six and three in view at once.
  They are `st-ico` now. The main button (`st-pill`) is the one solid blue thing on a page.
- **What did not change:** the meaning of each colour (the table above), one tile per idea, and the films,
  the presentation, the picture a shared link shows and the moving picture of the email series, which keep
  the glossy tile (each draws its own: `scripts/show/css/stage.css`, `src/lib/og-card.tsx`,
  `scripts/email-art/art.html`). They are seen once, as a picture, not lived in like a page. If they are to
  follow, that is a separate piece of work.

## 3a. Type

The owner (12 December 2026): "Best font for my website", and of the phone view: "the components are not in
place. Like, it looks bigger." Until that day the site was set in whatever face the visitor's device had
(system-ui), while the logo, the emails and the films are drawn in two named faces. So:

- **Two faces, the logo's own.** Plus Jakarta Sans for reading text, buttons, menus and card titles (`h3` and
  smaller); Sora for the large headings (`h1`, `h2`, `display-hero`, `display-section`, `display-card`).
  The accented phrase (`st-serif`) keeps its serif. The admin centre and the CRM keep Plus Jakarta Sans for
  their headings too: they are compact, and Sora is wide.
- **Loaded once, from our own address.** `src/lib/fonts.ts` (next/font): one variable file per face, latin
  only, `display: swap` with a size-matched fallback, so nothing jumps when it arrives and no visitor's browser
  asks Google for anything. They reach CSS as `--font-sans` and `--font-display`, and Tailwind as `font-sans`,
  `font-heading` (or `font-display`). Never load a font any other way, and never add a third.
- **Sizes grow with the screen, from a phone's to a desktop's.** The display classes and the bare headings
  are fluid (`clamp(phone, ..., desktop)` in `src/styles/globals.css`): at 390 wide a page heading is about
  34px, a section heading 26px, a lede 16.5px; at 1366 they are 72, 46 and 19px. A size written on a page
  for a heading of 20px or more has a phone step (`text-[18px] sm:text-[20px]`, or a `clamp()` whose first
  value is the phone's). A heading that starts at 32px on a phone fills five lines and pushes everything
  down: that is what "looks bigger" was.
- Headings are balanced (`text-wrap: balance`) and reading text avoids a last line of one word
  (`text-wrap: pretty`). Weights stop at 700 (800 only where a page already used `font-extrabold`).

## 4. How a page is built

```
┌───────────────────────────────────────────────────────────┐
│ <Ground>  heading, one sentence,      │  a picture of the │   the top: text left, the thing itself right
│           main button + a link        │  thing itself     │   (a film, a window, a set of steps)
├───────────────────────────────────────────────────────────┤
│ heading, left          cards with icon tiles              │   plain sections; alternate nothing / bg-gray-50
├───────────────────────────────────────────────────────────┤
│ ...                                                       │
├───────────────────────────────────────────────────────────┤
│              one question, one button                     │   the close, centred
└───────────────────────────────────────────────────────────┘
```

- Width: `max-w-[1120px]` (or `1180px` on the home page), `px-4 sm:px-6`. Sections: `py-10 lg:py-14`.
- Headings: `display-hero` once, at the top; `display-section` for sections; then `lede` for the sentence under it.
  Text is left-aligned; only a statement (the vision) and the closing question are centred.
- The picture at the top shows **the thing itself** (a lesson window, a process, the film), not an abstract drawing.
- Few words. If a section needs a paragraph to explain a picture, the picture is wrong.
- No prices on marketing pages except where someone pays (the AI Weekend, a course's own page).
- The AI Weekend is "the last weekend of every month, Saturday & Sunday". Exact dates only where people register.

### The featured course on the home page (`src/components/home/CourseDeck.tsx`)

The owner (14 December 2026): the course's LinkedIn carousel "on the website homepage at the start ... Pinned like thing",
"It should not look clumsy". So, right under the top of the home page, one strip:

- A small "New course" chip, the course's name, one line, the two arrows (from tablet width) and "View the course".
- The carousel's eight cards in a row that slides sideways: swipe on a phone (one card and the edge of the next),
  the arrows, or arrow keys once the row has focus. Four cards in view on a desktop. Nothing moves by itself.
- Every card opens the course page; only the last card is a stop for Tab. The foot of a card is the logo, small,
  never a person's name. The last card opens the course here, never "link in the first comment".
- What it shows is one file, `src/data/home-course-deck.ts`; its figures must match the course page.

### The Learning Studio catalog (`src/components/academy/LabsCatalog.tsx`)

The owner (14 December 2026): the course cards "take too much space, especially on phones" (a phone showed one or
two courses per screen, a card was about 570 pixels tall). So a card is compact, and it says only what helps someone
choose; the description is on the course page.

- **A card holds, in this order:** the course picture (16:9, never cropped: the pictures carry the exam badge and the
  title to their edges), with the company on its top left (from 640 wide), the gold ribbon small on its top right
  (`<OfferRibbon compact />`) and the play button for the promo in its bottom right; the title, at most two lines
  (`line-clamp-2`, "<CODE>: <title>" as always); **one** line of facts, `<Level> · <N> lessons · <H> h` (the type,
  "Certification prep", is added at the front only when the list is not grouped by type, that is when it is sorted
  alphabetically or by date); the price row: price, the regular price struck out, and on the right the rating and
  "N previews". "Included" for a course with no price, never the word "free".
- **The description is not shown.** It stays on the card for screen readers (`aria-describedby` on the title link).
- **Phones (under 640 pixels): one course per row,** the picture on the left (40 percent of the row), the words on
  the right. A row is about 115 pixels: four to five courses on one screen. "N previews" is left out there.
- **From 640 wide: a grid** of short cards, two in a row, three from 1024, four from 1280 (about 300 pixels tall).
- **The preview plays in the card.** Pressing the play button turns that card into a full-width player (on a phone
  too) with a "Close preview" button under it; one preview at a time; it stops when its card leaves the page. The
  video is not loaded until then.
- **Pictures** go through `next/image` (`fill`, `sizes` for 40vw / 50vw / 33vw / 290px): the 1920-wide course
  pictures arrive at the size shown. The first row of the first page loads at once, the rest as they come near
  (`loading="lazy"`). The catalog is below the top of the page, so nothing in it is preloaded ahead of the page's own
  picture. The box keeps its 16:9 shape before the picture arrives, so nothing moves. A card picture's signed link is
  the same for an hour (`stableMinutes` in `signBlobUrl`), so the optimizer keeps one copy.
- **The page is divided into shelves** (owner, 16 December 2026: "better filter and partition of courses"): the
  certifications of each company, Projects, For leaders and teams, For engineers. `src/lib/studio-shelves.ts` works the
  shelf out from the type, company and area the admin chose, so a new course finds its place; an empty shelf is not shown.
- **The filters are always in view,** on a phone too (owner, same day: "keep More Filters always visible"):
  `StudioFilters.tsx`. The shelves as chips, then search, Company, Level, Topic, Length and Sort. Each choice says how
  many courses it gives with the others as they are; one that gives none is not offered. Industry is not a filter here:
  half the courses had none and three had all of them. Topics that only say "exam" are left out.
- **The choices are in the address** (`/studio?company=Claude`), so a link can open a filtered list and the Back button
  from a course brings it back. Check: `node scripts/studio-filters-check.mjs`.
- **Sizes to press:** chips and every control of the filters are 44 pixels tall on a phone; the
  play button is 36 pixels drawn and 48 to press (`st-play`); the whole card is the link to the course page.
- Twenty-four courses to a page (a multiple of four: four in a row).

### The course page (`src/app/studio/[slug]/page.tsx`)

The owner's words (2026-11-13): the preview lessons and what is in each module were "very much
compressed", and "what you build ... just looks like a paragraph". So, on a course page and on any
page that lists what a course holds:

- **Nothing is cut short.** A lesson shows its whole name, its length, and the module it belongs to
  on a line of its own. No `truncate` on the name of a lesson or a module.
- **Preview lessons** are one band at the top of the curriculum (`PreviewList`): a play tile, "Preview 2,
  3 min", the name, the module. They are called "preview lessons" that "play right here, no sign-in
  needed". Never "free".
- **A module is a card**: a numbered tile, "Module 3", its name, how much is in it (items, time, and
  how many lessons, labs, demos and quizzes), and its lessons below, one to a line (`LessonLine`): a
  small tile in the colour of its kind, the name, the minutes, and a lock, a "Preview" tag or a tick.
- **"What you build" is a path, not a paragraph** (`CourseAbout`): a numbered tile for each part,
  joined by a line; the name; one line that says what gets built; then three to five ticked points.
  The description is written that way (see `src/lib/lms-about.ts` and the Course Factory skill
  `new-course`): a bullet with a name, and its points as bullets set in under it. A course published
  before this has its points in `src/data/lms/build-points.ts`.
- **Reading text is justified** (`st-justify`), in a column no wider than the page allows comfortably.
- The top of the page is `st-deep`, the call to buy is `st-card st-solid`: they follow the theme.
- **Complimentary access on every course page** (owner, 27 November 2026: "this will be for any new courses also ... this is rule"). The tile "Want complimentary access to the Learning Studio?" with "Click here" to `/complimentary-access` sits above "About this course", and closing a preview offers the same message as a pop-up once per browser session (`src/components/academy/ComplimentaryInvite.tsx`). Both live in the one course template, so a new course has them by itself; never remove them from a course.
- The Claude Partner line is used word for word (`TIER_LINE` in `src/components/ClaudePartner.tsx`), with the
  badge on its cream card. Never recolour the badge, never add a tier claim.
- Courses are never called "free". What is open to watch is the preview lessons: call them "preview lessons".
  An email, a LinkedIn message or a post never says "no sign-up" (owner, 14 November 2026: "remove word no
  sign up as we are making it payed option now preview is free"): it read as if the whole course were open.
  On a course page itself the small hint "Previews need no sign-in" stays, because there it tells a visitor
  what the preview button does.

### A coding exercise in the lesson player (`src/components/academy/CodingPane.tsx`)

The paper look of the players, light, like the quiz: one `bg-raised` card with a hairline.

- **Kind colour violet** (`KIND_COLOR.coding`, the tone of "something to do or practise"): its bar on the course map has the
  fixed height of a quiz, its line in a module carries a code tile and "Code", the course page counts "coding exercises".
- **Two columns from 1280 wide, one below that**: the task (markdown, hints one at a time) and the editor (CodeMirror,
  Python colours, line numbers, the active line in the blue tint, a blue focus ring). On a phone the task comes first, then
  the editor, the buttons wrap; every button is at least 40 pixels high.
- **Three buttons**: Run tests (the one blue, filled button), Reset and Show solution (outlined). Show solution stays off,
  with the reason under it, until the tests have run once.
- **Results, test by test**, in a list with a hairline: a green tick or a red cross, the test's name in mono, the message in
  plain text, "Details" for what it printed and the traceback. Green, amber and red only for status. The line above the
  list says it in words: "4 of 6 tests passed." The panel is a polite live region, so a screen reader hears the result.
- **Keyboard**: Tab indents inside the editor; Esc then Tab leaves it; Ctrl or Cmd + Enter runs the tests. The hint says so
  under the editor.
- **"Try it live (optional)"** is a soft `bg-gray-50` panel under the results, shown only after a run: a password field for
  the learner's own key, Run live, the output. Under the field, one line: "Your key stays in this browser and is sent only
  to OpenAI." It says it is not part of the grade.
- The solution is shown in the dark code block the site already uses for code in lesson text.

### The picture of a blog post, and of a shared link

The owner's words (13 November 2026): every blog should have an icon, "really cool and relevant to
the blog", "colorful", and made the same way "in future ... by the Foundry agent, whoever is going to
write the blog". And of a link shared in a chat: "very blackish, and does not make it appealing".

- **A post's picture is its icon tile**, never an emoji and never a flat colour block. `<BlogArt>`
  draws it from the post itself (`src/lib/blog-icon.ts`): the icon from the post's emoji, the colour
  from the family of the post, two smaller tiles from its tags. It is on the blog list, at the top of
  a post, and under "Continue reading". Nothing is made or stored per post.
- The top of a post is `st-deep` with the theme's colours. A post's `coverColor` is not used.
- **The picture a shared link shows is light and coloured**, the same tile on a light ground
  (`src/lib/og-card.tsx`). Not the dark look: in a chat it reads as a black box.
- The full rules, and what a new page or a new post must have to be found, are in `docs/SEO.md`.

## 5. The menu

- **One level.** A section with more than one page is itself the link to its main page; its other pages
  are listed under it on a thin line and are always visible.
- Nothing in a menu only opens another menu. No arrows to unfold a group, no pop-out lists.
- **Exception, the admin centre (owner, 14 December 2026):** its group titles fold and unfold their pages, on every
  screen size, so the menu fits without scrolling. The group of the open page opens by itself; what the person opens
  or closes is remembered in the browser (`admin-menu-open`). Folded to icons, every page icon shows.
- Folded to icons, every icon is one link, with its name beside it on hover.
- The admin centre follows the same rule: groups of pages, one level. The sections of a page
  (the dashboard's tabs) belong at the top of that page, not in the menu.
- The site menu is `portalNav` in `src/lib/portal-nav.ts`; the admin's is `GROUPS` in `src/components/admin/AdminShell.tsx`.

## 5a. A link opens in the same tab

Owner, 16 December 2026: "any link i click on website it opens in new tab, this should not happen ... only open link in
new tab in main chatbot." This replaces the rule of 15 December. Every link of the public site, to our pages and to other
sites, opens in the same tab; only the links inside Buzz's chat, and the course links inside a
form (`CoursePicker`: a half-filled form must not be left; owner, same day), open a new one (they carry `data-new-tab`). The rule is
`src/lib/same-tab.ts`, applied in one place, `src/components/SameTabLinks.tsx`: write a plain `<Link>` or `<a>`, without
`target="_blank"`. The admin centre, the CRM and the lesson players keep what each link says.

**The assistants' names** (owner, 16 December 2026): **Buzz** on the website, **Bell** inside a course (`src/lib/assistants.ts`), both with the same face.

**The assistant's window** (Buzz; the system is called GennoorCare) is small: 290 x 442 on a desktop, the lower half of the screen on a phone, words of
12.5 pixels (owner, same day: half the size it was). Its name stands alone at the top, with no line under it.
Its face is an illustration of the owner (`avatars/`) that blinks, never a photograph: always `<BotFace>`, which gives a still
picture to anyone who asked for less movement. The line puts
it away, the cross ends the chat, and until the cross is pressed the conversation stays, on every page and in every tab.
Check both with `node scripts/links-check.mjs`.
Its button steps to the left while a film's button passes under it, so that both can be pressed.

**The Ask section inside a course** (`CourseChat`, `AcademyAsk`) follows the same rules (owner, same day): the name alone at
the top with the same face, links in a new tab, the line puts it away, and the conversation stays, in the next lesson and in
another tab, until the cross ends it (`src/lib/kept-chat.ts`, two hours). It opens with the face large (`<BotFace large>`,
112 pixels). It answers about the course only, and it is the only assistant on a lesson page.

## 6. Motion

- Things arrive once, in order, and then stay still: `st-rise`, `st-fade`, `st-pop`, `st-left`, `st-right`,
  with `style={{ '--i': n }}` for the order. At the top of a page they play on load; further down, wrap the group in `<Reveal>`.
- One arrival per view is enough. Do not make every section slide in.
- Only the ring and the glows keep moving, slowly.
- Everything is switched off for visitors who ask their device for less motion. Nothing is hidden from a
  visitor without scripts.

## 7. Scrollbars

A page longer than the screen shows its scrollbar: grey, in the theme's own tone (`--st-scroll`), a little
wider on the page itself and thinner inside panels. Do not hide a vertical scrollbar. A row that slides
sideways (a carousel) may hide its own.

## 8. On a phone

- Design the 390-pixel width as carefully as the desktop. Grids fall to one or two columns; the picture
  at the top comes first when it is what the page is about (the film).
- Nothing scrolls sideways except a carousel. Long words and addresses wrap.
- Anything to tap is at least 40 pixels high.
- Cards breathe less on a phone: `p-5 sm:p-6`, not `p-6`. A video's control bar is shorter there too
  (`PlayerBar`), so it covers less of a small picture.
- A page draws no `<main>` of its own: the root layout already wraps every page in the one `<main>`.
- A YouTube video is `src/components/media/YouTubeLite.tsx`: its picture and the `st-play` button, with
  YouTube's player loaded only when pressed.
- The menu is a drawer behind the three-line button: the same one-level list.

## 9. The admin centre (paper)

Light and compact; it does not take the stage look.

**It follows the clock, like the public site** (owner, 14 November 2026: "in the admin panel, same process.
In the day, it will be light, and in the night, it will be dark"): its light paper from 07:00 to 18:00, its dark
look the rest of the time. The switch still works; a look chosen by hand holds until the next change of day
and night. (Before that day light was the default and dark was only ever chosen by hand.)
- The switch is `src/components/admin/AdminThemeSwitch.tsx`: a row at the foot of the admin menu (the CRM is in the same frame).
  The choice is kept in the browser under `gennoor.admin.theme` (as "look|until") and is separate from the
  public site's (`src/lib/theme.ts`, the end of the file). It is put on the page before anything is drawn.
- Dark is the stage's own colour values (the class `stage` on `<html>`), nothing else of the stage. So there is
  no second set of colours to keep: **a page of the back office must write every colour by name**, exactly as a
  public page does (section 2). `python scripts/stage-codemod.py --admin` lists the ones that do not, and
  `--admin --apply` converts them. Never `bg-white`, never a grey or a blue as a hex.
- A solid button with white words (`bg-emerald-600 text-white`, `bg-blue-600 text-white`) is right in both
  looks because `src/styles/stage.css` gives those backgrounds their dark-look colour by class name. A new solid
  colour needs its line there, or its white words go pale on dark.
- A chart library takes colours as plain values and cannot read a variable. Its grid, axis words and tooltip
  are set for both looks in `src/styles/globals.css` (the `.recharts-` rules). Where the colour of a column is
  chosen in the page, choose it by look with `useDarkLook()` (`src/hooks/useDarkLook.ts`), as
  `src/app/admin/azure-costs/page.tsx` does.
- **Measure both looks** before saying a page is done:
  `node scripts/contrast-check.mjs --back-office admin/learners crm/queue` (made-up data, see the file), or
  with the pages' real content on this machine and no word printed:
  `REAL=1 node --env-file=.env.local scripts/contrast-check.mjs --back-office admin admin/azure-costs`.
  Then look at it, at 1366 and at 390 wide. Content starts at the top left and uses the full
width; long lists scroll inside themselves and have filters and pages; a list that is loading says so and
never says "nothing yet" before the answer has arrived.

- **The frame** is `src/components/admin/AdminShell.tsx`, and there is only one (owner, 14 December 2026: one
  admin centre). The admin centre AND the CRM are drawn inside it: `src/app/admin/layout.tsx` and
  `src/app/crm/layout.tsx` both render it, so the menu never disappears and no admin page opens in a new tab or
  reloads the browser (only "View site" opens a new tab). The menu is one level, in groups: Overview, Courses /
  LMS, Learners, Sales, CRM, Content, Marketing, Analytics, Azure costs, Settings (`GROUPS`). The line at the top
  is a breadcrumb, `Group / Page / Record` (`CRM / Leads / Lead`). A person who has the CRM only sees the CRM
  group, and is taken to `/crm/queue` if they open an admin page. The CRM's own buttons (Refresh, New lead) sit
  in the CRM pages' header, and the CRM's leads are read once per CRM visit (`CrmProvider` is inside the CRM
  pages, not the frame). On a phone the top bar says where you are and the menu is a drawer; in the drawer each
  group folds under its title, and only the group of the page you are on is open at first (owner, 19 November
  2026). A new page is one new row in `GROUPS`, nothing more. Old addresses (`/admin?tab=traffic`,
  `/admin/tech-calls`, `/admin/costs`) are redirected in `next.config.js`, so links in old emails still work.
- **A slow sign-in check never signs anyone out** (owner signed out mid-work, 14 December 2026). next-auth says
  "unauthenticated" also when its session request fails or times out, so the frame (`Gate` in `AdminShell.tsx`) keeps the page,
  asks `/api/auth/session` again with waits of 1, 3 and 7 s (`confirmSession`, `src/lib/session-check.ts`), and goes to the
  sign-in page only when the server answers clearly with no session. A page of figures (`useFigures`) goes there only on our own
  `{"error":"Unauthorized"}` 401 (`isRealUnauthorized`), never on a timeout or a 5xx.
- **One page, one job.** The dashboard (`/admin`) shows the headline figures only; each former tab is its own page
  with its own address, its own data and its own loading and error state (Traffic, SEO health, Indexing, Calls &
  bookings, Cowork sign-ups, Email log, Certificates, Course feedback, Setup, Storage, Auth log). A thing is shown
  in ONE place: enquiries in the CRM, learners in Learner analytics, blog comments in Blog comments, money on
  Payments.
- **The admin kit** is `src/components/admin/ui.tsx` (owner, 13 December 2026: "the display the design the
  flow all needs to be smoother and best and easy"). Every admin page is built from it, so the pages read as
  one place: `AdminPage` (the margins, the title, one line on what the page is for, the page's own buttons on
  the right), `Notice` (what happened or what is wrong, one line, closable), `Section` and `card`, `Tile`
  (a headline number), `Segmented` (tabs and filters, with counts), `Pill` (where a thing stands),
  `EmptyState` and `Loading` (never a lone spinner, never "nothing here" before the answer), `PowerSwitch`
  (something that runs by itself: on or paused), and the class names `btn`, `btnPrimary` (the one main
  action, blue), `btnDanger`, `btnGhost`, `small`, `field`, `label`. A new page starts from these; a change of
  look is made there, once. Never a dark grey button with a grey hover: it turns pale in the dark look.
- **Go to.** Ctrl K (⌘K on a Mac), or the search in the top bar, opens a list of every page to jump to (`src/components/admin/AdminJump.tsx`). It is built from `GROUPS`, so a new
  row there is found by itself.
- **Every list can be narrowed.** A list of records has a search and a date filter (`useListView` and
  `ListToolbar` in `src/components/admin/ListControls.tsx`, or `DateRangeFilter` beside the page's own
  filters). A page of figures has one period picker at the top (Today, 7, 30, 90 India days, or your own dates),
  and a page without dates has none, so no filter is ever shown that does nothing.
- **One circle at a time.** `src/components/BusyPointer.tsx` turns a small circle by the pointer while
  something pressed is working. It never switches on the browser's busy pointer, it stays away when the
  pressed button turns its own circle, opening another page is shown only by the thin bar at the top, and a
  reading stops turning after a few seconds (owner, 19 November 2026: two circles, and a circle on a page
  that was already there).
  **And it always goes** (owner, 13 December 2026: "i see circles when i click in amdin on buttons and that
  doesnt go even when i click anywhere"). A change shows the circle for 10 seconds at most and holds the page
  for 6 at most; after that the page's own words or the button's own circle say it is still working. A POST
  that only reads figures sends the header `X-Gn-Read: 1` and counts as a reading. Escape lets go of the
  circle and the hold at once. A link's pressed ring goes as soon as something else is pressed.
- **A drop-down list keeps its arrow in the dark look.** The sheen of `.bg-raised` there is a background image,
  and it took the place of the arrow on a `<select>`: a grey box at its right. `stage.css` gives such a list its
  arrow back; a narrow list (`w-auto`) needs `pr-9` so its words do not run under the arrow.
- **A page of figures** follows `src/app/admin/learners/page.tsx` (Learner analytics):
  - The period comes first, in one row above everything it scopes: ready-made periods, then your own dates.
    While another period is being read, the last figures stay in place, faded. No spinner in their place.
  - Headline numbers are tiles (`Tile` in `ui.tsx`, four in a row on a desktop, two on a phone, `TileRow`): a
    small label with its (i), the number (no colour), one line under it. Optional: the change against the
    previous period of the same length (an arrow and a per cent; only this is green or red; `changePct`), a
    sparkline of the period in the series blue, and `onOpen` when the tile opens a breakdown. A figure that
    could not be read shows "Could not load" (`error`), never 0, and never 0 with the real figure in the line
    under it.
  - **Days are India days.** Every figure, chart and filter takes its days from `src/lib/ist-range.ts`: a day
    starts at 00:00 IST, "Today" is the India day, "7 days" is today and the six days before it, and the hourly
    chart is in IST. Never UTC midnight, never the browser's midnight.
  - **Only real people and real money.** Staff, the owner's and test accounts are left out of every figure about
    people (`isStaffOrTest`, `src/lib/audience.ts`; the list is the sign-in list, our own domain and the app
    setting `TEST_EMAILS`). Money is counted by `revenue()` in `src/lib/revenue.ts` and nowhere else: a course
    given through a coupon is a "Coupon enrolment", never a payment, a payer, a paid customer or revenue (owner,
    14 December 2026); a test-mode payment is kept apart.
  - **Says when it was read.** The header of a page of figures says "Live, read 09:28 IST" (`asOf` on
    `AdminPage`), and how far behind the source is where it is ("Azure bills lag up to a day").
  - **A failed read says so.** Where a source could not be read the page shows `DataError` ("Could not load X.
    Figures may be incomplete." with Retry). A `catch(() => [])` that turns an outage into 0 is a bug.
  - **Lists are one table**, `DataTable` in `ui.tsx`: a sticky grey header, a hairline between rows, a grey
    hovered row, numbers on the right in tabular figures, dates in IST (`14 Dec 09:28`), sorting by a header,
    a search, pages, and Download CSV. An empty table says why ("No enquiries between 7 and 14 Dec").
  - Spacing: the page `px-4 lg:px-6 py-4 lg:py-5`; 16 pixels between cards, 24 between sections; cards
    `rounded-xl p-4`; one chart for each card, 240 pixels high.
  - One job for each chart and one axis for each chart. Two measures are two charts side by side, never
    two scales on one chart.
  - **Chart colours come from one file**, `src/components/admin/palette.ts`, chosen by look with
    `chartColors(useDarkLook())`. Never a hex colour in a page.
    - One series is one blue (`#2a78d6`; `#4d94e8` in the dark look).
    - Ordered states (finished, in progress, not started; the steps of a funnel) are one hue from dark to light,
      then grey (`#1c5cab`, `#5996e0`, `#a8b0be`).
    - Categories (channels, enquiry types, cost services): at most six colours, in this order, then "Other" in
      grey: blue `#2a78d6`, teal `#14857a`, amber `#a87208`, violet `#7a5cd6`, rose `#d0517a`, slate `#6b7a90`
      (dark look: `#4d94e8`, `#1fae9d`, `#c98a12`, `#9a82e6`, `#e0708f`, `#8a97aa`). Each has at least 3:1
      against the card and the hovered-row grey in its look (WCAG 1.4.11); the ratios are in the file. The audit's
      first amber (`#c98a12`, 2.95:1) and teal (`#1a9e8f`, 3.01:1) failed on light paper and were darkened.
    - Red and green are never a series: they mean failed and done, and the change arrow of a tile.
    - A pie has at most five slices and "Other" (`topWithOther`); a long tail is a ranked bar list.
    Words and numbers stay in the grey text colours, never in the colour of the series.
  - Columns are at most 24 pixels wide, rounded at the top, 2 pixels apart, standing on zero. Every
    column can be read by pointing at it and by tabbing to it.
  - The same numbers are in a table under the charts and in the Excel download.
  - A tile and the chart beside it are counted by the same code, so they always add up to the same total.
  - At the end of the page, a short list says how each figure is counted and what the site does not
    record. An estimate is never shown as if it were measured.
- **Reading the figures** happens in one file for each page (`src/lib/learner-analytics.ts`), behind an
  address that checks the sign-in (`verifyAdmin`). Learners' names and emails stay inside the admin centre.
- **Looking at an admin page.** `scripts/shot.mjs` cannot: these pages are behind the sign-in. Look at
  them signed in, in the browser, at 1366 and at 390 wide. The sign-in check is never weakened or switched
  off in anything that is committed.
- **Asking before doing.** A question to the person is a small window of the page, never the browser's own
  grey pop-up (`prompt`, `confirm`, `alert`): in the CRM, `ask()` from `useCrm()`
  (`src/components/crm/CrmContext.tsx`); in the admin centre, `ask()` and `askFor()` from
  `src/components/admin/ui.tsx` (`askFor` with `field.mustBe` when a name must be typed to delete). It has a title that names the thing, one or two plain lines on
  what will happen, a field when a reason is wanted, and a red button only for a step that cannot be
  taken back. What happened afterwards is said by `notify()`.
- **Where things stand, in one row.** The CRM's `StepStrip` (`src/components/crm/shared.tsx`): a count
  under each step, in the order a lead moves through them. It is the summary on Today and the step
  filter on the Leads page. One row; not a board. The rest of the CRM's rules are in `docs/CRM.md`.
- **Words on a screen for staff are as plain as words for a visitor.** What happened and what to do next;
  never the name of a service, a permission or a status code on its own.

## 10. Before you say it is done

1. `npx tsc --noEmit` and `npx next build`.
2. Start the site (`npx next dev -p 3111`) and photograph the pages you touched, both looks, both widths:

       node scripts/shot.mjs <folder> --full home training          dark
       node scripts/shot.mjs <folder> --full --light home training  light

   Each page gives `<page>-1366.png` and `<page>-390.png`. Open them and look. (The pictures are dark
   unless `--light` is given, whatever the hour; the site itself follows the visitor's clock.)
3. Look for: text that cannot be read (light on light, dark on dark), a white or black box that
   does not belong, a button whose label is lost, a card the same colour as the page with no edge,
   something cut off or overlapping at 390, a sideways scrollbar.
   The owner's rule (13 November 2026): "when you change it to the light mode, the font should be
   properly visible." So measure it as well as look: `node scripts/contrast-check.mjs <pages>` opens each
   page in both looks and lists every piece of text that is hard to read. It must find none.
   It reads the words inside a drawing too. Until 14 November 2026 it skipped them (a drawing is hidden
   from screen readers, and the check took that to mean "not text"), and a dark bar with dark words on the
   Automation page went unnoticed until the owner saw it. It still cannot judge very large ghost numbers,
   the figure on an icon tile, or words over a photograph: look at those. And it sees a page as it opens,
   so a message that appears only after a button is pressed (a form's "sent", its error line, the hint
   inside a field) has to be looked at and measured by hand: 4.5 to 1 for small words.
4. A link, a form field name or an API address must not change when only the look changes.
5. A new page, or a page whose title changed: `node scripts/seo-head.mjs http://localhost:3111 <page>`
   and read what it prints against `docs/SEO.md`. Open its share picture (`/og/<key>`) and look at it.
6. After a change to `src/lib/theme.ts`, `PortalShell` or `ThemeSwitch`: `node scripts/look-check.mjs`.
   It must end with ALL OK.

## Emails

Every email the site sends is light all the way down, like the day look. The owner (13 November 2026),
about the navy band the emails used to open with, a small logo at the left of a wide dark strip: "looks
very blank ... I don't like that black color or blue color ... When it comes to our logo, we can have it
defined more appropriately."

- **The top is one picture**, `public/email/header.png`: the logo in the middle of a light band, in the
  brand's own lettering (Plus Jakarta Sans and Sora), with the ring of dots large and pale at both ends.
  `node scripts/email-art/logo.mjs` draws it. Never use the PNG files of `public/logos` in an email: they
  were made on a machine without the brand's lettering.
- **The frame** is `emailShell()` in `src/lib/crm/email-theme.ts`: that top, the body on white, a light
  foot with dark words. An email that builds its own frame takes `emailTop(title?, line?)` and
  `emailFoot()` from the same file. No dark band at the top, no dark foot, no navy block inside.
- **The one dark email** is the series the CRM sends (`briefShell()` in `src/lib/crm/brief-theme.ts`): a
  dark briefing with one moving picture, because the owner asked for exactly that on 12 November 2026
  ("not in the white background"). Its logo is `public/email/logo-dark.png`, drawn by the same script.
- **Email apps decide what is possible.** They remove SVG and brand fonts, and old Outlook lays a page
  out with Word. So: tables with their colour in `bgcolor`; pictures as PNG or GIF with a ground of
  their own (an app that turns pages dark then cannot make the logo unreadable); a width on every
  picture; nothing that needs a script.
- **Look before it ships.** Write the email to a file and photograph it 700 wide and 390 wide
  (`npx tsx scripts/crm-flow-test.ts --out <folder>`, then `node scripts/email-art/preview.mjs <folder> 640`
  for the series). Nobody can see from here how a real inbox draws it: say so.

## A dark block in the light look (`st-night`)

A block written white-on-navy carries `st-night`; in the light look it becomes a deep tint with dark
words. Two things went wrong once, and the rules now cover them:

- **A strength of white nobody had listed stayed white** (`text-white/65` on the AI Weekend page: white
  words on a light block). Every see-through white is now caught by the start of its class name, so write
  `text-white/NN` in any strength. A pale colour word (`text-green-300`, `text-primary-300`, ...) takes the
  deep shade of its colour. A colour written as a fixed value (`text-[#c4cede]`) is NOT caught unless it
  is added to the list in `src/styles/stage.css`: prefer the named classes.
- **A video player's own controls went dark on its black picture**, because the same rule reached inside
  it. `st-keep` on a thing, or on anything around it, leaves its colours alone. A player carries it
  (`PromoPlayer`).
- **A ground written as a fixed dark value, with words that follow the look** (the green bar of
  `ProcessFlow`, 14 November 2026): in the light look the words turned dark and the bar stayed dark.
  A ground and the words on it must change together. Give the ground a kit class that follows the look
  (`st-run`, `st-deep`, `st-solid`), never `style={{ background: ... }}` with a dark value.
- **The hint inside a field on such a block** is `placeholder:text-gray-500`. `-400` is too faint there in
  both looks (3.5 to 1 on the stage, 3.7 on the day look).

## Not to do

- No new colour families, no font beyond the two in section 3a, no second icon style. Icons are lucide, on tiles.
- No shine, glow or shadow on an icon, no solid colour square behind one, and no tile larger than the
  sizes in section 3. The tiles are calm on purpose.
- No tile beside every line of text; no three identical cards where a sentence would do.
- No all-capitals labels except `st-kicker` (and `st-deck-label`, which is the carousel's own); no accented word in every heading.
- No number shown large unless it is impressive and true.
