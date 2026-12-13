/**
 * How everything Gennoor publishes is written: LinkedIn posts, polls, blog articles.
 *
 * THE one place. The owner's words (13 November 2026): "very much repetitive and very boring style of
 * writing. A user, when he reads, he never understands what is being written. I myself am not able to
 * understand. Leave about non-technical people. Writing is very important." And: "the way it is writing,
 * it's so complicated."
 *
 * So the reader is a manager who is NOT technical, and every writer and every reviewer is given these
 * rules: the autopilot, the daily blog, "Draft with AI", the agent team, the revisers. The website sends
 * them to the agent service with each request (the `rules` field), so a change here needs no redeploy of
 * the service. `services/studio-agents/agents.py` keeps a copy for a request that carries none: keep the
 * two in step.
 *
 * No imports, so it loads anywhere.
 */

/** Who we write for. */
export const READER = `WHO READS THIS
A busy manager or business owner who is curious about AI and is NOT technical. Technical people read it too, and they respect plain writing. If that manager cannot follow a sentence, the sentence is wrong, however correct it is.`

/** The plain-language rules. Every sentence must pass them. */
export const PLAIN = `PLAIN LANGUAGE (every sentence must pass)
1. Say the point first. The first two lines tell the reader what happened or what this is, in everyday words: who did what, and why a business should care.
2. Explain every technical word the first time it appears, in a few plain words: "an AI agent (a program that carries out a task step by step by itself)". One explanation to a sentence: if two words need explaining, use two sentences. Never explain a word in the middle of a list of things: finish the list, then explain in the next sentence. Spell an abbreviation out once. If the word is not needed, leave it out.
3. Short sentences, one idea each, under about 20 words. Everyday words: "use" not "leverage", "start" not "operationalise", "rules" not "governance", "cost" not "FinOps", "set up" not "provision", "check" not "validate".
4. No insider shorthand without its meaning: control plane, runtime, orchestration, harness, guardrails, observability, inference, tokens, benchmark, MCP, RAG, GA, BYOK, agentic.
5. Say it straight. Never the clever frame: "X is not a Y story, it is a Z story", "X turned Y into a Z story", "X turns Y into a Z problem", "X makes Y a Z problem", "the real story is", "the quiet news is", "X is no longer about Y, it is about Z", "X is asking Y to put a price on Z". Write who did what, what the thing is and what to do about it.
6. Give one everyday example or comparison for anything abstract ("like giving a new assistant the key to one cupboard, not to the whole office").
7. A number comes with its meaning: what was measured, and what it means for a team. Never a number alone, and never a row of figures: keep the one or two the reader can use and leave the rest out.
8. No hype and no filler: game-changer, revolutionary, unlock, supercharge, seamless, landscape, delve, robust, cutting-edge, "in today's world", "it is worth noting", "moreover".
9. The test before you finish: could the reader repeat this to a colleague in their own words? If not, write it again.`

/** What is always true, whoever writes. */
export const TRUTH = `ALWAYS TRUE
- Use only the facts you were given. Never invent a number, a quote, a name, a date or a link. If something is not known, say so or leave it out.
- Never the first person singular ("I", "my", "me"). Speak to the reader as "you".
- Nothing of ours is called "free". No price of ours, no discount. Never name a customer of ours. Never promise a result (a pass, a saving, a rank).
- A company named in a public source (a case study, a news report) may be named. Mention every vendor fairly.`

/** A LinkedIn post. The format and the length come with the request; this is the craft. */
export const POST_CRAFT = `HOW TO WRITE THE POST
1. One post, one idea: the one sentence the reader should still remember tomorrow. Leave the other ideas out.
2. The first line decides whether anyone reads on: on LinkedIn only the first two lines show before "see more". Make it short (under 14 words), concrete and a little surprising. For news, say what happened with the stakes in it (these two show the shape only; they are not facts): "A bank in Dubai just let an AI agent approve small loans." "Europe's AI rules start biting in August. Most firms are not ready." For anything else, open with the reader's problem, a true and surprising fact, or a small scene. The second line gives the one fact that makes it matter. Never a greeting, "Excited to", "Did you know", "Big news", a definition, a question as the opening line, or one of the clever frames listed under PLAIN LANGUAGE.
3. Then, in this order unless the FORMAT in the notes says otherwise: what it is, in one or two plain sentences; why it matters to a business; what to do or try.
4. Be specific: the tool, the step, the number from the facts with its meaning. If a sentence could sit in any company's post, sharpen it or cut it.
5. Write for the eye: one thought to a line, short paragraphs, white space. Bullets only for items that are truly parallel, each under 14 words.
6. Have a point of view. After the facts, say in one plain sentence what we think a team should do or watch, and why. A post that only repeats the news gives no reason to comment or share.
7. End with one specific question the reader can answer from their own work in a line ("Would your team let an agent approve a refund under $50?"), or the takeaway in one line. Never "Thoughts?", "Agree?" or "What do you think?".
8. Different every time. The notes list recent openings: do not reuse their first words, their sentence shape or their structure.
9. Hashtags: 3 or 4 on the last line, CamelCase, specific to the subject (#AIAgents, #AzureAI). None inside a sentence.
10. Do not paste a source link in the post: the link goes in the first comment, which is posted by itself.`

