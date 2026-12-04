import type { BlogPost } from '../index'

export const post: BlogPost = {
    slug: 'microsoft-foundry-agent-feedback-loop',
    title: 'Microsoft Foundry Agent Feedback Loop: A Manager\'s Guide',
    excerpt: 'Learn how to run Microsoft Foundry’s post-deployment agent loop: capture traces, find recurring failures, test fixes, and decide what to ship next.',
    tldr: 'Microsoft’s latest Foundry updates focus on improving AI agents after deployment, not just building them. The practical loop is to capture traces, define what good looks like, find recurring failures, test candidate fixes with Agent Optimizer, and compare them with the live version before release. For managers, the main shift is operational: going live becomes the start of ongoing quality work.',
    keyTakeaways: [
      'Treat agent deployment as the start of an operating cycle, with regular review of failures, fixes, and release decisions.',
      'Turn on tracing early so the team has a step-by-step record of agent runs instead of relying on anecdotes or isolated complaints.',
      'Define what a good answer means for the business before testing fixes, including quality, safety, cost, and conversation-level behavior.',
      'Use Insights to find recurring production failures that matter, such as tool misuse, repeat errors, or concentrated cost.',
      'Test one candidate fix against the live version before shipping, so the team can see whether the change truly improves results.',
      'Use preview features carefully, because Microsoft has said some optimization and evaluation capabilities are still not recommended as production commitments.',
    ],
    faqs: [
      {
        question: 'How does Microsoft Foundry improve agents after they go live?',
        answer: 'Microsoft’s latest Foundry loop starts with production traces, which are step-by-step records of agent runs. Teams define what a good answer looks like, use Insights to find recurring failures in those traces, send selected issues to Agent Optimizer to generate candidate fixes, and compare the candidate with the version already running before deciding whether to ship it. The main practical change is that post-deployment behavior becomes part of normal agent management.',
      },
      {
        question: 'What is a trace in Microsoft Foundry?',
        answer: 'A trace is a step-by-step record of an agent run. Microsoft says tracing can capture latency, exceptions, prompt content, and retrieval operations. For a business team, that makes it easier to see how an answer was produced, where a run failed, and whether the agent misused a tool or followed the wrong path. Instead of relying on a complaint that something went wrong, the team gets evidence about what actually happened.',
      },
      {
        question: 'What do teams need before using Insights in Microsoft Foundry?',
        answer: 'Microsoft says teams need a Foundry project in a supported region, a deployment of GPT-5 or a newer GPT model, and a connected Azure Monitor Application Insights resource. GPT stands for generative pre-trained transformer, which is a type of AI model used to generate and understand text. Application Insights is the Azure service that stores app and agent telemetry, which means the records of system behavior. Microsoft also says tracing starts automatically after that resource is connected for agents hosted in Foundry, and that no code changes are required for server-side tracing.',
      },
      {
        question: 'What is Agent Optimizer in Microsoft Foundry?',
        answer: 'Agent Optimizer is Microsoft’s tool for generating and testing candidate improvements to a hosted agent. Microsoft says it can improve four areas: instructions, skills, tools, and model selection. In practice, that means a team can take a recurring failure found in production, create a possible fix, and evaluate whether that change performs better than the current version. It is part of a controlled improvement loop rather than a one-time rebuild.',
      },
      {
        question: 'Are Microsoft Foundry Insights and evaluation features fully available?',
        answer: 'Not all of them. Microsoft says Insights and multi-turn evaluation are generally available. Multi-turn evaluation means testing quality across a full conversation, not just one reply. Microsoft also says human annotation on traces, rubric evaluators, and newer Agent Optimizer capabilities are still in preview. Skill optimization is also in preview, and Microsoft says it has no service level agreement, or SLA, meaning there is no formal uptime and support commitment for that feature.',
      },
      {
        question: 'How often should a team run this post-deployment feedback loop?',
        answer: 'Microsoft has not said how often most teams should run the loop or what cadence it recommends. In practice, the right schedule depends on traffic, business risk, and how often the agent changes. A manager can still apply the model now by setting a regular review rhythm, choosing recurring failures with clear business impact, testing one candidate fix at a time, and comparing it with the live version before release.',
      },
    ],
    references: [

    ],
    content: `
<p><em>By Gennoor Tech · December 4, 2026</em></p>
<p>Microsoft’s latest Foundry updates focus on improving an AI agent after it goes live. An AI agent is software that can take actions, use tools, and respond to requests with some autonomy. Microsoft said at Ignite 2026 that Foundry now offers a more direct path from a recurring problem in agent traces to a fix a team can test.</p>
<p>This matters because teams can now work from real production evidence. They can watch how the agent behaved, find repeat failures, test a fix, and compare that fix with the version already running. For managers, the shift is practical. Launch is no longer enough on its own. Ongoing review becomes part of normal operations.</p>
<p>Microsoft describes the loop in four parts. First, define what a good answer looks like. Then find recurring failures in production traces. Next, optimize a candidate fix. Finally, compare that candidate with the live version before deciding whether to ship it.</p>
<p>Many teams still treat an agent like a one-time delivery. That creates risk when quality changes over time or failures only appear in real use. A better model is to treat the agent like a service that needs checking, adjustment, and retesting. Teams planning agent work can start with <a href="/resources/blog/what-are-ai-agents-enterprise-guide">What Are AI Agents? A No-Nonsense Enterprise Guide</a> for the basic frame.</p>

<h2>What you need before you start</h2>
<p>Before this loop works, a few pieces must be in place. Microsoft says Insights needs a Foundry project in a supported region, a deployment of GPT-5 or a newer GPT model, and a connected Application Insights resource. GPT stands for generative pre-trained transformer, which is a type of AI model used to generate and understand text.</p>
<p>Application Insights is an Azure service that stores app and agent telemetry. Telemetry means the records that show how software behaved during use. In this case, the key record is a <strong>trace</strong>, which is a step-by-step record of an agent run.</p>
<p>Microsoft says tracing is generally available for prompt, hosted, and external agents. Workflow agents are still in preview. Microsoft also says server-side tracing starts automatically after an Application Insights resource is connected to a Foundry project. It says this needs no code changes. For agents hosted in Foundry, traces can become available within minutes.</p>
<ul>
<li>A Foundry project in a supported region</li>
<li>A deployment of GPT-5 or a newer GPT model</li>
<li>A connected Azure Monitor Application Insights resource</li>
<li>An agent type that supports tracing</li>
<li>A team owner for reviewing failures and approving changes</li>
</ul>
<p>Microsoft also has not said which regions support every preview feature beyond requiring a supported region.</p>

<h2>Turn on tracing first</h2>
<p>If the team cannot see what the agent did, the team cannot improve it. Start by making sure traces are being captured.</p>
<p>Microsoft says tracing captures latency, exceptions, prompt content, and retrieval operations. Latency means how long the agent took to respond. Retrieval operations are the times when the agent goes to fetch information from a source instead of replying from the model alone.</p>
<p>Microsoft says these traces are stored in Application Insights using OpenTelemetry semantic conventions. OpenTelemetry is a common format for recording software telemetry data. In plain terms, it helps tools record system behavior in a standard way instead of every product using its own private format.</p>
<p>This is part of observability. Observability means the tools used to see how a system behaves in real use. For a manager, the point is straightforward: the team needs a clear record of what happened, not just a vague report that “the agent was wrong.”</p>
<p>Example: if an internal support agent gives the wrong refund policy, the team should be able to see the exact path it took. Did it call the wrong tool, use outdated instructions, or fail to pull the right document? A trace answers that in the same way a delivery tracking page shows where a parcel took a wrong turn.</p>

<h2>Decide what good looks like</h2>
<p>Do not start with tooling. Start with rules for quality. Microsoft’s Ignite summary says the loop begins by establishing what a good answer looks like.</p>
<p>For many teams, that means writing a short set of business checks. A good answer may need to be accurate, safe, on policy, complete, and low cost to produce. Without that, the team may optimize for speed and accidentally make the agent less useful.</p>
<p>Microsoft says multi-turn evaluation is generally available. Multi-turn evaluation means testing quality across a whole conversation, not just one reply. That matters because many business failures happen after two or three back-and-forth messages, not on the first answer.</p>
<p>Microsoft also says rubric evaluators are in preview. A rubric evaluator is an AI judge using custom scoring rules. It can score single responses or whole conversations against business-specific definitions of good and safe.</p>
<ul>
<li>What must the agent never do?</li>
<li>What must every successful answer include?</li>
<li>What counts as an acceptable response time?</li>
<li>Which tool uses are expected, and which are suspicious?</li>
<li>What level of cost is acceptable for a common task?</li>
</ul>
<p>If these questions are not agreed in advance, every later debate becomes subjective. That slows the loop down and makes release decisions harder.</p>

<h2>Find recurring failures in production</h2>
<p>Once traces are flowing, use Insights to find patterns. Microsoft says it analyzes agent traces to surface recurring and previously unknown behavior. It also aims to explain likely causes with evidence and recommend next steps.</p>
<p>Microsoft says Insights works from agent traces stored in the Application Insights resource connected to a Foundry project. That matters because the team does not need to build an evaluator first just to begin finding patterns.</p>
<p>Microsoft says Insights clusters production traces into findings teams can act on. These findings can show where an agent is failing, which tools it misuses, and where cost is concentrated. That helps a manager focus on repeat issues, not isolated complaints.</p>
<p>Microsoft’s documentation says each insight can include representative traces, affected agent versions, a likely cause, and a recommended next action. That is useful because it turns a vague problem report into a reviewable case with evidence.</p>
<p>Microsoft also says Insights can use production signals for agents built in Foundry and for external agents built with tools such as LangGraph, LangChain, and CrewAI. These are frameworks teams use to build and coordinate agent workflows. So this loop is not limited to one build path.</p>

<h2>Send the right problem to Agent Optimizer</h2>
<p>After a repeat problem is clear, choose one issue and send it forward for testing. Microsoft says teams can send selected insights to Agent Optimizer in Foundry to create and evaluate candidate fixes.</p>
<p>Agent Optimizer is Microsoft’s tool for generating and testing candidate improvements to a hosted agent. Microsoft says it can improve four parts of a hosted agent: instructions, skills, tools, and model selection.</p>
<p>That gives the team several ways to respond to the same problem. If the agent is clear but slow, model selection may be the issue. If it keeps calling the wrong system, tool use may be the issue. If it answers in the wrong style or misses policy steps, instructions may be the issue.</p>
<p>For some cases, Microsoft is also pushing skill optimization. Microsoft said this was built to lower the barrier to improvement by starting from production traces teams already have instead of requiring labeled datasets and reliable evaluators first.</p>
<p>That approach is useful when the team has many real conversations but little formal training data. Still, caution matters. Microsoft says skill optimization is in preview. It also says the feature has no <strong>service level agreement</strong>, or SLA. That means there is no formal uptime and support commitment. Microsoft also says it is not recommended for production workloads.</p>

<h2>Compare the candidate with the live version</h2>
<p>Do not ship the first fix that looks promising. Microsoft says the loop includes comparing the candidate with the version running today before deciding whether to ship it.</p>
<p>This is the business control point. A candidate fix should be tested against the quality rules already defined. If the new version improves one failure but makes another failure worse, it is not ready.</p>
<p>Microsoft says multi-turn evaluation is generally available, which is useful here because many gains or regressions appear across a full conversation. A single reply may look fine, while a four-step exchange breaks down badly.</p>
<p>Keep the review simple. Ask whether the candidate improved the recurring failure, whether it stayed within policy, and whether cost or response time moved in the wrong direction. If the answer is unclear, keep testing.</p>
<p>If the team is dealing with broader production controls, <a href="/resources/blog/agentic-ai-production-lessons">Agentic AI in Production: 5 Hard-Won Lessons from Enterprise Deployments</a> and <a href="/resources/blog/microsoft-copilot-harness-runtime-control-platform-strategy">Managing AI systems in day-to-day operations</a> add useful context.</p>

<h2>Put the loop on a schedule</h2>
<p>One successful fix is not the goal. A repeatable operating habit is the goal. Microsoft’s documentation says teams can run Insights analysis on demand or on a schedule with the Python SDK. An SDK is a software development kit, which is a set of tools developers use to build or automate tasks with a platform.</p>
<p>Microsoft has not said how often most teams should run this loop. So the right cadence depends on business risk, traffic volume, and how much the agent changes. A high-volume customer service agent may need more frequent reviews than an internal research assistant.</p>
<p>A simple operating rhythm helps.</p>
<ul>
<li>Review new recurring failures at a regular interval</li>
<li>Choose one or two issues with clear business impact</li>
<li>Test one candidate fix at a time where possible</li>
<li>Compare against the current version before release</li>
<li>Record what changed and what improved</li>
</ul>
<p>This avoids a common mistake: changing too many things at once. When several parts move together, no one can tell which change actually helped.</p>

<h2>Where teams usually get this wrong</h2>
<p>The first mistake is treating all failures as equal. Some issues are rare and low impact. Others affect many users or hit policy, cost, or customer trust. Start with the failures that repeat and matter.</p>
<p>The second mistake is relying on anecdotes. A few screenshots from annoyed users are useful signals, but they are not enough. The point of traces and Insights is to replace isolated stories with a pattern the team can inspect.</p>
<p>The third mistake is using preview features as if they were production guarantees. Microsoft says human annotation on traces, rubric evaluators, and new Agent Optimizer capabilities are still in preview. Microsoft also says skill optimization has no service level agreement and is not recommended for production workloads.</p>
<p>The fourth mistake is asking the technical team to make it better without a business definition of better. Better for speed, better for safety, and better for cost can pull in different directions. The team needs priorities.</p>

<h2>How to check the loop is working</h2>
<p>The loop is working when the team can show a clear path from live failure to tested change. That means a manager can point to the recurring issue, the candidate fix, the comparison result, and the release decision.</p>
<p>A good check is to ask five questions.</p>
<ul>
<li>Can the team show representative traces for a recurring problem?</li>
<li>Is there a shared definition of a good and safe answer?</li>
<li>Was one clear candidate fix tested against the live version?</li>
<li>Did the comparison include whole conversations where needed?</li>
<li>Was the release decision based on evidence, not opinion?</li>
</ul>
<p>If the answer is no to two or more of these, the team probably has tools but not yet an operating model.</p>
<p>The main takeaway is simple. Use Microsoft’s loop to move from live failures to controlled fixes, but judge success by your own production results. The useful question is not whether a feature looks promising. It is whether it solved a repeat problem under the team’s rules.</p>

<h2>What to do next with your team</h2>
<p>Start small. Pick one live agent, turn on tracing, define three to five checks for a good answer, and review recurring failures on a regular basis. Then test one candidate fix against the version already running.</p>
<p>The key shift is operational, not cosmetic. An AI agent should now be managed like an ongoing service, with evidence, review points, and controlled updates after launch.</p>
<p>If the team needs a practical way to set up this kind of review cycle, Gennoor Tech’s <a href="/services/training">training programs</a> can help managers and delivery teams build a usable operating model without getting lost in tooling detail.</p>
`,
    author: 'Gennoor Tech',
    date: '2026-12-04',
    readTime: '10 min read',
    category: 'Microsoft AI',
    tags: ['Microsoft', 'Azure AI Foundry', 'AI Agents', 'Production AI', 'AI Evaluation', 'AI Operations'],
    hashtags: ['#MicrosoftFoundry', '#AIAgents', '#AIEvaluation', '#AzureAI'],
    coverColor: '#2B2F36',
    icon: '🔄',
  }
