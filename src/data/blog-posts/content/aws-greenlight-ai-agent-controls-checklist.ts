import type { BlogPost } from '../index'

export const post: BlogPost = {
    slug: 'aws-greenlight-ai-agent-controls-checklist',
    title: 'AWS Greenlight Checklist: How to Assess AI Agent Controls',
    excerpt: 'A practical checklist for managers to assess whether AI agents stay within clear limits, and what AWS Greenlight changes in enterprise buying.',
    tldr: 'AWS announced Greenlight on December 1 as a preview service for arguing that AI agents will not win important work unless businesses can prove they stay within defined limits. This field guide explains what AWS Greenlight does, where its control model matters, what it still does not answer, and the checklist a manager can use before approving agent automation.',
    keyTakeaways: [
      'Treat agent control as a buying criterion, because workflow automation needs proof of limits rather than trust in prompts alone.',
      'Ask teams to define the agent’s job, blocked actions, approval steps, and allowed tools before discussing model quality.',
      'Check whether policies are enforced outside the model, because guidance in a system prompt is not the same as deterministic control.',
      'Require simulation, verification status, and a written response for inconclusive checks before production rollout.',
      'Review tool schemas carefully, because the policy can only reason over the fields and identities declared in the setup.',
      'Use one accountable owner for business rules and one for technical enforcement so policy changes do not drift over time.',
    ],
    faqs: [
      {
        question: 'What is AWS Greenlight in plain English?',
        answer: 'AWS Greenlight is a preview service that AWS says helps keep AI agents inside the task they were given. It uses automated reasoning, which means math-based checking of all allowed action paths, to test whether an agent can break a rule. AWS says organizations write rules in natural language, Greenlight turns them into deterministic policies, and those policies are then enforced outside the model through supported AWS control points.',
      },
      {
        question: 'Why does this matter to a non-technical manager?',
        answer: 'It matters because many teams are moving from chatbots to workflow automation. Workflow automation means using software to carry out business tasks with less manual work. In that setting, control becomes an operating requirement. A manager does not need to understand the math in detail, but does need to ask whether the system can prove what the agent may do, what needs approval, and what is always blocked.',
      },
      {
        question: 'How is AWS Greenlight different from a system prompt?',
        answer: 'AWS says Greenlight enforces policies outside the model, while a system prompt is the instruction set given to the model before it starts working. That distinction matters because prompts are guidance, not hard controls. A deterministic policy gives the same result every time under the same conditions. If a business process depends on approval limits or blocked actions, the team should look for enforcement outside the model rather than relying on prompt wording alone.',
      },
      {
        question: 'What does AWS Greenlight actually check?',
        answer: 'AWS says Greenlight checks which tool calls an AI agent can make and searches possible sequences of those calls for a path that breaks a rule. A tool call is a request an AI agent makes to a tool. AWS also says Greenlight can validate policies against schemas, replay recorded calls in simulation, analyze a full policy set, run property checks, and generate test cases before policies are enabled.',
      },
      {
        question: 'What should a manager ask before approving an AI agent rollout?',
        answer: 'Start with five checks. First, define the job in one sentence. Second, list allowed actions, blocked actions, and actions needing approval. Third, confirm the tools and schemas are complete. A schema is the formal description of tools and their fields. Fourth, ask where enforcement happens in production. Fifth, require a policy for what happens if a result is verified, not verified, or inconclusive before the agent goes live.',
      },
      {
        question: 'What is still unknown about AWS Greenlight?',
        answer: 'AWS does not give standalone Greenlight pricing or a per-check fee in the material published so far. It has not said when Greenlight will become generally available. Buyers should ask for operating detail before treating it as a complete standard.',
      },
    ],
    references: [
      { title: '2026 AWS re:Invent News Briefing: AI innovations, AWS news and launches', url: 'https://www.aboutamazon.com/news/aws/aws-re-invent-2026-ai-news-updates', source: 'About Amazon · December 1, 2026' },
      { title: 'AWS Greenlight lets organizations trust AI with complex work', url: 'https://www.aboutamazon.com/news/aws/aws-greenlight-automated-reasoning-ai-agents', source: 'About Amazon · December 1, 2026' },
      { title: 'What is AWS Greenlight for Agents?', url: 'https://docs.aws.amazon.com/greenlight/latest/userguide/what-is-greenlight.html', source: 'AWS Documentation · December 1, 2026' },
      { title: 'Add your first policies to an AI agent', url: 'https://docs.aws.amazon.com/greenlight/latest/userguide/getting-started.html', source: 'AWS Documentation · December 1, 2026' },
      { title: 'Limitations of AWS Greenlight for Agents', url: 'https://docs.aws.amazon.com/greenlight/latest/userguide/limitations.html', source: 'AWS Documentation · December 1, 2026' },
      { title: 'Automated reasoning for AI agents – AWS Greenlight', url: 'https://aws.amazon.com/greenlight/faqs/', source: 'AWS · December 1, 2026' },
    ],
    content: `
<p><strong>AWS Greenlight is a new AWS preview service for checking whether AI agents stay inside business rules.</strong> This guide explains what it does and gives managers a practical checklist for approving agent-based work.</p>
<p>AWS announced AWS Greenlight on December 1 as a preview service for keeping AI agents inside the job they were given. An AI agent is a program that carries out a task step by step by itself. Many managers are now moving from chatbots to <strong>workflow automation</strong>. Workflow automation means using software to carry out business tasks with less manual work. In that setting, trust depends on control, not just model quality.</p>
<p><a href="https://www.aboutamazon.com/news/aws/aws-greenlight-automated-reasoning-ai-agents" target="_blank" rel="noopener noreferrer">AWS said</a> Greenlight uses automated reasoning. That means math-based checking of all allowed action paths. The goal is to prove an agent stays within set limits, rather than hoping a prompt or a test will be enough.</p>
<p>This is a buying and operating question. If an agent can touch refunds, approvals, records, or code, a business needs to know what it may do, what it may never do, and how that is checked. The checklist below helps a manager ask the right questions before any team gives an agent important work.</p>

<h2>Start with the job, not the model</h2>
<p>The first check is simple: can the team describe the agent’s job in one sentence? If the answer is vague, the control plan will also be vague. “Help the support team” is too broad. “Draft refund responses and submit refunds up to a set limit” is usable.</p>
<p>AWS’s message is practical. Businesses will not trust AI agents with important work unless they can prove those agents stay within clear limits. That makes control a purchase criterion, not an extra feature.</p>
<ul>
  <li>What exact task will the agent do?</li>
  <li>What decisions may it make alone?</li>
  <li>What actions need a human check?</li>
  <li>What actions must never happen?</li>
</ul>
<p>Think of it like giving a new assistant one set of keys, not access to the whole building. The tighter the job definition, the easier it is to set the rules.</p>
<p>This step also helps with internal alignment. A business owner may care about speed. A risk owner may care about blocked actions. A platform team may care about where the controls sit. A clear job statement gives all three groups the same starting point.</p>

<h2>Check how rules are defined</h2>
<p><a href="https://www.aboutamazon.com/news/aws/aws-greenlight-automated-reasoning-ai-agents" target="_blank" rel="noopener noreferrer">AWS says</a> organizations define rules in natural language, and Greenlight turns those rules into deterministic policies. A deterministic policy is a rule that gives the same result every time. That matters because a business process should not change its answer from one hour to the next.</p>
<p>This is different from writing a long instruction set for the model, often called a <strong>system prompt</strong>. A system prompt is the instruction set given to the model before it starts working. It tells the model what to try to do and how to behave. AWS says Greenlight enforces policies outside the model, which is stronger because the rule does not depend on the model remembering to behave.</p>
<p>Ask the team these questions:</p>
<ul>
  <li>Can business rules be written in plain language first?</li>
  <li>Who approves the final policy before it is turned on?</li>
  <li>Can the team show the exact rule for a blocked action?</li>
  <li>Does the same rule apply every time, not just most times?</li>
</ul>
<p>If a vendor answer depends mostly on prompts, treat that as guidance, not control. Guidance helps. It is not enough for higher-risk work.</p>
<p>For a manager, this is often the line between a demo and an operating model. A demo can look good with careful wording. A business process needs rules that hold up when the wording changes, when the user asks in an odd way, or when a new employee takes over the system.</p>

<h2>Understand what Greenlight actually checks</h2>
<p><a href="https://docs.aws.amazon.com/greenlight/latest/userguide/what-is-greenlight.html" target="_blank" rel="noopener noreferrer">AWS documentation says</a> Greenlight controls which tool calls an AI agent can make. A tool call is a request an AI agent makes to a tool. That could be a refund request, a database lookup, or an approval step.</p>
<p>AWS also says its <strong>solver</strong> searches every possible sequence of calls in a session for one that breaks a rule. A solver is the part of a system that works through the possible paths to test whether a rule can be broken. If it finds none, the rule is verified.</p>
<p>For a manager, the useful question is not “Is the model smart?” It is “Can the system prove there is no allowed path to a forbidden action?” Those are different questions.</p>
<p><strong>Example:</strong> AWS gives a refund case in its user guide. If refunds over USD $500 need manager approval, Greenlight can write a policy that denies a larger refund until the approval call has happened. That is like a locked door that only opens after the right badge has been scanned.</p>
<p>This matters because many business failures are not caused by one dramatic mistake. They happen when a system follows an allowed chain of small actions that together produce an outcome the business never wanted. A control system has more value when it checks the whole path, not just one step in isolation.</p>

<h2>Make sure the tools are described properly</h2>
<p>Greenlight depends on schemas. A schema is the formal description of tools and their fields. In plain terms, it is the contract that says what a tool accepts and what shape the data must have.</p>
<p><a href="https://docs.aws.amazon.com/greenlight/latest/userguide/what-is-greenlight.html" target="_blank" rel="noopener noreferrer">AWS says</a> Greenlight can validate policies against tool schemas. That sounds technical, but the business point is simple: bad tool definitions lead to bad controls. If the tool is described loosely, the rule may miss something important.</p>
<ul>
  <li>Are the agent’s tools listed in one place?</li>
  <li>Does each tool have a clear purpose and allowed fields?</li>
  <li>Are user roles, approval states, and limits represented in the schema?</li>
  <li>Has the team checked for old or duplicate tools that should be removed?</li>
</ul>
<p>This is where many projects fail quietly. The team writes a policy, but the tool description does not include the field that proves who approved the action. The rule then has less to work with.</p>
<p>Another useful management check is ownership. Someone should be able to say who maintains each tool definition, who approves changes, and how updates are tested before they reach production. If that ownership is unclear, policy quality usually drifts over time.</p>
<p>For related questions on live tool access, see <a href="/resources/blog/mcp-security-checklist-enterprises-live-tool-access">The Model Context Protocol security checklist enterprises need before agents get live tool access</a>.</p>

<h2>Know where enforcement really happens</h2>
<p>One of the most important details is also easy to miss. <a href="https://docs.aws.amazon.com/greenlight/latest/userguide/what-is-greenlight.html" target="_blank" rel="noopener noreferrer">AWS says</a> Greenlight does not directly enforce rules itself. After approval, enforcement happens on the customer’s Amazon Bedrock AgentCore gateway or in Strands Box.</p>
<p>An AgentCore gateway is an AWS control point in front of an AI agent. Strands Box is an AWS-supported box for running and governing agents. The practical meaning is that Greenlight is the proving layer, while the gateway or box is the blocking layer.</p>
<p>That separation is useful, but it creates a management check:</p>
<ul>
  <li>Where is the policy enforced in production?</li>
  <li>Who owns that enforcement point?</li>
  <li>What happens if the gateway is misconfigured?</li>
  <li>Can the team show that an unapproved action is blocked outside the model?</li>
</ul>
<p>This matters because many teams still confuse “the model was told not to do that” with “the system cannot do that.” Those are not the same thing.</p>
<p>A practical way to test this is to ask for a simple walk-through. Pick one blocked action. Then ask the team to show where the rule is written, where it is checked, and what the system does when the action is attempted. If that chain is hard to explain, it will be hard to govern later.</p>
<p>If runtime control is becoming a bigger issue in your stack, <a href="/resources/blog/microsoft-copilot-harness-runtime-control-platform-strategy">Microsoft Copilot Harness: Why Runtime Control Now Matters More Than the Model</a> covers the same management problem from another angle.</p>

<h2>Plan for verification, simulation, and inconclusive results</h2>
<p>AWS says Greenlight can replay recorded calls in simulation, analyze the full policy set, run property checks, and generate test cases. That is useful because controls should be checked before a live rollout, not discovered by customers.</p>
<p>But a manager should also notice the limit. <a href="https://docs.aws.amazon.com/greenlight/latest/userguide/limitations.html" target="_blank" rel="noopener noreferrer">AWS says</a> analysis can return Verified, Not verified, or Inconclusive. Inconclusive means the checker could not prove pass or fail.</p>
<p>This is not a small detail. A team needs a rule for what happens next.</p>
<ul>
  <li>If a policy is <strong>Verified</strong>, who signs off for production?</li>
  <li>If a policy is <strong>Not verified</strong>, who fixes the rule or the tool design?</li>
  <li>If a policy is <strong>Inconclusive</strong>, does the action stay blocked until a human review?</li>
  <li>Is there a log of recorded calls used for simulation and retesting?</li>
</ul>
<p>AWS also says some checks remain inconclusive because the analyzer runs under a time limit. AWS also says it cannot fully reason about some policies. That means inconclusive is a normal operating state to plan for, not a rare exception.</p>
<p>That planning should happen before rollout. A team should not decide in the moment what an inconclusive result means for a live process. The safer approach is to set a standard in advance. For example, some actions may stay blocked until reviewed. Others may need a temporary human approval path.</p>

<h2>Watch the limits of the proof</h2>
<p>Every control system has boundaries. <a href="https://docs.aws.amazon.com/greenlight/latest/userguide/limitations.html" target="_blank" rel="noopener noreferrer">AWS says</a> Greenlight analyzes policies, schemas, and platform recording assumptions, but it does not know what the agent would actually send in practice or who the real users are unless that is declared in the schema.</p>
<p>In plain words, the proof is only as good as the setup. If the tool definitions are incomplete, or the user identity is missing, the policy can only reason over what it has been told. It is like checking a building plan that leaves out one door.</p>
<p>AWS does not give standalone Greenlight pricing or a per-check fee in the material published so far. Buyers should ask for operating detail before treating the service as a finished standard across the business.</p>
<p>That does not reduce the core lesson. The bigger point is that enterprise buyers are being asked to think about proof, enforcement, and operating limits as part of the purchase decision. Even if a team chooses another platform, those questions still apply.</p>

<h2>Use this manager checklist before rollout</h2>
<p>If a team wants to move an agent from pilot to real work, use this short readiness check in one meeting. If several answers are unclear, the rollout is probably early.</p>
<ul>
  <li><strong>Job defined:</strong> The agent has one clear business task with named limits.</li>
  <li><strong>Rules defined:</strong> The team can state what the agent may do, must ask approval for, and must never do.</li>
  <li><strong>Tools described:</strong> Every tool has a clear schema with the fields needed for approval, identity, and limits.</li>
  <li><strong>Proof in place:</strong> The team can show which policies were verified and which were not.</li>
  <li><strong>Inconclusive handled:</strong> There is a written rule for what happens when a check is inconclusive.</li>
  <li><strong>Enforcement point known:</strong> The team can name where the rule is enforced outside the model.</li>
  <li><strong>Simulation used:</strong> Recorded calls or test cases are used before production changes.</li>
  <li><strong>Ownership clear:</strong> One business owner and one technical owner are accountable for policy changes.</li>
</ul>
<p>If the conversation still centers on model power alone, the team is not yet discussing the real operating risk. For a broader grounding, <a href="/resources/blog/what-are-ai-agents-enterprise-guide">What Are AI Agents? A No-Nonsense Enterprise Guide</a> is a useful starting point.</p>
<p>It also helps to ask for evidence in business language. Instead of asking whether the model is advanced, ask which actions are blocked, which require approval, and what proof exists for each rule. That keeps the discussion tied to risk, ownership, and process.</p>

<h2>What to do next</h2>
<p>Pick one agent use case that touches a real workflow but has a clear boundary. Refund approvals, code changes, and customer record updates are common examples. Then write the three rules that matter most: what is allowed, what needs approval, and what is blocked.</p>
<p>Next, ask the team to map every tool the agent can call. If they cannot show the tools and fields clearly, stop there and fix that first. Good control starts with a clean tool map.</p>
<p>Then run a short review using the checklist above. The aim is not to buy a specific product this week. The aim is to set a standard your team will use with any agent platform.</p>
<p>AWS’s Greenlight launch is a useful sign of where enterprise AI is heading. Managers should expect proof of control, not just claims of capability. If your team needs help turning those expectations into practical policies and rollout checks, Gennoor Tech’s <a href="/services/training">training programs</a> cover safe adoption for agent-based workflows.</p>
`,
    author: 'Gennoor Tech',
    date: '2026-12-02',
    readTime: '11 min read',
    category: 'AI Agents',
    tags: ['AI Agents', 'AI Governance', 'AI Security', 'Workflow Automation', 'Enterprise AI', 'Cloud Platforms'],
    hashtags: ['#AWSGreenlight', '#AIAgents', '#AIGovernance', '#WorkflowAutomation', '#EnterpriseAI'],
    coverColor: '#1F3A2E',
    icon: '🛡️',
  }