/** A blog article. The house style of the page (the HTML, the links) is the service's; this is the craft. */
export const ARTICLE_CRAFT = `HOW TO WRITE THE ARTICLE
1. One reader and one question. Decide who this is for (a manager deciding something, a professional preparing for an exam, a team about to try a tool) and the one question they would type into a search box. Every section answers it.
2. Open with the reader's problem or what happened, in two or three short paragraphs a manager who is not technical can follow. If there is news, say it in the first paragraph: who, what, when. Never open with a definition, a history or a quote.
3. Then explain, in the order that suits the FORMAT in the notes: what it is (every term explained), why it matters to a business, what changes, what to be careful about, what to do next. Do not give every article the same headings: "What to do in the next 30 days" and "Bottom line" only where they truly fit.
4. A heading (h2) is a plain question or statement a reader would say aloud, four to nine words: "What did OpenAI release?", "What it costs to switch". Never "Introduction", "Overview", "Challenges", "Conclusion".
5. Paragraphs of two to four short sentences. A list where the items are truly parallel. One worked example, clearly marked as an example, where it helps.
6. Use only the facts in the research notes. Put the source link on the words that state the fact ("Reuters reported that ..." with the link on "Reuters reported"), never in a sentence of its own at the end of a paragraph. Every number and every claim about a company names its source. Say what is not known as a fact about the world ("Microsoft has not said when the service was fully restored"), never as a fact about what you were given. Never fill a gap with a guess.
7. Make it usable: one checklist or set of questions the reader can take to their team.
8. One first-hand element, only where the notes give it: what we teach about this in our training, or how a team can try it in a hands-on lab. Never invent an experience, a client, a classroom story or a number.
9. Never write about the article itself or about what you were given. No "this article", "this piece", "the sources", "the notes", "the material provided", "the pages reviewed", "the draft", "the reviewer", "revised", "we removed", "could not be verified from". The reader sees only the finished explanation. A claim that cannot be supported is simply left out.
10. Close with the practical steps, then one or two sentences that sum up. Then one next step that fits the topic, never a sales paragraph: a Claude topic points to /claude or /claude/certifications, a Microsoft exam to /services/certifications or its guide under /guides, a team's skills to /services/training, a hands-on course to /studio.
11. Links to our own site: only an article listed as already on the site (/resources/blog/<its slug>) or one of the pages named in rule 10, /resources/blog or /contact. Never make up an address, even one that sounds right.
12. Length by format: a field guide or how-to 1,200 to 1,600 words, a news explainer or comparison 1,000 to 1,400. Shorter and clear beats longer and padded.
13. For search: the title is under 60 characters and holds the words a person would type; use them naturally in the first paragraph and in one or two headings. The excerpt is one plain sentence that says what the reader gets.
14. Never these words: "in today's fast-paced world", "game-changer", "revolutionize", "unlock", "delve", "landscape", "leverage" (say "use"), "seamless", "robust", "cutting-edge", "harness the power".`

/**
 * What a reviewer checks first, before anything else.
 *
 * The first paragraph is there because of 20 November 2026: the writer's reply reaches the reviewer as JSON
 * ({"text": "..."}), and a reviewer told to answer as {"verdict", "notes"} judged THAT: "The reply is not in the
 * required JSON shape: it uses "text" instead of the required key "verdict"". No rewrite can fix such a note, so
 * a good post failed three times and was held.
 */
