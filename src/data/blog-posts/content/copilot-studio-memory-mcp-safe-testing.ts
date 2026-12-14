import type { BlogPost } from '../index'

export const post: BlogPost = {
    slug: 'copilot-studio-memory-mcp-safe-testing',
    title: 'Copilot Studio Memory and Tool Testing',
    excerpt: 'A practical guide to testing Copilot Studio memory, Model Context Protocol apps, and the msagent command-line tool safely before agents remember user context or access business systems.',
    tldr: 'Microsoft’s latest Copilot Studio update adds memory, Model Context Protocol apps, and the msagent command-line tool. The management task is to test these features safely before wider rollout. Start with one agent and one business task, limit access with admin rules, test memory with low-risk prompts, treat command-line tests as live activity, and review readiness issues before publishing.',
    keyTakeaways: [
      'Start with one test agent and one narrow business task, because memory and tool access should be observed in a controlled pilot before wider rollout.',
      'Use memory only for low-risk context such as preferences or corrections, because Microsoft says it is not a system of record and should not hold sensitive health, financial, or credential data.',
      'Test Model Context Protocol apps only in supported hosts, because Microsoft says they work in Microsoft Copilot and Copilot Studio preview chat, but not in Teams or web chat.',
      'Apply Power Platform data policies before broader testing, because these admin rules can block connectors, HTTP requests, publishing channels, and Model Context Protocol backed tools.',
      'Treat msagent command-line tool testing as live activity, because terminal-based tests can consume Copilot Credits, incur service charges, and change real data.',
      'Review the Agent status summary before publishing, because it can surface blocked tools, blocked connectors, and other readiness issues early.',
    ],
    faqs: [
      {
        question: 'How do you test Copilot Studio memory safely?',
        answer: 'Start with one test agent and one narrow task. Turn memory on only for that agent, then test whether it correctly remembers a harmless preference or correction in a later conversation. Check that it does not pull in unrelated details, and avoid placing sensitive health, financial, or credential information into memory. Memory should be treated as a convenience feature for continuity, not as formal business storage.',
      },
      {
        question: 'What is Model Context Protocol in Copilot Studio?',
        answer: 'Model Context Protocol is an open standard for connecting AI tools and apps. In Copilot Studio, it allows an agent to use connected tools and, in some cases, show a Model Context Protocol app, which is an interactive tool interface inside a Copilot conversation. A connection alone is not enough to create that experience. The connected server must also declare a user interface resource for the tool.',
      },
      {
        question: 'What is a Model Context Protocol server in simple terms?',
        answer: 'A Model Context Protocol server is the connected service that provides tools to the agent through Model Context Protocol. It can expose actions or resources that the agent can use. But Microsoft says adding the server alone does not create a Model Context Protocol app. The tool must also provide the interface that appears inside the conversation.',
      },
      {
        question: 'Can Model Context Protocol apps be tested before publishing an agent?',
        answer: 'Yes. Microsoft says makers can test Model Context Protocol app experiences directly in Copilot Studio before publishing their agents. This makes it possible to check whether the tool appears correctly, whether it runs in a supported host, and whether policy or connector settings block it.',
      },
      {
        question: 'Why can a local terminal test still be risky?',
        answer: 'A local terminal test with the msagent command-line tool is not a dry run. Microsoft says cloud conversations, evaluations, and connector actions from that workflow can consume Copilot Credits, incur service charges, and change real data. That means a developer running a test from a terminal can still affect live systems if the environment and connections are not tightly controlled.',
      },
      {
        question: 'What should managers check before publishing a Copilot Studio agent?',
        answer: 'Check whether memory is enabled only where it is needed, whether sensitive data is excluded from memory use, and whether Model Context Protocol apps were tested in a supported host. Then review data policies to confirm which connectors, HTTP requests, and publishing channels are allowed. Finally, use the Agent status summary to catch blocked tools, blocked connectors, and other readiness issues before users rely on the agent.',
      },
    ],
    references: [
      { title: 'Agent memory, MCP apps, and more | What\'s new in Copilot Studio | Microsoft Copilot Blog', url: 'https://www.microsoft.com/en-us/copilot/blog/copilot-studio/new-and-improved-mcp-apps-msagent-cli-and-other-powerful-agent-capabilities-in-microsoft-copilot-studio/', source: 'Microsoft · December 9, 2026' },
      { title: 'What\'s new in Copilot Studio - Microsoft Copilot Studio | Microsoft Learn', url: 'https://learn.microsoft.com/en-us/microsoft-copilot-studio/whats-new', source: 'Microsoft Learn · December 2026' },
      { title: 'Memory (Microsoft Copilot) - Microsoft Copilot Studio | Microsoft Learn', url: 'https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/memory-overview', source: 'Microsoft Learn · December 2026' },
      { title: 'FAQ for Memory (Microsoft Copilot) - Microsoft Copilot Studio | Microsoft Learn', url: 'https://learn.microsoft.com/en-us/microsoft-copilot-studio/faq-memory', source: 'Microsoft Learn · December 2026' },
      { title: 'Use MCP apps in Copilot Studio (Microsoft Copilot) - Microsoft Copilot Studio | Microsoft Learn', url: 'https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/mcp-apps', source: 'Microsoft Learn · December 2026' },
      { title: 'Develop Copilot Studio Agents with the CLI (Preview) | Microsoft Learn', url: 'https://learn.microsoft.com/en-us/copilot/managed-runtime/developer/agents/cli/', source: 'Microsoft Learn · December 2026' },
      { title: 'Configure data policies for agents - Microsoft Copilot Studio | Microsoft Learn', url: 'https://learn.microsoft.com/microsoft-copilot-studio/admin-data-loss-prevention/', source: 'Microsoft Learn · December 2026' },
    ],
    content: `
<p>Microsoft’s Copilot Studio update adds agent memory, Model Context Protocol apps, and the msagent command-line tool. For managers, the practical question is how to test these features safely before an agent starts remembering user details or reaching into business systems.</p>

<p>The safest approach is simple. Start with one agent, one business task, and a controlled test environment. Limit what the agent can access. Decide what it may remember. Then review readiness before anyone relies on it in live work.</p>

<p>This guide explains that process in plain language.</p>

<h2>What changed in Copilot Studio</h2>

<p><a href="https://www.microsoft.com/en-us/copilot/blog/copilot-studio/new-and-improved-mcp-apps-msagent-cli-and-other-powerful-agent-capabilities-in-microsoft-copilot-studio/" target="_blank" rel="noopener noreferrer">Microsoft’s update</a> highlighted three changes that matter during testing: memory, Model Context Protocol apps, and the msagent command-line tool, along with admin rules that control access and publishing.</p>

<p>First, memory in Copilot Studio is now generally available. Memory lets an agent keep useful context across conversations and automated runs. <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/whats-new" target="_blank" rel="noopener noreferrer">Microsoft Learn says</a> memory can carry preferences, corrections, and context into later conversations so users do not need to repeat themselves.</p>

<p>Second, Microsoft added Model Context Protocol apps in preview. <strong>Model Context Protocol</strong> is an open standard for connecting AI tools and apps. A <strong>Model Context Protocol app</strong> is an interactive tool interface that appears inside a Copilot conversation.</p>

<p>Third, Microsoft introduced the <strong>msagent command-line tool</strong> in preview. This is Microsoft’s text-based tool for building and deploying agents. A <strong>command line</strong> is a text-based way for developers to run software instructions. They use it in a <strong>terminal</strong>, which is a text window on a computer.</p>

<h2>Why these features change the test plan</h2>

<p>These features make agents more capable. They also create more ways for a test to affect real work.</p>

<p>Memory changes what an agent can carry forward from one conversation to another. Model Context Protocol apps change how an agent can use connected tools. The command-line tool gives technical teams a faster way to build and deploy. Together, these changes mean a team should not treat testing as a casual preview.</p>

<p>For a manager, the goal is not to block experimentation. It is to make sure the first pilot is narrow, observable, and easy to stop if something behaves in the wrong way.</p>

<h2>What to set up before testing</h2>

<p>Choose one agent and one business task. Do not begin with a broad assistant connected to many systems. Start with a narrow use case that is easy to observe, such as answering internal policy questions or checking one approved data source.</p>

<p>Next, decide what the agent should remember and what it should never keep. <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/faq-memory" target="_blank" rel="noopener noreferrer">Microsoft says</a> memory is not designed to be a system of record. It is not designed to meet retention or compliance requirements. It should not store sensitive health, financial, or credential data. It should not inform consequential decisions about people.</p>

<p>Then confirm the admin rules. A <strong>data policy</strong> is a set of admin rules that controls which systems agents may access. <a href="https://learn.microsoft.com/microsoft-copilot-studio/admin-data-loss-prevention/" target="_blank" rel="noopener noreferrer">Microsoft says</a> administrators can use Power Platform data policies to block connectors used as tools, block HTTP requests, require authentication, and restrict publishing channels.</p>

<p>Finally, choose the right place to test. <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/mcp-apps" target="_blank" rel="noopener noreferrer">Microsoft Learn says</a> Model Context Protocol apps are supported in Microsoft Copilot and Copilot Studio preview chat, but not in Teams or web chat. A team can think a tool is broken when the real problem is that they tested it in the wrong host.</p>

<h2>Step 1: Turn on memory for one live agent test only after scope is clear</h2>

<p>Start with a single test agent, not a <strong>live agent used by real users</strong>. <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/faq-memory" target="_blank" rel="noopener noreferrer">Microsoft says</a> makers turn memory on or off for each agent. That means memory is a deliberate setting for each agent, not a blanket switch across the environment.</p>

<p>Keep the first memory test narrow. Use it only for low-risk context such as a preferred report format, a repeated correction, or a simple instruction style. A useful example is letting an agent remember that one manager wants weekly updates on Friday. That is very different from asking it to hold payroll details or customer financial history.</p>

<p>Microsoft also describes limits that matter in planning. <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/faq-memory" target="_blank" rel="noopener noreferrer">Microsoft says</a> searchable history is limited to up to 100 retained sessions for the same user and agent. It also says saved memories are deleted after 28 days of inactivity, and retained session history also expires after 28 days without new activity in that session.</p>

<p>So memory can help continuity. It should not be treated as long-term business storage.</p>

<ul>
  <li>Run a first conversation and give the agent one harmless preference.</li>
  <li>Start a later conversation with the same user and agent.</li>
  <li>Check whether the agent recalls that preference correctly.</li>
  <li>Check whether it avoids recalling unrelated or sensitive details.</li>
  <li>Record any wrong recall before widening the pilot.</li>
</ul>

<p>If recall is wrong, reduce the scope of what the agent is allowed to remember. The safest early pilot is one where the business impact of a memory mistake is low and easy to spot.</p>

<h2>Step 2: Test session search and retention</h2>

<p><strong>Session search</strong> means searching a user’s past agent conversations for context. <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/faq-memory" target="_blank" rel="noopener noreferrer">Microsoft says</a> session search is available only when memory is on.</p>

<p>This changes what a team should test. The question is not only whether the agent can answer correctly. The question is also what earlier conversation details it can pull in, and whether that is appropriate for the task.</p>

<p>Run a simple sequence of short conversations on the same topic. Then ask a follow-up question that depends on earlier context. Watch for two things. The agent should find the useful thread. It should also avoid pulling in old details that no longer matter.</p>

<p>If the team works in an area with strict business rules, such as healthcare, banking, or insurance, treat this as a review point for risk and compliance teams. Memory is not meant to satisfy formal retention or compliance needs. It should not become the hidden place where important business history sits.</p>

<h2>Step 3: Add Model Context Protocol apps carefully</h2>

<p>Now test tool access. Model Context Protocol is the open standard for connecting AI tools and apps. A Model Context Protocol app is the interactive tool interface shown inside the conversation.</p>

<p><a href="https://www.microsoft.com/en-us/copilot/blog/copilot-studio/new-and-improved-mcp-apps-msagent-cli-and-other-powerful-agent-capabilities-in-microsoft-copilot-studio/" target="_blank" rel="noopener noreferrer">Microsoft said</a> makers can test Model Context Protocol app experiences directly in Copilot Studio before publishing agents. That is the right place to start.</p>

<p>There are two points to check first. <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/mcp-apps" target="_blank" rel="noopener noreferrer">Microsoft Learn says</a> adding a <strong>Model Context Protocol server</strong> alone does not create an app. A Model Context Protocol server is the connected service that provides the tool to the agent. The server must also declare a user interface resource for a tool. In plain terms, a connection by itself is not enough. The tool must also provide the interface that will appear inside the conversation.</p>

<p>Microsoft also says Model Context Protocol app content runs in a <strong>sandboxed iframe</strong>, which is an isolated window inside the page that limits what embedded content can access. It is also controlled by a <strong>content security policy</strong>, which means browser rules limit which outside content can load. Microsoft says the app does not get direct access to the host page or credentials.</p>

<p>That is useful, but it is not the whole control model. <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/mcp-apps" target="_blank" rel="noopener noreferrer">Microsoft says</a> tool calls and resource reads still go through the configured Model Context Protocol integration and remain subject to connection checks, authentication checks, and runtime checks. <strong>Authentication</strong> means verifying who is allowed to use the connection. <strong>Runtime checks</strong> are the checks the system performs while the tool is actually running, such as whether the connection is valid and whether the call is allowed at that moment.</p>

<p>A purchasing team might want an agent to show a small order status panel inside a Copilot conversation. A safe test is to connect one approved tool, use a non-production dataset if possible, and verify that the app can show order status without reaching unrelated finance systems.</p>

<h2>Step 4: Apply data policies before broader testing</h2>

<p>This step should come before wider user testing, not after it.</p>

<p><a href="https://learn.microsoft.com/microsoft-copilot-studio/admin-data-loss-prevention/" target="_blank" rel="noopener noreferrer">Microsoft says</a> data policies can block Power Platform connectors used as tools, block HTTP requests, require authentication, and restrict publishing channels. These rules help keep a test from turning into uncontrolled access.</p>

<p>One detail matters a lot. Microsoft also says blocking Power Platform connectors used as tools blocks access to tools in connected Model Context Protocol servers because those tools rely on Power Platform connectors for connectivity.</p>

<p>So if a Model Context Protocol app does not work, the problem may not be the app itself. The policy may be blocking the connector behind it. That is why product owners and platform administrators should be part of the same test plan.</p>

<ul>
  <li>List the exact systems the test agent may access.</li>
  <li>Block everything else first.</li>
  <li>Require authentication where the process needs it.</li>
  <li>Limit publishing channels until the pilot passes review.</li>
</ul>

<p>Teams looking at wider AI controls may also find it useful to review <a href="/resources/blog/enterprise-ai-governance-gap">Enterprise AI Governance Gap: What Managers Need to Fix</a> and <a href="/resources/blog/mcp-security-checklist-enterprises-live-tool-access">The MCP Security Checklist Enterprises Need Before Agents Get Live Tool Access</a>.</p>

<h2>Step 5: Use the msagent command-line tool with care</h2>

<p>The <strong>msagent command-line tool</strong> is Microsoft’s text-based tool for building and deploying agents. <a href="https://www.microsoft.com/en-us/copilot/blog/copilot-studio/new-and-improved-mcp-apps-msagent-cli-and-other-powerful-agent-capabilities-in-microsoft-copilot-studio/" target="_blank" rel="noopener noreferrer">Microsoft said</a> developers can go from an empty project folder to a deployed Copilot Studio agent from their terminal.</p>

<p>This can help technical teams move faster. It does not remove admin controls. <a href="https://learn.microsoft.com/en-us/copilot/managed-runtime/developer/agents/cli/" target="_blank" rel="noopener noreferrer">Microsoft Learn says</a> the command-line tool is preview software and does not replace Copilot Studio licensing, runtime, environment administration, connector authorization, configuration, or release governance.</p>

<p>There is also a cost and data risk. Microsoft Learn says testing from a local terminal is not a dry run. Cloud conversations can consume Copilot Credits. Connector actions can incur other service charges and can change real data.</p>

<p>Microsoft Learn also mentions <strong>evaluations</strong>. Evaluations are test runs used to assess how the agent performs. Even those checks can use cloud services during testing.</p>

<p>So a local developer test is still a live platform action. It should be treated like a real test in a controlled environment, not like harmless offline experimentation.</p>

<ul>
  <li>Confirm the agent deploys to the intended environment.</li>
  <li>Confirm the agent uses only approved connections.</li>
  <li>Confirm test prompts do not change data outside the allowed scope.</li>
  <li>Confirm the team can trace who made the change and where it was deployed.</li>
</ul>

<p>If your team is still early in agent work, <a href="/resources/blog/what-are-ai-agents-enterprise-guide">What Are AI Agents? A No-Nonsense Enterprise Guide</a> gives a plain-language base.</p>

<h2>Step 6: Review readiness before publishing</h2>

<p>Before publishing, check <a href="https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/mcp-apps" target="_blank" rel="noopener noreferrer">Microsoft’s preview Agent status summary</a>. It shows issues that affect readiness, publishing, and runtime behavior, including tools and connectors blocked by data policies or <strong>Advanced Connector Policies</strong>. These are extra admin rules used to place tighter controls on connector use.</p>

<p>This check is valuable because it turns hidden setup problems into visible review items. It is much better to find a blocked connector here than after users start depending on the agent in a live business process.</p>

<p>Use a short sign-off checklist:</p>

<ul>
  <li>Memory is on only for agents that need it.</li>
  <li>No sensitive health, financial, or credential data is intended for memory.</li>
  <li>Model Context Protocol apps are tested in a supported host.</li>
  <li>Connectors and HTTP access match approved policy.</li>
  <li>Command-line tool changes follow the same release checks as studio changes.</li>
  <li>Blocked tools or connectors are understood before publishing.</li>
</ul>

<h2>A practical rollout pattern for managers</h2>

<p>A good first pilot is small enough to explain in one sentence. For example: one procurement agent, one order status task, one approved tool, one owner, and one review meeting at the end of the week.</p>

<p>That kind of pilot makes problems easier to isolate. If the agent remembers the wrong thing, you can see it quickly. If a connector is blocked, the team can tell whether the issue is policy, host support, or tool setup. If a command-line deployment changes the wrong environment, the impact stays limited.</p>

<p>In practice, the safest sequence is this:</p>

<ul>
  <li>Choose one agent and one business task.</li>
  <li>Enable memory only if the task needs continuity.</li>
  <li>Test session recall with harmless prompts.</li>
  <li>Add one Model Context Protocol connected tool and test it in a supported host.</li>
  <li>Apply or review data policies before widening access.</li>
  <li>Treat command-line testing as live activity.</li>
  <li>Review the Agent status summary before publishing.</li>
</ul>

<p>This sequence is simple, but it covers the main risks introduced by the new features.</p>

<h2>What to do next</h2>

<p>If your team wants to try these new Copilot Studio features, begin with one controlled pilot. Pick one agent, one business task, one small set of approved connections, and one owner for reviewing memory behavior and tool access.</p>

<p>Then run the steps in order. Enable memory. Test recall. Add one Model Context Protocol app. Apply data policies. Treat any command-line workflow as a live action. Review readiness before publishing.</p>

<p>The main point is straightforward. Memory and tool connections can make an agent more useful, but only when the test plan is as disciplined as the build plan.</p>

<p>For a related planning view, see <a href="/resources/blog/copilot-studio-business-processes-managers">Copilot Studio for Business Processes</a>.</p>
`,
    author: 'Gennoor Tech',
    date: '2026-12-14',
    readTime: '11 min read',
    category: 'Microsoft AI',
    tags: ['Copilot Studio', 'Microsoft', 'AI Agents', 'AI Governance', 'Model Context Protocol', 'Power Platform', 'Agent Testing'],
    hashtags: ['#CopilotStudio', '#MicrosoftAI', '#AIGovernance', '#AIAgents', '#PowerPlatform'],
    coverColor: '#24312B',
    icon: '🛡️',
  }
