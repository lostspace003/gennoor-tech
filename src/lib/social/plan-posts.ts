/**
 * The 30-day LinkedIn plan, 16 December 2026 to 15 January 2027 (owner, 15 December 2026: "Yes, build and schedule").
 * 28 posts on the owner's profile, in the owner's voice, each with one saveable picture and its first comment. The
 * page reposts five of them (one a week). Each post is made two days before its time by `planTick`
 * (src/lib/social/plan.ts): a fresh look at the news may change only its opening, the picture is drawn and checked
 * word by word (src/lib/social/infographic.ts), and it is scheduled in the Social studio, where it can be edited or
 * cancelled. Post 19 moved from 5 to 15 January: a carousel of the owner's was already booked on 5 January.
 *
 * `picture` is the art brief: every word in double quotes must appear in the picture exactly. Data only, no imports.
 */
export type PlanStyle = 'clean' | 'notebook' | 'gif-levels' | 'gif-loop'
export interface PlanPost {
  id: string
  /** When it goes out, India time. */
  at: string
  /** The company page reposts it with one line, right after. */
  page: boolean
  format: string
  style: PlanStyle
  /** What the news check looks for two days before; empty when the post is a personal story that stays as written. */
  news: string
  text: string
  firstComment: string
  picture: string
}

export const PLAN_FIRST = '2026-12-16'
export const PLAN_LAST = '2027-01-15'