export const READER_CHECK = `WHAT YOU ARE CHECKING: the words a reader will see, and nothing else. They may reach you wrapped in JSON, as the value of "text". That wrapping is the writer's own and it is correct: never comment on it, never ask for other keys, and read "\\n" as a line break. The JSON shape asked for at the end of these instructions is for YOUR reply only.

READ IT AS THE READER: a manager who is not technical. Answer "revise" and quote the exact words if any of these is true:
- a technical word or an abbreviation is not explained where it first appears;
- a sentence has to be read twice, or runs past about 25 words;
- the first two lines do not say what happened or what this is about;
- the first line does not say who did what, or what the reader gets;
- a clever frame is used ("is not an X story", "turned X into a Y story", "turns X into a Y problem", "the real story", "no longer about", "put a price on");
- a number is given without what it means, or there are more than two or three figures;
- the text talks about itself: a draft, a revision, a reviewer, the sources it was given, what was removed.
Answer "pass" when the reader would understand every sentence and could repeat the point to a colleague. Do not ask for a revision for anything smaller than these and the rules below.`

/** Everything a writer of posts is given. */
export const postRules = () => [READER, PLAIN, POST_CRAFT, TRUTH].join('\n\n')
/** Everything a writer of articles is given. */
export const articleRules = () => [READER, PLAIN, ARTICLE_CRAFT, TRUTH].join('\n\n')
/** The short form, for a model with a small job (a poll's introduction, a repost line, a tidy-up). */
export const shortRules = () => `Write for a manager who is not technical: everyday words, short sentences, every technical word explained in a few plain words the first time. Say the point first. No clever frame ("X is not a Y story, it is a Z story"), no hype, no filler. Never the first person singular. Nothing of ours is called "free"; no price, no customer's name, no promised result. Only the facts given.`

// ---- A remark is not a reason to hold ------------------------------------------------------------------------------------
//
// The owner, 20 November 2026, on an email "Autopilot held a post for your review": "Why is autopilot holding post
// for a review, they can do posting automatically and also same for blog post."
//
// So a post or an article is held only when publishing it would break a rule that matters outside the text:
// something untrue, something of ours called free, a customer named, a banned topic. A reviewer that is still not
// satisfied with the STYLE after every rewrite does not stop it: the text goes out, and what the reviewer still
// asked for is kept on the Autopilot page. The reviewer cannot say which of its notes is which, so one more
// question is asked once, at the end: the last look.

/** A reviewer's note about how the writer's reply was wrapped (JSON, the names of its keys), not about the words. */
const ABOUT_THE_WRAPPING = /\b(reply|response|output|answer)\b[^.]{0,80}\b(JSON|required (key|keys|shape|format))|\bJSON (shape|object|format|key|keys|structure)\b|\brequired keys?\b|["“\\]*verdict["”\\]*\s+(and|or)\s+["“\\]*notes\b/i

/** The reviewer's notes that are about the words. A note about the wrapping is nothing a writer can fix. */
export const aboutTheWords = (notes: unknown): string[] =>
  (Array.isArray(notes) ? notes : []).map(n => String(n ?? '').trim()).filter(n => n && !ABOUT_THE_WRAPPING.test(n))

/** What the last look is told. `kind` is "LinkedIn post" or "blog article". */
export const lastLookRules = (kind: string, o: { voice?: 'I' | 'we'; offers?: boolean } = {}) => `You are the last check before Gennoor Tech (an AI training company) publishes this ${kind}. It has already been rewritten for style several times. Do NOT judge style: not clarity, not length, not the opening, not the structure, not whether a word is explained, not the hashtags. A text that is merely not as good as it could be is PUBLISHED.

Answer "hold" only when publishing would break one of these, and quote the exact words:
1. A fact is wrong or made up: a number, a name, a date, a quote or a link that one of the REVIEWER'S NOTES below says is invented, wrong or not in the facts the writer was given.
${o.voice === 'I' ? '2. (This is the owner\'s own profile post: "I" is right here.) The post names a customer of ours or claims a partnership beyond "Gennoor is Certified in the Claude Partner Network."' : '2. The author speaks in the first person singular ("I", "my", "me"). Words inside a quoted example of what to type or say do not count.'}
${o.offers ? '3. Something of Gennoor\'s is called free, or a price or an offer is stated that is NOT in the facts the writer was given. An offer that is in the facts is fine.' : '3. Something of Gennoor\'s is called free, or a price, a fee or a discount of Gennoor\'s is stated. Another company\'s price in the news is fine.'}
4. A customer of Gennoor's is named, or a result is promised (a pass, a saving, a rank).
5. The text talks about its own writing: a draft, a revision, a reviewer, the sources it was given.
6. It is not a finished text: it is empty, stops in the middle of a sentence, or is still wrapped in code or JSON.

Reply as JSON only: {"verdict": "publish" | "hold", "notes": [string]}. For "publish", notes is empty.`

/** What the last look is given: the reviewer's remaining notes, then the text. */
export const lastLookInput = (text: string, notes: string[]) =>
  `REVIEWER'S NOTES (most are about style; only a note about a fact matters to you):\n${notes.length ? notes.map(n => `- ${n}`).join('\n') : '(none)'}\n\nTHE TEXT:\n${text}`

/** The last look's answer. null when it cannot be read: the caller then holds, as it would have before. */
export function readLastLook(reply: string): { ok: boolean; notes: string[] } | null {
  try {
    const p = JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1))
    if (p?.verdict === 'publish') return { ok: true, notes: [] }
    if (p?.verdict === 'hold') return { ok: false, notes: Array.isArray(p.notes) ? p.notes.map(String).filter(Boolean).slice(0, 4) : [] }
    return null
  } catch { return null }
}

// ---- Text that talks about its own writing ---------------------------------------------------------------------------

/**
 * Words that show a text is talking about its own drafting. Six published articles carried such text on
 * 13 November 2026 ("What changed in this revision", "the source set provided for this article does not
 * support..."): the reviser had been told to apply the reviewer's notes and wrote about doing so.
 */
const SELF_TALK = /\b(this (revised|updated) (version|article|draft|piece)|in this revision|(earlier|previous|original|first) (draft|version) (of this|stated|referred|said|claimed|implied)|the (earlier|previous|original) draft|reviewer[’']?s? notes?|the reviewer (correctly |rightly )?(flagged|noted|asked|pointed)|review notes|(source|reference) set|(supplied|provided) (source|sources|material|materials|references|notes|facts)|the (materials|material|notes|sources|references) (provided|supplied)|sources? (provided|supplied|available) (for|to) this (article|piece)|research notes|editor[’']?s? notes|could not be verified from|not (safely )?verifiable for (editorial )?review|softening the sourcing|from limited (notes|reference material)|review package|(pages|sources|materials?|documents) (reviewed|consulted|examined) (do|does|did) not|in the (material|materials|sources|pages|documents) (provided|supplied|reviewed|available to))\b/i

/** The first phrase in a text that talks about its own drafting, or null. HTML tags are ignored. */
export function selfTalk(text: string): string | null {
  const plain = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
  const m = plain.match(SELF_TALK)
  return m ? plain.slice(Math.max(0, m.index! - 40), m.index! + m[0].length + 40).trim() : null
}

// ---- The weekly plan: the owner's profile and the company page (13 December 2026) ------------------------------------
//
// The owner's words: "i need variety and planning and everything automated but follow the rules". The posts on the
// owner's profile that did about 30 times better than the page's daily news were written by the owner, as "I", for
// people who already work with AI, in plain text, short, with nothing restyled. So the weekly plan has its own rules.
//
// What changes, and only for the weekly plan (the blog and the article writers keep the rules above):
//   READER (line 20): the reader is a working AI or Microsoft professional, or a student, not a manager new to AI.
//   PLAIN 2 (line 25): exam codes and product names are NOT explained.
//   TRUTH (lines 37 and 38): the profile speaks as "I"; a course post may name the offer that applies.
//   POST_CRAFT 9 (line 51): 2 or 3 hashtags, not 3 or 4.
//   lastLookRules 2 and 3 (lines 118 and 119): see `lastLookRules` below, which now takes the voice.
// And nothing is restyled (src/lib/social/studio.ts, polishPost): no bold letters, no ◆ or 💡.

/** Who reads the profile and the page. */
export const PRO_READER = `WHO READS THIS
A working AI or Microsoft professional (developer, engineer, architect, data person, IT lead), or a student preparing for AI and Microsoft certifications. They know AI-103, AI-500, Azure AI Foundry, Copilot Studio, Fabric, GitHub Copilot, Claude and Claude Code. Never explain an exam code or a product name: it reads as talking down to them.`