export const PLAN: PlanPost[] = [
  {
    "id": "01-patterns",
    "at": "2026-12-16T09:00:00+05:30",
    "page": false,
    "format": "Series notes, part 1 of 5",
    "style": "notebook",
    "news": "Microsoft Foundry or Microsoft Agent Framework releases about building or orchestrating several AI agents",
    "text": "Foundry agents can now be built inside GitHub Copilot. Part 1 of 5.\n\nMicrosoft made the Foundry plugin in the GitHub Copilot app generally available this week. Building one agent just got easier.\n\nThe harder question comes next: when you have several, who talks to whom?\n\nMicrosoft Agent Framework gives you five patterns for that.\nSequential: each agent passes its work to the next.\nConcurrent: agents work at the same time, and you merge the results.\nHandoff: one agent passes the case to a specialist.\nGroup chat: agents discuss, and a manager picks who speaks.\nMagentic: a manager agent plans the work and hands it out.\n\nMy rule after building these for my AI-500 course: start with one agent, and add a second only when a test shows it helps.\n\nThis is part 1 of a five-part series. Every Wednesday I add one page: tools, memory, security, then monitoring.\n\nSave this one. It is the map for the rest.\n\n#AI500 #MultiAgent #MicrosoftFoundry",
    "firstComment": "The AI-500 course builds each of these patterns in Python on Microsoft Foundry, with a lab for every one: https://gennoor.com/studio/ai-500",
    "picture": "Header, large hand lettering: \"MULTI-AGENT PATTERNS: CHEAT SHEET\"\nUnder it a highlighted banner: \"AGENTS IN PRODUCTION - PART 1 OF 5\"\nA small tagline: \"Pick the pattern before you write the code.\"\nSix numbered boxed sections in a 3 by 2 grid, each with a highlighter header, a tiny flow doodle and 2 short lines:\n1. SEQUENTIAL - doodle: three boxes in a line with arrows. Lines: \"Each agent passes its result to the next\" / \"Use for: draft, review, publish\"\n2. CONCURRENT - doodle: one box splitting into three parallel boxes that merge. Lines: \"Agents work at the same time\" / \"Use for: security, cost and speed reviews\"\n3. HANDOFF - doodle: a box passing a baton to another box. Lines: \"One agent hands the case to a specialist\" / \"Use for: support triage\"\n4. GROUP CHAT - doodle: four boxes around a table. Lines: \"Agents discuss, a manager picks who speaks\" / \"Use for: planning and review\"\n5. MAGENTIC - doodle: a manager box with a checklist directing small boxes. Lines: \"A manager plans and assigns open tasks\" / \"Use for: research with unknown steps\"\n6. KEY TAKEAWAY - a speech bubble: \"Start with one agent. Add a second only when a test shows it helps.\"\nA yellow sticky note in a corner: \"Built on Microsoft Agent Framework\""
  },
  {
    "id": "02-four-ways",
    "at": "2026-12-17T09:00:00+05:30",
    "page": true,
    "format": "Comparison table",
    "style": "clean",
    "news": "Azure OpenAI or Microsoft Foundry changes to fine-tuning, retrieval (RAG) or prompting",
    "text": "Most teams reach for fine-tuning when a better prompt would do.\n\n\"Should we train our own model?\" is the question I hear most from teams starting with AI. Usually the honest answer is not yet.\n\nThere are four ways to make a model useful for your work, and they cost very different amounts of time.\nPrompting changes the instructions. You can test it in minutes.\nRAG lets it answer from your own documents and show where the answer came from.\nFine-tuning teaches a style or a format. It does not teach new facts.\nAgents take steps and use tools. They need limits and a person who approves.\n\nThe order I suggest: prompt first, add RAG for facts, fine-tune for style, and bring in agents only when the task needs actions.\n\nThe table has the Azure service for each one. Save it for your next planning meeting.\n\n#GenerativeAI #AzureAI #RAG",
    "firstComment": "I teach this exact order, prompt, then RAG, then a checked agent, in my AI-103 course on Microsoft Foundry: https://gennoor.com/studio/ai-103",
    "picture": "Title at top, large: \"PROMPTING vs RAG vs FINE-TUNING vs AGENTS\"\nSubtitle: \"Which one does your problem actually need?\"\nTop half: four tall coloured cards side by side, each with an icon, a name and three short bullet lines:\nCard 1 \"Prompting\" (blue): \"Change the instructions\" / \"Minutes to try\" / \"Start here, always\"\nCard 2 \"RAG\" (teal): \"Answer from your documents\" / \"Needs a search index\" / \"Shows its sources\"\nCard 3 \"Fine-tuning\" (amber): \"Teach a style or format\" / \"Needs hundreds of examples\" / \"Not for new facts\"\nCard 4 \"Agents\" (violet): \"Take steps and use tools\" / \"Needs limits and approvals\" / \"Most power, most risk\"\nBottom half: a comparison table with a header row \"Question | Prompting | RAG | Fine-tuning | Agents\" and these rows:\n\"Uses your own data? | No | Yes | Partly | Yes, through tools\"\n\"Effort to start | Low | Medium | High | Medium to high\"\n\"Keeps facts current? | No | Yes | No | Yes\"\n\"Azure service | Foundry playground | Azure AI Search | Foundry fine-tuning | Foundry Agent Service\"\n\"Best first use | Drafts and summaries | Policy Q&A | Fixed output format | Multi-step tasks\"\nUnder the table a highlighted rule box: \"Rule of thumb: try prompting first, add RAG for facts, fine-tune for style, use agents only when the task needs actions.\""
  },
  {
    "id": "03-timeline",
    "at": "2026-12-18T09:00:00+05:30",
    "page": false,
    "format": "Personal story with a timeline",
    "style": "clean",
    "news": "",
    "text": "My first Microsoft certification is dated January 2022. My newest, October 2026.\n\nIn between: 27 Microsoft exams on my transcript, and 24 active Microsoft and GitHub certifications.\n\n15 of those 24 are dated 2026. Agents changed what I teach, so I went back to being a student.\n\nThe timeline in the picture is every date that mattered, from DP-100 to AI-500.\n\nThree things I would tell anyone starting today:\nPick a path, not an exam. AI-900, then AI-103, then AI-500 is one path. Five random exams is not.\nBuild before you book. I never sat an exam on a service I had not built something with.\nTeach it to someone. Explaining a topic to a class shows you the gaps faster than any practice test.\n\nWhich exam is next on your list?\n\n#MicrosoftCertified #AzureAI #CareerGrowth",
    "firstComment": "My full Microsoft Learn transcript, every exam and date: https://learn.microsoft.com/en-us/users/lostspace003/transcript/vjw63s4jxnmmwre?tab=credentials-tab",
    "picture": "Title at top, large: \"FROM DP-100 TO AI-500\"\nSubtitle: \"My certification timeline, 2022 to 2026\"\nA vertical timeline down the centre with a thin blue line and round dots. Each dot has a date on the left and a card on the right with the exam code in bold and the name under it:\n\"Jan 2022\" - \"DP-100\" \"Azure Data Scientist\"\n\"Apr 2022\" - \"AI-900\" \"Azure AI Fundamentals\"\n\"May 2022\" - \"AI-102\" \"Azure AI Engineer\"\n\"Dec 2022\" - \"AZ-400\" \"DevOps Engineer\"\n\"Nov 2025\" - \"GH-300\" \"GitHub Copilot\"\n\"Mar 2026\" - \"AB-100\" \"Agentic AI Business Solutions Architect\"\n\"Jul 2026\" - \"DP-700\" \"Fabric Data Engineer\"\n\"Aug 2026\" - \"AI-103\" \"Azure AI Apps and Agents Developer\"\n\"Sep 2026\" - \"GH-600\" \"Agentic AI Developer\"\n\"Oct 2026\" - \"AI-500\" \"Multi-Agent AI Solutions\" (this last card larger, with a navy background and white text)\nAt the right side, three stacked stat tiles: \"27\" with \"Microsoft exams passed\", \"24\" with \"active Microsoft and GitHub certifications\", \"15\" with \"certifications dated 2026\"."
  },
  {
    "id": "04-levels-gif",
    "at": "2026-12-19T10:30:00+05:30",
    "page": false,
    "format": "GIF that builds a staircase",
    "style": "gif-levels",
    "news": "Microsoft Foundry Agent Service releases",
    "text": "The hard part of building agents starts at level 4.\n\nLevels 1 to 3 feel like progress: a good prompt, an app that calls a model, answers from your own documents.\n\nThen the model has to do something. Call a function. Change a record. That is where you need limits, logs and a person who approves.\n\nSo I drew the whole climb on one page. Eight levels, from your first prompt to an agent running in production on Azure.\n\nHow I read it:\nLevels 1 and 2 take a week.\nLevels 3 to 5 are the real building: search, tools, then a proper agent.\nLevels 6 to 8 turn a demo into something your manager will sign off: agents that work together, checks before anything goes out, and monitoring after.\n\nSave it, and tell me in the comments which level you are on today.\n\n#AIAgents #MicrosoftFoundry #AzureAI",
    "firstComment": "Levels 2 to 5 are the ground my AI-103 course covers, and level 6 onward is AI-500. Both are in the Gennoor Learning Studio: https://gennoor.com/studio",
    "picture": ""
  },
  {
    "id": "05-golive",
    "at": "2026-12-20T10:30:00+05:30",
    "page": false,
    "format": "Checklist one-pager",
    "style": "notebook",
    "news": "Microsoft guidance or releases on putting AI agents into production safely (evaluations, approvals, monitoring)",
    "text": "Seven checks I run before any AI agent goes live.\n\nMicrosoft published a reference support assistant on Azure this week. One detail stood out to me: its agents run a diagnostic only after the user confirms.\n\nThat is check number 2 on my list. None of the seven is about the model. All of them are about what happens when the model is wrong.\n\n1. Every tool has the smallest permission that works.\n2. Anything that changes data waits for a person to approve.\n3. The agent signs in with its own identity, never a shared key.\n4. There is a test set of real questions, with the answers you expect.\n5. Harmful content is filtered on the way in and on the way out.\n6. Every run is traced, so you can see which tool did what.\n7. There is a spending limit, and someone is alerted before it is reached.\n\nIf a demo skips these, it is still a demo.\n\nSave it for the review meeting before your next launch.\n\n#AIAgents #ResponsibleAI #AzureAI",
    "firstComment": "These seven are the spine of the production modules in my AI-500 course, from zero-trust identity to observability and budgets: https://gennoor.com/studio/ai-500",
    "picture": "Header, large hand lettering: \"7 CHECKS BEFORE AN AI AGENT GOES LIVE\"\nA small tagline under it: \"Not about the model. About what happens when it is wrong.\"\nSeven numbered rows down the page, each with a hand-drawn tick box on the left, a highlighter header and one short line, plus a tiny doodle on the right:\n1. \"LEAST PERMISSION\" - \"Each tool gets the smallest access that works\" - doodle: a small key\n2. \"HUMAN APPROVAL\" - \"Changes to data wait for a person\" - doodle: a hand with a check mark\n3. \"OWN IDENTITY\" - \"The agent signs in as itself, no shared keys\" - doodle: an ID badge\n4. \"TEST SET\" - \"Real questions with expected answers\" - doodle: a clipboard\n5. \"CONTENT SAFETY\" - \"Filter harm on the way in and out\" - doodle: a shield\n6. \"TRACING\" - \"See which tool did what, every run\" - doodle: a magnifying glass over a path\n7. \"BUDGET\" - \"A spending limit, with an alert before it\" - doodle: a coin and a bell\nA pink sticky note at the bottom right: \"If a demo skips these, it is still a demo.\""
  },
  {
    "id": "06-ai103-30days",
    "at": "2026-12-21T09:00:00+05:30",
    "page": false,
    "format": "Mind map and learning path",
    "style": "clean",
    "news": "the Microsoft AI-103 exam or Azure AI apps and agents training",
    "text": "Here is how I would prepare for AI-103 in 30 days.\n\nAI-103 is Microsoft's exam for building AI apps and agents on Azure. I passed it in August 2026 and built a full course for it, so this is the plan I give people who ask.\n\nMy course has five modules. I mapped them onto four weeks.\nWeek 1: Microsoft Foundry and prompts.\nWeek 2: RAG with Azure AI Search, then agents.\nWeek 3: language and vision, including speech and Content Understanding.\nWeek 4: evaluations, content safety, monitoring and a practice exam.\n\nOne habit matters more than the plan: build one small thing for every area you study. The exam asks you to choose between services, and you remember the ones you have built with.\n\nSave this, and send it to the colleague who keeps saying they will start next month.\n\n#AI103 #MicrosoftCertified #AzureAI",
    "firstComment": "The full AI-103 course, with the labs for every week above: https://gennoor.com/studio/ai-103",
    "picture": "Title banner at top, navy with white text: \"HOW TO PREPARE FOR AI-103 IN 30 DAYS\"\nA mind map: in the centre a large rounded blue tile with the text \"AI-103\" and under it \"Azure AI apps and agents\". Five branches with thin connector lines, each ending in a labelled group box with 3 small item chips:\nBranch 1 \"Generative AI apps\": chips \"Model catalog\", \"Prompts\", \"RAG with AI Search\"\nBranch 2 \"Agents that act\": chips \"Foundry Agent Service\", \"Tools\", \"Agent Framework\"\nBranch 3 \"Language\": chips \"Text\", \"Speech and voice\", \"Translation\"\nBranch 4 \"Vision\": chips \"Images\", \"Content Understanding\", \"Search\"\nBranch 5 \"Production\": chips \"Evaluations\", \"Content Safety\", \"Monitoring\"\nAt the bottom a panel titled \"Suggested 4-week path\" with 4 numbered steps joined by arrows:\n1 \"Week 1: Foundry and prompts\"  2 \"Week 2: RAG and agents\"  3 \"Week 3: Language and vision\"  4 \"Week 4: Evaluate, secure, practice exam\""
  },
  {
    "id": "07-ai500-page",
    "at": "2026-12-22T09:00:00+05:30",
    "page": true,
    "format": "Exam on one page",
    "style": "clean",
    "news": "the Microsoft AI-500 exam or multi-agent solutions on Azure",
    "text": "AI-500, the hardest exam I have passed, on one page.\n\nIt is the expert exam for multi-agent solutions, and I passed it in October 2026.\n\nWhat surprised me: most of it is not about agents talking to each other. It is about running them safely once they do.\n\nWhen I built my course for it, the 17 modules fell into five groups:\nDesign: stateful loops, orchestration, splitting a task.\nConnect: agent-to-agent messages, MCP tools, search and memory.\nShip: prompts for production, and CI/CD with GitHub Actions.\nGovern: zero-trust security, responsible AI, the agent's lifecycle.\nOperate: tracing, evaluation, budgets, people in the loop, and an incident at 3:47 AM.\n\nIf you are preparing, spend half your time on the last three groups. That is where I see people lose marks.\n\nSave this as your study map.\n\n#AI500 #MicrosoftCertified #MultiAgent",
    "firstComment": "My AI-500 course follows this map, module by module, with labs in Python on Microsoft Foundry: https://gennoor.com/studio/ai-500",
    "picture": "Title banner at top, navy with white text: \"AI-500 ON ONE PAGE\"\nSubtitle: \"Designing and implementing multi-agent AI solutions\"\nFive horizontal colour bands down the page, each with a large label on the left and module chips on the right:\nBand 1 blue \"DESIGN\": chips \"Stateful agentic loops\", \"Multi-agent orchestration\", \"Task decomposition\"\nBand 2 teal \"CONNECT\": chips \"Agent-to-agent (A2A)\", \"Tools with MCP\", \"RAG with AI Search\", \"Memory with Cosmos DB\"\nBand 3 amber \"SHIP\": chips \"Prompting for production\", \"CI/CD with GitHub Actions\"\nBand 4 violet \"GOVERN\": chips \"Zero-trust security\", \"Responsible AI\", \"Agent lifecycle\"\nBand 5 navy \"OPERATE\": chips \"Observability\", \"Evaluation\", \"Budgets\", \"People in the loop\", \"Incident response\"\nA highlighted tip box at the bottom: \"Spend half your study time on Ship, Govern and Operate.\""
  },
  {
    "id": "08-mcp",
    "at": "2026-12-23T09:00:00+05:30",
    "page": false,
    "format": "Series notes, part 2 of 5",
    "style": "notebook",
    "news": "Model Context Protocol (MCP) support in Microsoft Foundry, GitHub Copilot, Copilot Studio or Claude",
    "text": "An agent without tools can only talk. Part 2 of 5: tools with MCP.\n\nMCP, the Model Context Protocol, is how an agent finds and calls tools without custom glue code for each one.\n\nThe idea fits on a napkin:\nA server offers tools, each with a name, a description and its inputs.\nThe agent reads those descriptions and decides when to call one.\nThe server does the work and returns the result.\n\nThree things I check on every MCP server before an agent may use it:\nIs each tool description clear enough that a model picks the right one?\nDoes any tool change data? Then it needs approval.\nWho runs the server, and what can it reach?\n\nThe page in the picture is my cheat sheet for all of it.\n\nNext Wednesday, part 3: where an agent keeps what it knows.\n\n#MCP #AIAgents #MicrosoftFoundry",
    "firstComment": "Module 6 of my AI-500 course is all MCP: building servers, connecting them to Foundry agents, and locking them down: https://gennoor.com/studio/ai-500",
    "picture": "Header, large hand lettering: \"TOOLS WITH MCP: CHEAT SHEET\"\nUnder it a highlighted banner: \"AGENTS IN PRODUCTION - PART 2 OF 5\"\nTop section, a hand-drawn flow across the page with arrows: a box \"AGENT\" -> a box \"MCP CLIENT\" -> a box \"MCP SERVER\" -> three small boxes \"Tool\", \"Tool\", \"Tool\". Under the arrows small notes: \"1. reads tool list\", \"2. picks a tool\", \"3. gets the result\".\nMiddle section, three boxed panels side by side with highlighter headers:\n\"A TOOL HAS\" - lines \"a name\", \"a description\", \"its inputs\"\n\"THE AGENT\" - lines \"reads descriptions\", \"decides when to call\", \"uses the result\"\n\"THE SERVER\" - lines \"does the work\", \"returns the result\", \"never sees other tools\"\nBottom section, a green highlighted box titled \"BEFORE AN AGENT USES A SERVER\" with three tick boxes:\n\"Is every description clear?\" / \"Does any tool change data? Add approval\" / \"Who runs it, and what can it reach?\"\nA yellow sticky note in a corner: \"Write the description for the model, not for you.\""
  },
  {
    "id": "09-cs-vs-foundry",
    "at": "2026-12-24T09:00:00+05:30",
    "page": false,
    "format": "Comparison table",
    "style": "clean",
    "news": "Microsoft Copilot Studio or Microsoft Foundry agent releases",
    "text": "I passed AB-620 and AI-103 eight days apart. Same goal, two very different tools.\n\nAB-620 is about building agents in Copilot Studio. AI-103 is about building them in code on Microsoft Foundry. Teams ask me which one to pick almost every month.\n\nMy short answer:\nCopilot Studio when the people building it are not developers, and the agent lives in Teams or Microsoft 365.\nMicrosoft Foundry when you need code, your own choice of model, deep evaluation, or the agent runs inside your own app.\n\nThey are not rivals. Many good solutions start in Copilot Studio and call a Foundry agent for the hard part.\n\nThe table shows where each one fits. Save it for the next \"which tool\" debate.\n\n#CopilotStudio #MicrosoftFoundry #AIAgents",
    "firstComment": "Both sides have a course in the Learning Studio. Copilot Studio, aligned to AB-620: https://gennoor.com/studio/ab-620 and Microsoft Foundry in code, aligned to AI-103: https://gennoor.com/studio/ai-103",
    "picture": "Title at top, large: \"COPILOT STUDIO vs MICROSOFT FOUNDRY\"\nSubtitle: \"Which one should build your agent?\"\nTwo large cards side by side at the top:\nLeft card (blue) \"Copilot Studio\" with an icon of a canvas and blocks, lines: \"Low-code, built in the browser\" / \"For makers and business teams\" / \"Lives in Teams and Microsoft 365\"\nRight card (violet) \"Microsoft Foundry\" with an icon of code brackets, lines: \"Pro-code: Python, C#, SDKs\" / \"For developers and AI engineers\" / \"Runs inside your own apps\"\nBelow, a comparison table with header \"Question | Copilot Studio | Microsoft Foundry\" and rows:\n\"Who builds it? | Makers, analysts | Developers\"\n\"How? | Visual designer | Code and SDKs\"\n\"Choice of model | Managed for you | Pick from the model catalog\"\n\"Testing | Test chat, analytics | Evaluations and tracing\"\n\"Best first use | HR, IT and policy helpers | Agents inside a product\"\n\"Exam | AB-620 | AI-103\"\nA highlighted rule box at the bottom: \"Not rivals: start in Copilot Studio, call a Foundry agent for the hard part.\""
  },
  {
    "id": "10-az400",
    "at": "2026-12-26T10:30:00+05:30",
    "page": false,
    "format": "Personal story with a pipeline",
    "style": "clean",
    "news": "",
    "text": "My AZ-400 certification is dated 25 December 2022.\n\nDevOps, four years before I wrote my first multi-agent course. It turned out to be the most useful exam for AI I ever passed.\n\nHere is why. An agent is software. When you change its prompt, its tools or its model, you have shipped a new version. If nothing tests it before it goes out, your users are the test.\n\nSo I ship agents the way AZ-400 taught me to ship code:\nEvery change goes through a pull request.\nA pipeline runs a test set of real questions, plus safety checks.\nIt goes to staging first, then a person approves production.\nIf the numbers drop, it rolls back.\n\nThe picture is that pipeline on one page.\n\n#AzureDevOps #GitHubActions #AIAgents",
    "firstComment": "CI/CD for agents with GitHub Actions is module 9 of my AI-500 course: https://gennoor.com/studio/ai-500",
    "picture": "Title at top, large: \"SHIP AN AGENT LIKE CODE\"\nSubtitle: \"A release pipeline for prompts, tools and models\"\nA horizontal pipeline of six rounded stages joined by arrows, wrapping onto two rows (3 stages per row), each stage with an icon, a name and one line:\n1 \"Pull request\" - \"Every prompt or tool change is reviewed\"\n2 \"Build\" - \"Package the agent and its tools\"\n3 \"Evaluate\" - \"Run the test set of real questions\"\n4 \"Safety checks\" - \"Content safety and red-team prompts\"\n5 \"Staging, then approval\" - \"A person signs off before production\"\n6 \"Production\" - \"Traced and watched\"\nA curved dashed red arrow from stage 6 back to stage 5 labelled \"Scores drop? Roll back\".\nAt the bottom a small strip with three tiles: \"Version every prompt\", \"Pin the model version\", \"Keep the last good release\".\nA small note in the corner: \"What AZ-400 taught me, applied to agents\""
  },
  {
    "id": "11-rag-mistakes",
    "at": "2026-12-27T10:30:00+05:30",
    "page": false,
    "format": "Mistakes one-pager",
    "style": "notebook",
    "news": "Azure AI Search or retrieval-augmented generation (RAG) releases on Azure",
    "text": "Nine RAG mistakes to fix before anyone sees your demo.\n\nRAG, letting a model answer from your own documents, looks easy in a notebook. It gets hard the day real users ask real questions.\n\nThese are the nine I check first:\n1. Chunks so big the answer is buried.\n2. Chunks so small the answer loses its context.\n3. Keyword search only, or vector search only. Use both.\n4. No reranking of the top results.\n5. Old and new versions of a document in the same index.\n6. No filter for who may read what.\n7. Answers that do not show their source.\n8. No test set, so nobody knows if a change helped.\n9. A model told to answer even when nothing was found.\n\nFix number 9 first. \"I could not find that\" is a good answer.\n\nSave this and run it against your own project.\n\n#RAG #AzureAISearch #GenerativeAI",
    "firstComment": "Module 7 of my AI-500 course is advanced RAG with Azure AI Search: hybrid search, reranking and filters done properly: https://gennoor.com/studio/ai-500",
    "picture": "Header, large hand lettering: \"9 RAG MISTAKES TO FIX BEFORE YOUR DEMO\"\nA small tagline: \"Retrieval-augmented generation: answers from your own documents\"\nNine numbered boxes in a 3 by 3 grid, each with a red X doodle, a highlighter header and one short line with the fix in green:\n1. \"CHUNKS TOO BIG\" - \"Fix: smaller, overlapping chunks\"\n2. \"CHUNKS TOO SMALL\" - \"Fix: keep headings with the text\"\n3. \"ONE KIND OF SEARCH\" - \"Fix: hybrid, keyword plus vector\"\n4. \"NO RERANKING\" - \"Fix: rerank the top results\"\n5. \"OLD VERSIONS INDEXED\" - \"Fix: one current copy per document\"\n6. \"NO ACCESS FILTER\" - \"Fix: filter by who may read it\"\n7. \"NO SOURCES SHOWN\" - \"Fix: cite the document and page\"\n8. \"NO TEST SET\" - \"Fix: real questions, expected answers\"\n9. \"ALWAYS ANSWERS\" - \"Fix: allow 'I could not find that'\"\nA yellow sticky note pointing at box 9: \"Fix this one first!\""
  },
  {
    "id": "12-claude-levels",
    "at": "2026-12-28T09:00:00+05:30",
    "page": false,
    "format": "Levels staircase",
    "style": "clean",
    "news": "Anthropic Claude releases for business users and developers",
    "text": "Most people use Claude at level 1. The real value starts at level 3.\n\nI hold three Claude certifications from Anthropic, and the same thing shows up in every team I train: Claude gets used like a search box.\n\nHere are the five levels, as I teach them:\nLevel 1: you chat and ask questions.\nLevel 2: you give it your documents, your context and a clear format.\nLevel 3: you hand it a whole task, like a report or a set of files, and review the result.\nLevel 4: Claude Code works inside your codebase or your folders, with your rules.\nLevel 5: you build your own agents with the Agent SDK, MCP tools and subagents.\n\nMoving one level up does more than any new model release.\n\nWhich level is your team on?\n\n#Claude #ClaudeCode #AIAgents",
    "firstComment": "Gennoor is Certified in the Claude Partner Network. We train teams on Claude, from everyday work to Claude Code: https://gennoor.com/claude",
    "picture": "Title at top, large: \"5 LEVELS OF WORKING WITH CLAUDE\"\nSubtitle: \"From chat to your own agents\"\nA staircase of five wide rounded steps rising from bottom-left to top-right, warm coral accent (#d97757) for the step edges, each step with the level number in a circle, a name in bold and one line:\nL1 \"Ask\" - \"Chat and ask questions\"\nL2 \"Brief\" - \"Give it your documents, context and format\"\nL3 \"Delegate\" - \"Hand over a whole task, review the result\"\nL4 \"Build in place\" - \"Claude Code in your codebase and folders\"\nL5 \"Create agents\" - \"Agent SDK, MCP tools and subagents\"\nA bracket on the left grouping L1-L2 \"Where most teams are\" and a bracket grouping L3-L5 \"Where the value is\".\nA highlighted box at the bottom: \"One level up beats any new model release.\""
  },
  {
    "id": "13-ccarf",
    "at": "2026-12-29T09:00:00+05:30",
    "page": true,
    "format": "Exam on one page",
    "style": "clean",
    "news": "Anthropic Claude certifications or the Claude Partner Network",
    "text": "The Claude Certified Architect exam fits on one page. Here it is.\n\nClaude Certified Architect, Foundations, is Anthropic's exam for people who design solutions on Claude. I hold three Claude certifications, and this is how I read it. Four areas, and the weights tell you where to spend your time:\nAgent SDK fundamentals and configuration: 30%.\nTools, MCP and subagents: 30%.\nHooks, sessions and security: 25%.\nEnterprise patterns and scenarios: 15%.\n\nSixty percent of it is the first two areas. If you can configure an agent, give it the right tools and split work across subagents, you are most of the way there.\n\nMy tip: read every scenario question twice. The right answer is usually the one that keeps a person in control.\n\nSave this as your checklist.\n\n#Claude #ClaudeCertified #AIAgents",
    "firstComment": "My CCAR-F exam prep course walks through each area with a real use case, the question and the answer: https://gennoor.com/studio/ccar-f",
    "picture": "Title banner at top, dark charcoal with white text and a coral accent line: \"CLAUDE CERTIFIED ARCHITECT - FOUNDATIONS\"\nSubtitle: \"The exam on one page\"\nA large donut chart on the left with four segments in the four card colours: two large equal segments, one a little smaller, one small. No text on the donut.\nOn the right, four stacked cards matching the segment colours, each with its title line and 3 short chips:\n\"Agent SDK fundamentals and configuration: 30%\" - chips \"Agent loop\", \"Configuration\", \"Models\"\n\"Tools, MCP and subagents: 30%\" - chips \"Tool design\", \"MCP servers\", \"Subagents\"\n\"Hooks, sessions and security: 25%\" - chips \"Hooks\", \"Sessions\", \"Permissions\"\n\"Enterprise patterns and scenarios: 15%\" - chips \"Scenarios\", \"Governance\", \"Scale\"\nA highlighted box at the bottom: \"Tip: the right answer usually keeps a person in control.\""
  },
  {
    "id": "14-memory",
    "at": "2026-12-30T09:00:00+05:30",
    "page": false,
    "format": "Series notes, part 3 of 5",
    "style": "notebook",
    "news": "memory for AI agents in Microsoft Foundry, Microsoft Agent Framework or Azure Cosmos DB",
    "text": "Agents forget everything between runs. Part 3 of 5.\n\nThere are two kinds of knowing, and I see teams mix them up all the time.\n\nKnowledge is what the agent looks up: policies, manuals, product data. That lives in a search index, like Azure AI Search, and it changes when your documents change.\n\nMemory is what the agent learns while working: this customer prefers email, this task is half done. That lives in a database, like Azure Cosmos DB, keyed to a user or a conversation.\n\nMy rules for both:\nNever put personal data in the search index.\nGive memory an expiry date.\nLet the user see and delete what the agent remembers.\n\nThe cheat sheet shows which goes where.\n\nNext Wednesday, part 4: keeping agents secure.\n\n#AIAgents #AzureAISearch #CosmosDB",
    "firstComment": "Module 7 (RAG with AI Search) and module 8 (agent memory with Cosmos DB) of my AI-500 course build both, side by side: https://gennoor.com/studio/ai-500",
    "picture": "Header, large hand lettering: \"WHERE AN AGENT KEEPS WHAT IT KNOWS\"\nUnder it a highlighted banner: \"AGENTS IN PRODUCTION - PART 3 OF 5\"\nThe page split into two big boxed columns with highlighter headers:\nLeft column (blue highlighter) \"KNOWLEDGE = LOOK IT UP\" with a doodle of a bookshelf and a magnifier. Lines: \"Policies, manuals, product data\" / \"Lives in a search index\" / \"Azure AI Search\" / \"Changes when documents change\"\nRight column (green highlighter) \"MEMORY = LEARNED WHILE WORKING\" with a doodle of a notebook and a person. Lines: \"Preferences, tasks in progress\" / \"Lives in a database\" / \"Azure Cosmos DB\" / \"Keyed to a user or a conversation\"\nIn the middle between the columns, a small hand-drawn agent robot with two arrows, one to each side.\nBottom section, a pink highlighted box titled \"MY 3 RULES\" with three numbered lines:\n\"1. No personal data in the search index\" / \"2. Give memory an expiry date\" / \"3. Let users see and delete what is remembered\""
  },
  {
    "id": "15-year",
    "at": "2026-12-31T09:00:00+05:30",
    "page": false,
    "format": "Year-end story",
    "style": "clean",
    "news": "",
    "text": "15 certifications in 2026. The one lesson behind all of them.\n\nAt the start of the year I had nine active Microsoft and GitHub certifications. Today I have 24, and three Claude certifications from Anthropic.\n\nThe lesson is not about exams. It is that the field moved from chat to agents this year, and I could not teach agents honestly without building them myself.\n\nSo every exam came with something built: a course, a lab, an agent I could show a class. AI-103 and AI-500 became full courses in the Gennoor Learning Studio.\n\nFor 2027 I am keeping the same rule, and adding one: fewer new exams, more depth in agents that run in production.\n\nWhat is the one skill you want to own in 2027?\n\nHappy new year to everyone who learned something hard this year.\n\n#MicrosoftCertified #AIAgents #Learning",
    "firstComment": "Everything I built this year is in the Gennoor Learning Studio. You can ask for complimentary access to up to two courses here: https://gennoor.com/complimentary-access",
    "picture": "Title at top, large: \"MY 2026 IN CERTIFICATIONS\"\nSubtitle: \"From chat to agents\"\nA grid of 15 small rounded badges in 5 columns and 3 rows, each badge with a code in bold and a short name under it, in date order:\n\"AB-730\" \"AI Business Professional\", \"AB-731\" \"AI Transformation Leader\", \"AB-100\" \"Agentic AI Architect\", \"AI-300\" \"MLOps Engineer\", \"DP-700\" \"Fabric Data Engineer\",\n\"AB-620\" \"AI Agent Builder\", \"AI-200\" \"AI Cloud Developer\", \"AI-103\" \"AI Apps and Agents\", \"DP-600\" \"Fabric Analytics\", \"PL-300\" \"Power BI Analyst\",\n\"AB-410\" \"Intelligent Apps Builder\", \"AB-250\" \"Contact Center AI\", \"DP-800\" \"SQL AI Developer\", \"GH-600\" \"Agentic AI Developer\", \"AI-500\" \"Multi-Agent AI Solutions\"\nBadges are tinted by month from light to deep blue; the AI-500 badge is the largest and navy with white text.\nBelow the grid, a row of three stat tiles: \"9 to 24\" with \"active Microsoft and GitHub certifications\", \"3\" with \"Claude certifications\", \"2\" with \"full courses built: AI-103 and AI-500\".\nA highlighted box at the bottom: \"Rule for 2027: fewer new exams, more depth in agents in production.\""
  },
  {
    "id": "16-agent-steps-gif",
    "at": "2027-01-02T10:30:00+05:30",
    "page": false,
    "format": "GIF that answers step by step",
    "style": "gif-loop",
    "news": "tracing or observability for AI agents in Microsoft Foundry",
    "text": "What happens in the 10 seconds after you ask an agent a question.\n\nWatch the picture once. It is the whole loop.\n\n1. It reads your question and the instructions it was given.\n2. It makes a plan.\n3. It calls a tool, like a search over your documents.\n4. It reads what came back, and decides if it has enough.\n5. If not, it calls another tool.\n6. It writes the answer and shows its sources.\n7. A check runs before you see it.\n\nMost bad answers come from step 4: the agent did not have enough, and answered anyway.\n\nWhen I test an agent, I do not only read the final answer. I open the trace and read step 4.\n\n#AIAgents #MicrosoftFoundry #GenerativeAI",
    "firstComment": "Tracing every step like this is how my AI-103 course teaches agents from the first lab: https://gennoor.com/studio/ai-103",
    "picture": "CODE GIF: seven steps appear one by one in a loop diagram (question, plan, tool call, read result, enough?, answer with sources, safety check)."
  },
  {
    "id": "17-paths",
    "at": "2027-01-03T10:30:00+05:30",
    "page": false,
    "format": "Mind map of paths",
    "style": "clean",
    "news": "new or changed Microsoft, GitHub or Anthropic AI certifications for 2027",
    "text": "Your 2027 certification path depends on what you build.\n\nI hold certifications on most of these paths, so this is the map I draw when people ask where to start.\n\nYou build apps and agents in code: AI-900, then AI-103, then AI-500.\nYou build agents without code: AB-620.\nYou work with data: PL-300, then DP-700 and DP-600.\nYou lead AI in a business: AB-730, then AB-731.\nYou write code every day: GH-300, then GH-600.\nYou work with Claude: start with the Claude Certified Associate exam.\n\nPick one path. Finish it. Then pick the next.\n\nSave the map, and tag someone who is choosing right now.\n\n#MicrosoftCertified #AzureAI #CareerGrowth",
    "firstComment": "Complimentary access to up to two Gennoor Learning Studio courses, including AI-103 and AI-500, can be requested here: https://gennoor.com/complimentary-access",
    "picture": "Title at top, large: \"YOUR 2027 CERTIFICATION PATH\"\nSubtitle: \"Start from what you build\"\nA mind map: in the centre a large rounded navy tile with the text \"What do you build?\". Six branches with thin connector lines, each ending in a coloured group box with a role name and exam chips joined by small arrows:\nBranch 1 blue \"Apps and agents in code\": \"AI-900\" -> \"AI-103\" -> \"AI-500\"\nBranch 2 teal \"Agents without code\": \"AB-620\"\nBranch 3 green \"Data\": \"PL-300\" -> \"DP-700\" -> \"DP-600\"\nBranch 4 amber \"Leading AI in a business\": \"AB-730\" -> \"AB-731\"\nBranch 5 violet \"Code every day\": \"GH-300\" -> \"GH-600\"\nBranch 6 coral \"Claude\": \"Claude Certified Associate\"\nA highlighted box at the bottom: \"Pick one path. Finish it. Then pick the next.\""
  },
  {
    "id": "18-data-levels",
    "at": "2027-01-04T09:00:00+05:30",
    "page": false,
    "format": "Levels staircase",
    "style": "clean",
    "news": "Microsoft Fabric data agents or Fabric AI releases",
    "text": "From Excel to Fabric data agents, in six levels.\n\nI passed PL-300, DP-700, DP-600 and DP-800 in 2026, and the data path is the one I see changing fastest because of AI.\n\nLevel 1: Excel and clean tables.\nLevel 2: Power BI reports people actually open.\nLevel 3: Fabric lakehouses and pipelines that load the data for you.\nLevel 4: semantic models that give every report the same numbers.\nLevel 5: SQL that works with AI, from vector search to calling a model.\nLevel 6: data agents that answer questions in plain language, on data you trust.\n\nEach level depends on the one below. A data agent on messy tables gives confident wrong answers.\n\nWhere are you on the staircase?\n\n#MicrosoftFabric #PowerBI #DataEngineering",
    "firstComment": "Levels 3 to 6 in one project: my course Build Real-Time AI on Microsoft Fabric trains a model, serves it live and tracks it on a real-time dashboard: https://gennoor.com/studio/build-real-time-ai-on-microsoft-fabric",
    "picture": "Title at top, large: \"6 LEVELS OF THE AI-READY DATA PERSON\"\nSubtitle: \"From Excel to Fabric data agents\"\nA staircase of six wide rounded steps rising from bottom-left to top-right in green and teal, each step with the level number, a name in bold, one line and a small chip naming the exam or tool:\nL1 \"Clean tables\" - \"Excel done right\" - chip \"Excel\"\nL2 \"Reports people open\" - \"Dashboards with a purpose\" - chip \"PL-300\"\nL3 \"Pipelines\" - \"Lakehouses that load themselves\" - chip \"DP-700\"\nL4 \"One version of the truth\" - \"Shared semantic models\" - chip \"DP-600\"\nL5 \"SQL meets AI\" - \"Vector search, calling models\" - chip \"DP-800\"\nL6 \"Data agents\" - \"Plain-language answers on trusted data\" - chip \"Fabric\"\nA red warning note at the bottom: \"A data agent on messy tables gives confident wrong answers.\""
  },
  {
    "id": "20-security",
    "at": "2027-01-06T09:00:00+05:30",
    "page": false,
    "format": "Series notes, part 4 of 5",
    "style": "notebook",
    "news": "security and identity for AI agents: Microsoft Entra Agent ID, Microsoft Defender for AI agents, prompt injection",
    "text": "Microsoft now gives AI agents their own identity in Entra. Part 4 of 5.\n\nAgent ID, in preview, can now find agents running on laptops and in other clouds and give each one an identity that admins can audit. Defender is also previewing runtime protection against prompt injection.\n\nSecurity for agents is the part most demos skip, and the part AI-500 tests hard.\n\nThe four ideas on my page:\nIdentity: the agent signs in as itself, with a managed identity. No keys in code.\nLeast access: each tool can reach only what its job needs.\nA person in the loop: anything that sends, pays or deletes waits for approval.\nGuard the input: text from a web page or an email is data, never an instruction to the agent.\n\nThat last one is how most agents get tricked: someone hides an instruction in a document, and the agent follows it.\n\nNext Wednesday, the last part: how you know your agents are working.\n\n#AISecurity #AIAgents #ZeroTrust",
    "firstComment": "Zero-trust security, responsible AI and lifecycle governance are modules 10 to 12 of my AI-500 course: https://gennoor.com/studio/ai-500",
    "picture": "Header, large hand lettering: \"SECURING AI AGENTS: CHEAT SHEET\"\nUnder it a highlighted banner: \"AGENTS IN PRODUCTION - PART 4 OF 5\"\nFour numbered boxes in a 2 by 2 grid, each with a highlighter header, a doodle and 2 short lines:\n1. \"IDENTITY\" - doodle: an ID badge on a robot - \"Managed identity, signs in as itself\" / \"No keys in code\"\n2. \"LEAST ACCESS\" - doodle: a padlock with one small key - \"Each tool reaches only what it needs\" / \"Nothing more\"\n3. \"PERSON IN THE LOOP\" - doodle: a hand on a big approve button - \"Send, pay or delete waits for approval\" / \"Log who approved\"\n4. \"GUARD THE INPUT\" - doodle: an email with a hidden warning sign - \"Text from pages and emails is data\" / \"Never an instruction\"\nA red highlighted box at the bottom titled \"PROMPT INJECTION\" with the line: \"Hidden instructions in a document are how most agents get tricked.\"\nA yellow sticky note: \"No keys in code. Ever.\""
  },
  {
    "id": "21-one-vs-many",
    "at": "2027-01-07T09:00:00+05:30",
    "page": false,
    "format": "Comparison table",
    "style": "clean",
    "news": "multi-agent orchestration in Microsoft Agent Framework or Microsoft Foundry",
    "text": "One agent or five? Most teams split too early.\n\nA multi-agent system sounds more advanced, so it gets drawn on the whiteboard first. Then it costs more, runs slower and is harder to debug.\n\nWhen I teach AI-500, this is the test I give for splitting:\nKeep one agent when the task has one goal and fewer than about ten tools.\nSplit when parts need different permissions, like one that reads and one that pays.\nSplit when parts need different models or different instructions that fight each other.\nSplit when two parts can run at the same time and speed matters.\n\nIf none of those is true, add a tool, not an agent.\n\nThe table puts both side by side. Save it for your next design review.\n\n#MultiAgent #AIAgents #AI500",
    "firstComment": "In my project course, four agents run a small firm's back office: inbox, invoices, collections and a weekly report, on Microsoft Foundry with MCP and Claude. Each one exists for a reason from this list: https://gennoor.com/studio/agent-ops",
    "picture": "Title at top, large: \"ONE AGENT vs MANY AGENTS\"\nSubtitle: \"Split only when you have a reason\"\nTwo large cards side by side at the top:\nLeft card (blue) \"One agent\" with an icon of a single robot: \"One goal\" / \"Fewer than about 10 tools\" / \"Easiest to test and trace\"\nRight card (violet) \"Many agents\" with an icon of three robots: \"Different permissions\" / \"Different models or instructions\" / \"Parts that run at the same time\"\nBelow, a comparison table with header \"Question | One agent | Many agents\" and rows:\n\"Cost per task | Lower | Higher\"\n\"Speed | Fast for simple tasks | Fast only when parallel\"\n\"Debugging | One trace | Many traces to join\"\n\"Permissions | One set | One set per agent\"\n\"Best first use | Most business tasks | Read here, approve there\"\nA highlighted rule box at the bottom: \"No reason to split? Add a tool, not an agent.\""
  },
  {
    "id": "22-learn-hours",
    "at": "2027-01-08T09:00:00+05:30",
    "page": false,
    "format": "Personal story with numbers",
    "style": "clean",
    "news": "",
    "text": "388 hours on Microsoft Learn. Here is what actually stuck.\n\nMy transcript says 521 modules and 131 learning paths. I did not remember most of them a month later.\n\nWhat stuck had three things in common:\nI built something with it the same week.\nI taught it to a class soon after.\nI got it wrong first, in a lab, not in an exam.\n\nSo that is how I build my courses now. Every module ends in a lab, and every lab leaves you with something that runs.\n\nIf you are studying this month, try this: after each module, build the smallest thing that uses it, and explain it to one person. Ten minutes each.\n\nYou will remember it in a year.\n\n#MicrosoftLearn #MicrosoftCertified #Learning",
    "firstComment": "My Microsoft Learn transcript, with every module and certification: https://learn.microsoft.com/en-us/users/lostspace003/transcript/vjw63s4jxnmmwre?tab=credentials-tab",
    "picture": "Title at top, large: \"388 HOURS ON MICROSOFT LEARN\"\nSubtitle: \"What actually stuck\"\nA row of four big stat tiles across the top: \"388\" \"hours of learning\", \"521\" \"modules\", \"131\" \"learning paths\", \"27\" \"Microsoft exams passed\".\nBelow, a section titled \"WHAT STUCK HAD 3 THINGS IN COMMON\" with three large numbered cards side by side, each with an icon:\n1 (icon: wrench) \"Built it the same week\"\n2 (icon: whiteboard) \"Taught it soon after\"\n3 (icon: lab flask) \"Got it wrong first, in a lab\"\nAt the bottom a highlighted box titled \"TRY THIS\" with the line: \"After each module: build the smallest thing that uses it, then explain it to one person.\""
  },
  {
    "id": "23-azure-map",
    "at": "2027-01-09T10:30:00+05:30",
    "page": false,
    "format": "Map of services",
    "style": "clean",
    "news": "Azure AI services and Microsoft Foundry tools releases",
    "text": "Which Azure AI service for which job? One map, nine answers.\n\nThe hardest AI-103 questions are not about how a service works. They are about which one to choose.\n\nHere is the map I use:\nGenerate or summarise text: a model from the Foundry catalog.\nAn assistant that takes actions: Foundry Agent Service.\nAnswer from your documents: Azure AI Search.\nRead text for sentiment, entities or key phrases: Azure Language.\nTurn speech into text, or text into speech: Azure Speech.\nTranslate: Azure Translator.\nUnderstand images: vision models in Foundry.\nTurn forms, audio and video into structured data: Content Understanding.\nBlock harmful content: Azure AI Content Safety.\n\nSave it. You will need it in the exam and in every architecture meeting after.\n\n#AzureAI #AI103 #MicrosoftFoundry",
    "firstComment": "Modules 3 and 4 of my AI-103 course build with Language, Speech, Translator, vision and Content Understanding: https://gennoor.com/studio/ai-103",
    "picture": "Title at top, large: \"WHICH AZURE AI SERVICE FOR WHICH JOB?\"\nSubtitle: \"Nine jobs, nine answers\"\nA 3 by 3 grid of rounded cards. Each card has a small flat icon, the JOB in bold at the top and the SERVICE in a coloured pill at the bottom:\n\"Generate or summarise text\" - pill \"Foundry model catalog\"\n\"Take actions with tools\" - pill \"Foundry Agent Service\"\n\"Answer from your documents\" - pill \"Azure AI Search\"\n\"Sentiment, entities, key phrases\" - pill \"Azure Language\"\n\"Speech to text, text to speech\" - pill \"Azure Speech\"\n\"Translate\" - pill \"Azure Translator\"\n\"Understand images\" - pill \"Vision models in Foundry\"\n\"Forms, audio and video to data\" - pill \"Content Understanding\"\n\"Block harmful content\" - pill \"Azure AI Content Safety\"\nA small note at the bottom: \"In the exam, the question is usually which one, not how.\""
  },
  {
    "id": "24-prompt",
    "at": "2027-01-10T10:30:00+05:30",
    "page": false,
    "format": "Checklist one-pager",
    "style": "notebook",
    "news": "system prompts and instructions for AI agents in Microsoft Foundry or Copilot Studio",
    "text": "Eight lines I put in every system prompt for an agent.\n\nMost agent problems I debug are not model problems. They are missing lines in the instructions.\n\n1. Who you are and who you work for.\n2. The one goal of this agent.\n3. What you must never do.\n4. Which tool to use for which question.\n5. What to do when a tool fails.\n6. What to say when you do not know.\n7. When to stop and ask a person.\n8. The exact format of the answer.\n\nLines 5 and 6 are the ones missing most often. Without them, an agent guesses.\n\nCopy the list, and check your own prompt against it today.\n\n#PromptEngineering #AIAgents #GenerativeAI",
    "firstComment": "Module 5 of my AI-500 course is prompting for production agents, with these patterns and how to test them: https://gennoor.com/studio/ai-500",
    "picture": "Header, large hand lettering: \"8 LINES FOR EVERY AGENT SYSTEM PROMPT\"\nA small tagline: \"Missing lines cause most agent problems\"\nEight numbered lines down the page, each in a hand-drawn box with a tick box on the left and a small doodle on the right:\n1. \"WHO YOU ARE, WHO YOU WORK FOR\" - doodle: a name tag\n2. \"THE ONE GOAL\" - doodle: a target\n3. \"WHAT YOU MUST NEVER DO\" - doodle: a stop sign\n4. \"WHICH TOOL FOR WHICH QUESTION\" - doodle: a toolbox\n5. \"WHAT TO DO WHEN A TOOL FAILS\" - doodle: a broken wrench (highlighted pink)\n6. \"WHAT TO SAY WHEN YOU DO NOT KNOW\" - doodle: a question mark (highlighted pink)\n7. \"WHEN TO STOP AND ASK A PERSON\" - doodle: a raised hand\n8. \"THE EXACT FORMAT OF THE ANSWER\" - doodle: a small table\nA pink sticky note pointing at lines 5 and 6: \"Missing most often!\""
  },
  {
    "id": "25-copilot-levels",
    "at": "2027-01-11T09:00:00+05:30",
    "page": false,
    "format": "Levels staircase",
    "style": "clean",
    "news": "GitHub Copilot releases (agent mode, coding agent, GitHub Copilot certifications)",
    "text": "Five levels of GitHub Copilot. Most developers stop at level 2.\n\nI passed GH-300, the GitHub Copilot exam, and later GH-600, the agentic AI developer exam. The gap between them is the gap between these levels.\n\nLevel 1: completions while you type.\nLevel 2: chat to explain and fix code.\nLevel 3: edits across several files at once.\nLevel 4: agent mode, where Copilot runs commands and checks its own work.\nLevel 5: the coding agent, where you assign an issue and review a pull request.\n\nAt level 5 your job changes. You write clear issues, good tests and careful reviews.\n\nPick one task this week and try it one level higher than usual.\n\n#GitHubCopilot #DeveloperProductivity #AIAgents",
    "firstComment": "My Microsoft Learn transcript shows both GitHub exams, GH-300 and GH-600: https://learn.microsoft.com/en-us/users/lostspace003/transcript/vjw63s4jxnmmwre?tab=credentials-tab",
    "picture": "Title at top, large: \"5 LEVELS OF GITHUB COPILOT\"\nSubtitle: \"From completions to a coding agent\"\nA staircase of five wide rounded steps rising from bottom-left to top-right in dark grey with a purple accent, each step with the level number, a name in bold and one line:\nL1 \"Complete\" - \"Suggestions while you type\"\nL2 \"Chat\" - \"Explain and fix code\"\nL3 \"Edit\" - \"Changes across several files\"\nL4 \"Agent mode\" - \"Runs commands, checks its work\"\nL5 \"Coding agent\" - \"Assign an issue, review the pull request\"\nA bracket grouping L1-L2 labelled \"GH-300 ground\" and a bracket grouping L4-L5 labelled \"GH-600 ground\".\nA highlighted box at the bottom: \"At level 5 you write issues, tests and reviews.\""
  },
  {
    "id": "26-claude-certs",
    "at": "2027-01-12T09:00:00+05:30",
    "page": true,
    "format": "Four exams on one page",
    "style": "clean",
    "news": "Anthropic Claude certifications",
    "text": "Which Claude certification should you take first? Here is my one-page answer.\n\nI hold three Claude certifications from Anthropic, and since Gennoor joined the partner network it is the question I get most.\n\nAssociate, Foundations: for anyone who uses Claude at work. Prompting, the workspace, and working with AI well.\nDeveloper, Foundations: for developers using the API. Tool calling, structured outputs, cost.\nArchitect, Foundations: for people who design agents. Agent SDK, MCP, subagents, security.\nArchitect, Professional: the advanced one, for architects who run Claude across a company.\n\nStart with the one that matches the work you do this month, not the one with the biggest title.\n\nGennoor is Certified in the Claude Partner Network.\n\n#Claude #ClaudeCertified #AIAgents",
    "firstComment": "Exam prep for each of them is in the Learning Studio, built around real use cases: https://gennoor.com/studio",
    "picture": "Title at top, large, dark charcoal with a coral accent: \"WHICH CLAUDE CERTIFICATION FIRST?\"\nSubtitle: \"Which one is for you?\"\nFour wide cards stacked from top to bottom, warm coral, sand, sage and charcoal tints, each with a number, a name in bold, a \"For:\" line and 3 short topic chips in one row:\n\"1\" \"Associate, Foundations\" - \"For: everyone who uses Claude at work\" - chips \"Prompting\", \"Workspace\", \"AI fluency\"\n\"2\" \"Developer, Foundations\" - \"For: developers using the API\" - chips \"Tool calling\", \"Structured outputs\", \"Cost\"\n\"3\" \"Architect, Foundations\" - \"For: people who design agents\" - chips \"Agent SDK\", \"MCP\", \"Subagents\"\n\"4\" \"Architect, Professional\" - \"For: architects across a company\" - chips \"Enterprise\", \"Governance\", \"Scale\"\nA highlighted box at the bottom: \"Start with the one that matches this month's work.\""
  },
  {
    "id": "27-observability",
    "at": "2027-01-13T09:00:00+05:30",
    "page": false,
    "format": "Series notes, part 5 of 5",
    "style": "notebook",
    "news": "monitoring, tracing and evaluation of AI agents in Microsoft Foundry and Azure Monitor",
    "text": "At 3:47 AM an agent loops on one tool. Part 5 of 5.\n\nThat is the opening of the last module in my AI-500 course, and the reason this part matters most.\n\nHow you know your agents are working:\nTrace every run, so you can follow each step and each tool call.\nEvaluate on a schedule, with the same test set every time.\nSet a budget per agent, and alert before it is spent.\nWatch for loops: the same tool, the same input, again and again.\nHave a runbook, so whoever is on call knows how to stop one agent without stopping all.\n\nThat ends the series: patterns, tools, memory, security, and now monitoring. Five pages, one system.\n\nWhich page was most useful to you? I will turn it into a full guide.\n\n#AIAgents #Observability #AI500",
    "firstComment": "Observability, evaluation, budgets and the 3:47 AM incident are modules 13 to 17 of my AI-500 course: https://gennoor.com/studio/ai-500",
    "picture": "Header, large hand lettering: \"IS YOUR AGENT ACTUALLY WORKING?\"\nUnder it a highlighted banner: \"AGENTS IN PRODUCTION - PART 5 OF 5\"\nA small doodle of a clock showing 3:47 next to a robot going round in a circle, with the note \"3:47 AM: same tool, again and again\"\nFive numbered boxes down the page, each with a highlighter header, a doodle and one line:\n1. \"TRACE EVERY RUN\" - doodle: a path with dots - \"Follow each step and tool call\"\n2. \"EVALUATE ON A SCHEDULE\" - doodle: a calendar with a tick - \"Same test set every time\"\n3. \"BUDGET PER AGENT\" - doodle: a coin jar - \"Alert before it is spent\"\n4. \"WATCH FOR LOOPS\" - doodle: a circular arrow - \"Same tool, same input, again\"\n5. \"HAVE A RUNBOOK\" - doodle: an open binder - \"Stop one agent, not all\"\nA green box at the bottom titled \"THE SERIES\" with five small boxes in a row: \"1 Patterns\" \"2 Tools\" \"3 Memory\" \"4 Security\" \"5 Monitoring\""
  },
  {
    "id": "28-103-vs-500",
    "at": "2027-01-14T09:00:00+05:30",
    "page": false,
    "format": "Comparison table",
    "style": "clean",
    "news": "the Microsoft AI-103 or AI-500 exams",
    "text": "AI-103 or AI-500 first? I passed both in 2026, seven weeks apart.\n\nThe short answer: AI-103 first, unless you already build agents for a living.\n\nAI-103 is the associate exam. One agent, built well: Foundry apps, tools, search, language, vision, and shipping to production.\nAI-500 is the expert exam. Many agents, run safely: orchestration, agent-to-agent messages, memory, governance, monitoring and cost.\n\nAI-500 assumes everything in AI-103. I could not have passed it as quickly without the foundation.\n\nIf you have built and shipped a Foundry agent already, you can go straight to AI-500. If not, start with AI-103 this month.\n\nBoth courses are in the Gennoor Learning Studio, and you can ask for complimentary access to up to two of them.\n\n#AI103 #AI500 #MicrosoftCertified",
    "firstComment": "Ask for complimentary access to up to two Learning Studio courses, AI-103 and AI-500 included. We approve each request by hand: https://gennoor.com/complimentary-access",
    "picture": "Title at top, large: \"AI-103 vs AI-500\"\nSubtitle: \"Which exam first?\"\nTwo large cards side by side at the top:\nLeft card (blue) \"AI-103\" with tag \"Associate\", lines: \"One agent, built well\" / \"Apps, tools, search, language, vision\" / \"Ship one agent to production\"\nRight card (navy) \"AI-500\" with tag \"Expert\", lines: \"Many agents, run safely\" / \"Orchestration, A2A, memory\" / \"Governance, monitoring, cost\"\nBelow, a comparison table with header \"Question | AI-103 | AI-500\" and rows:\n\"Level | Associate | Expert\"\n\"Main skill | Build an agent | Run a team of agents\"\n\"Assumes | Python basics | Everything in AI-103\"\n\"Best for | Developers new to agents | People who already ship agents\"\n\"Course modules | 5 | 17\"\nA highlighted rule box at the bottom: \"Built and shipped a Foundry agent? Go to AI-500. If not, start with AI-103.\""
  },
  {
    "id": "19-ai103-page",
    "at": "2027-01-15T09:00:00+05:30",
    "page": false,
    "format": "Exam on one page",
    "style": "clean",
    "news": "the Microsoft AI-103 exam or Azure AI apps and agents training",
    "text": "Everything AI-103 asks you to build, on one page.\n\nI passed AI-103 in August 2026 and turned it into a five-module course. This is the whole exam as I map it:\n\nGenerative AI apps: a Python chat app on Microsoft Foundry, with tools, file search and guardrails.\nAgents that act: function tools, MCP servers, knowledge bases, and multi-agent workflows.\nLanguage: text analysis, speech, real-time voice and translation.\nVisual data: vision models, Content Understanding and Azure AI Search.\nProduction: its own identity, keyless sign-in, CI/CD, tracing and rollback.\n\nIf you have built one small thing in each box, you are ready to book.\n\nSave it and tick the boxes as you go.\n\n#AI103 #AzureAI #MicrosoftFoundry",
    "firstComment": "The AI-103 course builds every box on this page, ending with an agent shipped to production: https://gennoor.com/studio/ai-103",
    "picture": "Title banner at top, navy with white text: \"AI-103 ON ONE PAGE\"\nSubtitle: \"Build AI apps and agents on Microsoft Azure\"\nFive large cards in a grid (2, 2, then 1 wide card at the bottom), each with an icon, a title, an empty tick box in its corner and 3 or 4 short lines:\n\"1 Generative AI apps\" (blue): \"Chat app in Python\" / \"Tools and file search\" / \"Guardrails\"\n\"2 Agents that act\" (violet): \"Function tools\" / \"MCP servers\" / \"Knowledge bases\" / \"Multi-agent workflows\"\n\"3 Language\" (teal): \"Text analysis\" / \"Speech and real-time voice\" / \"Translation\"\n\"4 Visual data\" (amber): \"Vision models\" / \"Content Understanding\" / \"Azure AI Search\"\n\"5 Production\" (navy, wide): \"Own identity, keyless sign-in\" / \"CI/CD with GitHub Actions\" / \"Tracing and rollback\"\nA highlighted box at the bottom: \"Built one small thing in each box? Book the exam.\""
  }
]