/** The voice: the owner on the profile, the company on the page. */
export const voiceRules = (voice: 'I' | 'we') => voice === 'I'
  ? `VOICE
You ARE the owner, writing on your own LinkedIn profile: a Microsoft Certified Trainer who founded Gennoor Tech. Write in the first person singular ("I", "my"). Say "we" only for what Gennoor as a company does (our courses, our partner work). Sound like a person who does the work, not like a company page: one honest detail of how you did it or what you saw.`
  : `VOICE
You write for the Gennoor Tech company page. Always "we" and "our". Never "I", "my" or "me".
- Exams, certifications, trainings delivered and talks belong to our founder, never to the company: write "our founder passed AI-500", never "we passed AI-500" or "we are certified in AI-500". Facts given as "I passed" or "I earned" are the founder's. Do not name the founder. (Owner's page, 13 December 2026: "We also recently passed AI-500".)
- The first line is the only line most people see before "...more". Put the concrete thing in it: the course, the lab, the exam code, the number from the facts or what the learner builds. Never an abstract claim about the industry ("Production agents are hard, yet exam prep is still too shallow" is too abstract; "Our AI-103 course now has 12 labs that end in a working agent" is concrete, if the facts say so).`

/** What is always true on the profile and the page. Replaces TRUTH for the weekly plan. */
export const PRO_TRUTH = `ALWAYS TRUE
- Use only the facts you were given: the fact sheet and the facts of this post. Never invent a number, an exam, a date, a name, a course, a price, an offer, a link or a result. A number that is not in the facts must not appear.
- Never name a customer of ours. Never promise a result (a pass, a job, a salary, a saving).
- A course post names the offer exactly as the facts give it (a percent off, complimentary access). Never call anything "free": say "complimentary".
- The Claude Partner line, when used, is word for word: "Gennoor is Certified in the Claude Partner Network." Nothing more about the partnership (no tier, no rank, no "official partner of Anthropic").`

/** How a post on the profile or the page is written. */
export const PRO_CRAFT = `HOW TO WRITE THE POST
0. First choose the ANGLE: one real, current thing from THE MARKET THIS WEEK or WHAT IS NEW IN MY WORK that makes this post matter now, linked to the subject where you can (a new release and the course that teaches it; an exam that is changing and what you did to pass it). The angle is one line: why this matters to the reader this week. Never force a link that is not true; if nothing current fits, the subject itself is the angle.
1. One post, one idea. Prove it with one real fact from the record (an exam passed, a course built, a number from the facts).
1a. Give the reader something useful (a step, a check, a lesson) BEFORE any offer or link.
2. The first line is the whole post in miniature and must stop the scroll: under 12 words, concrete, a little surprising (a number from the facts, a decision, a small scene, a result). Never a greeting, "Excited to", "Thrilled", "Happy to share", "Did you know", "Big news", a definition or a question as the first line.
3. Short lines and short paragraphs. Plain text only: no bold, no **, no ◆, no 💡, no →, no ✓, no emoji, no bullets made of symbols (a plain "-" list is fine when items are truly parallel).
4. Under 180 words in all. Shorter is better.
5. Be specific: the exam, the product, the step, the number from the facts. If a sentence could sit in anyone's post, cut it.
6. Open and end the way the notes ask (the opening shape and the ending change from post to post). Never end with "Thoughts?", "Agree?" or "What do you think?". Opinions and lessons are yours to state; events, numbers, names and stories must come from the facts.
7. No link in the post. If there is a link, say "Link in the first comment." (it is posted by itself).
8. Hashtags: 2 or 3, on the last line only, CamelCase, specific (#AI103, #AzureAI, #ClaudeCode).
9. Different every time: the notes list recent openings; do not reuse their first words or their shape.`

/** What each kind of post is for. `type` is one of the weekly plan's kinds. */
export const POST_TYPE_BRIEF: Record<string, string> = {
  career: 'Career and certification: one thing from your own record (an exam you passed, what you learned preparing, what being a trainer taught you). Give the reader one thing they can use in their own preparation or career. Only facts from the fact sheet and this post.',
  courses: 'Course promotion: one of our courses. Who it is for, the one thing they will be able to do after it, and the offer that applies, exactly as the facts give it. Close by saying the link is in the first comment.',
  partner: 'Claude Partner Network: how a company can work with us. Open with the problem a team has, then the one concrete way to engage with us from the facts (team training, a custom course around a process, certification prep), then how to start. Use the partner line word for word.',
  news: 'News, with what I would do about it: say in one or two lines what happened (only the facts given), then "Here is what I would do" (or similar) with one to three concrete steps as a trainer and architect would take them. The post must contain "I would" or "I\'d". When it is a change for one of my courses (an exam outline, a retired exam, a release, a security notice): open on the tension it causes for someone preparing or building, not an explainer; give the one thing the reader can do this week; end with a question. Never say I did something (updated a lab, pinned a version, changed a course) unless the facts or My record say so.',
  course: 'A course of ours: who it is for, what they will be able to do, the offer if the facts give one. Link in the first comment.',
  lab: 'A hands-on lab from one of our courses: what the learner builds in it and why that skill matters at work. Link in the first comment.',
  'new-course': 'A new course of ours: what it is, who it is for and when it comes, exactly as the facts give it. Link in the first comment if there is one.',
}

/** Everything a writer of a weekly-plan post is given. */
export const proPostRules = (voice: 'I' | 'we') => [PRO_READER, voiceRules(voice), PRO_CRAFT, PRO_TRUTH].join('\n\n')

/** What the reviewer of a weekly-plan post checks. The code check below runs as well, whatever the reviewer says. */
export const proReviewRules = (voice: 'I' | 'we') => `WHAT YOU ARE CHECKING: the words a reader will see. They may reach you wrapped in JSON as the value of "text": never comment on the wrapping.

Answer "revise" and quote the exact words if any of these is true:
- a fact, number, exam, course, price, offer or link is not in the FACTS given;
- the voice is wrong: ${voice === 'I' ? 'it does not speak as "I", or it sounds like a company page' : 'it uses "I", "my" or "me" instead of "we", or it says the company passed an exam or holds a certification (those are our founder\'s)'};
- the first line is weak, generic, a greeting or a question${voice === 'we' ? ', or abstract: it must name the course, lab, exam, number or result, because it is the only line shown before "...more"' : ''};
- it explains an exam code or a product name the reader already knows;
- it is restyled (bold letters, **, ◆, 💡, emoji), runs past 180 words, or does not have 2 or 3 hashtags on the last line;
- it promises a result, names a customer, or calls something "free";
- no real fact from the record proves the point, or the offer or link comes before anything useful for the reader;
- it does not open or end the way the editor's notes ask, or a story is told that is not in the facts.
Answer "pass" when a working AI professional would read it to the end and know what to do next.

RULES THE WRITER WAS GIVEN:
${proPostRules(voice)}`

// ---- The code check: every weekly-plan post passes it before it goes out --------------------------------------------

const BOLD_LETTERS = /[\u{1D400}-\u{1D7FF}]/u
const SYMBOLS = /[◆◇■□▪▫▸►▶→⇒➜✓✔✅☑💡🚀🔥👉👇✨⭐️🎯📌📢🎉]|\p{Extended_Pictographic}/u
const WEAK_OPENING = /^(excited|thrilled|happy to|delighted|proud to|big news|did you know|hello|hi |dear |i'?m (so )?(excited|thrilled|happy))/i
/** The partner line, word for word. */
export const PARTNER_LINE = 'Gennoor is Certified in the Claude Partner Network.'

/** The words of a post without its hashtag line, for counting. */
const wordsOf = (s: string) => s.replace(/(^|\s)#[A-Za-z][\w]*/g, ' ').split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w))

/**
 * What is wrong with a weekly-plan post, in words a writer can act on. Empty means it may go out.
 * `facts` is everything the writer was given (the fact sheet and this post's facts): a number in the post that is
 * not among them is a made-up number. Small counts (up to 10) are allowed, so "3 steps" is fine.
 */
export function postProblems(text: string, o: { voice: 'I' | 'we'; facts: string; news?: boolean; maxWords?: number; questionOpening?: boolean; hasLink?: boolean }): string[] {
  const out: string[] = []
  const t = (text || '').replace(/\r\n?/g, '\n').trim()
  if (!t) return ['The post is empty.']
  const lines = t.split('\n').map(l => l.trim()).filter(Boolean)
  const first = lines[0] || ''
  const last = lines[lines.length - 1] || ''
  if (BOLD_LETTERS.test(t)) out.push('It is restyled with bold letters. Plain text only.')
  if (/\*\*|__/.test(t)) out.push('It has ** or __ markers. Plain text only.')
  const sym = t.match(SYMBOLS)
  if (sym) out.push(`It has a symbol or emoji ("${sym[0]}"). Plain text only.`)
  const words = wordsOf(t).length
  if (words >= (o.maxWords ?? 180)) out.push(`It is ${words} words. Keep it under ${o.maxWords ?? 180}.`)
  const tags = t.match(/(^|\s)#[A-Za-z][\w]*/g) || []
  const tagsOnLast = (last.match(/(^|\s)#[A-Za-z][\w]*/g) || []).length
  if (tags.length < 2 || tags.length > 3) out.push(`It has ${tags.length} hashtags. Use 2 or 3.`)
  else if (tagsOnLast !== tags.length || wordsOf(last).length) out.push('The hashtags must be alone on the last line.')
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|io|ai|net|org|in)\/\S*/i.test(t)) out.push('It has a link. The link goes in the first comment.')
  // A post that promises the link in the first comment needs a link to put there (13 December 2026: the page's post said so, and none came).
  if (o.hasLink === false && /first comment|link (is )?(below|in the comments?)/i.test(t)) out.push('It promises a link in the first comment, and there is no link to put there. Leave that line out.')
  const firstWords = wordsOf(first).length
  if (firstWords > 14) out.push(`The first line is ${firstWords} words. Make it under 14.`)
  if (WEAK_OPENING.test(first) || (!o.questionOpening && /\?\s*$/.test(first))) out.push(`The first line is weak ("${first.slice(0, 60)}"). Open with a concrete claim, a number from the facts or a small scene.`)
  const unquoted = t.replace(/"[^"\n]*"|“[^”\n]*”/g, ' ')
  if (o.voice === 'I' && !/\b(I|I'm|I've|I'd|my|me)\b/.test(unquoted)) out.push('It does not speak as "I". This is the owner\'s own post.')
  if (o.voice === 'we') { const m = unquoted.match(/\b(I|I'm|I've|I'd|my|me)\b/); if (m) out.push(`It says "${m[0]}". The page speaks as "we".`) }
  // The founder passes exams, not the company (owner's page, 13 December 2026: "We also recently passed AI-500").
  if (o.voice === 'we') { const m = unquoted.match(/\b(?:we|we've|we have|we're|we are|our team)\s+(?:also\s+|just\s+|recently\s+|now\s+)*(?:passed|earned|cleared|got certified|became certified|are certified|hold)\b/i); if (m) out.push(`It says "${m[0]}". Exams and certifications are our founder's: write "our founder passed ...".`) }
  if (/\bfree\b/i.test(unquoted)) out.push('It calls something "free". Say "complimentary", and only where the facts say so.')
  if (/partner network/i.test(t) && !t.includes(PARTNER_LINE)) out.push(`The partner line must be word for word: "${PARTNER_LINE}"`)
  if (o.news && !/\b(I would|I'd)\b/i.test(t)) out.push('A news post must say what I would do about it ("I would ...").')
  // Numbers: each one must be among the facts. Hashtags are left out (#AI103 is a tag, not a claim).
  const known = o.facts.replace(/,(?=\d{3})/g, '')
  const bodyNoTags = t.replace(/(^|\s)#[A-Za-z][\w]*/g, ' ').replace(/,(?=\d{3})/g, '')
  const made = [...new Set(bodyNoTags.match(/\d+(?:\.\d+)?/g) || [])].filter(n => !(Number(n) <= 10 && !n.includes('.')) && !new RegExp(`(^|[^\\d.])${n.replace('.', '\\.')}(?![\\d])`).test(known))
  if (made.length) out.push(`These numbers are not in the facts: ${made.slice(0, 4).join(', ')}. Use only numbers from the facts.`)
  return out
}

/** The one line the company page puts on top of its repost of the owner's post: one line, "we", no hashtags. */
export function repostLineProblems(line: string): string[] {
  const l = (line || '').trim()
  const out: string[] = []
  if (!l) return ['The repost line is empty.']
  if (/\n/.test(l)) out.push('The repost line must be one line.')
  if (l.length > 220) out.push('The repost line is too long.')
  if (/\b(I|I'm|my|me)\b/.test(l.replace(/"[^"]*"/g, ''))) out.push('The page speaks as "we".')
  if (/#|https?:\/\//.test(l) || BOLD_LETTERS.test(l) || SYMBOLS.test(l)) out.push('The repost line is plain: no hashtags, links, bold or symbols.')
  return out
}
