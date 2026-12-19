import type { BlogPost } from '../index'

export const post: BlogPost = {
    slug: 'ab-620-exam-update-study-guide',
    title: 'Exam AB-620 Update Study Plan',
    excerpt: 'Learn what changed in Microsoft Exam AB-620, how the skills weighting moved, and why teams should use the current study guide.',
    tldr: 'Microsoft changed the skills measured for Exam AB-620, the exam for the Microsoft Certified: AI Agent Builder Associate credential, on December 18, 2026 and is updating the exam to the Microsoft Copilot harness. Anyone preparing now should use the current study guide, rebalance study time toward planning, configuration, testing, and management, remove dropped topics, and check older Standard harness materials carefully before relying on them.',
    keyTakeaways: [
      'Replace any older AB-620 outline with the current Microsoft study guide because the skills measured changed on December 18, 2026.',
      'Rebalance preparation time toward planning and configuring agent solutions and toward testing and managing agents because those sections now carry more weight.',
      'Remove study time for topics Microsoft dropped from measured skills, including configuring topics, connecting to enterprise knowledge sources, and integrating agents with Azure.',
      'Add focused preparation for newly listed skills such as creating and managing skills, configuring agent identity and behavior, and creating and configuring workflows.',
      'Check prerequisite knowledge before deep exam prep, especially Power Fx, Dataverse, adaptive cards, RAG, the Model Context Protocol, and the Agent2Agent protocol.',
      'Assume the live exam version on the test day is the version a learner will face, which matters for anyone sitting AB-620 on or after December 18, 2026.',
    ],
    faqs: [
      {
        question: 'What changed in Exam AB-620 on December 18, 2026?',
        answer: 'Microsoft says the skills measured for Exam AB-620 changed as of December 18, 2026. The updated outline shifts more weight toward planning and configuring agent solutions and toward testing and managing agents, while reducing the share for integrating and extending agents in Copilot Studio. Microsoft also says the exam is being updated to the Microsoft Copilot harness, so older study plans should be checked against the current guide before more preparation time is spent.',
      },
      {
        question: 'Which AB-620 topics were removed and which were added?',
        answer: 'Microsoft’s change log says several measured skills were removed, including configuring topics, connecting to enterprise knowledge sources, and integrating agents with Azure. It also says new measured skills were added, including creating and managing skills and configuring agent identity, instructions, and behavior. Another change is that creating and monitoring agent flows in Copilot Studio became creating and configuring workflows, which means older notes should be reviewed against the current wording.',
      },
      {
        question: 'Should learners still use the old Standard harness study content?',
        answer: 'Microsoft says the original self-paced content aligned to the Standard harness is still available on Microsoft Learn and ASN until the update is complete. That means older material can still help with background understanding. However, Microsoft does not explain how much overlap remains between those older study paths and the current skills outline, so the safest approach is to use the new study guide as the main checklist and treat older content as supporting material only.',
      },
      {
        question: 'What is the Microsoft Copilot harness in plain words?',
        answer: 'The Microsoft Copilot harness is the newer runtime environment for Copilot Studio agents. In plain terms, it is the operating setup that runs the agent and supports how it behaves in the platform. Microsoft says the exam is in the process of being updated to this harness. The older version is called the Standard harness, which is the previous runtime environment for Copilot Studio agents.',
      },
      {
        question: 'How should a manager update an AB-620 study plan now?',
        answer: 'Start by replacing any older exam outline with the current AB-620 study guide. Then remove time assigned to dropped topics, add time for new measured skills, and rebalance study hours based on the new weightings. Next, check whether the learner has the prerequisite knowledge Microsoft lists, including Power Fx, Dataverse, adaptive cards, RAG, the Model Context Protocol, and the Agent2Agent protocol. After that, use the current Microsoft course as the main training reference.',
      },
      {
        question: 'Which version of AB-620 will a learner get on exam day?',
        answer: 'Microsoft has said that a person takes whichever version of the exam is live on the day they sit it. That is especially important for anyone testing on or after December 18, 2026, because the skills measured changed on that date. Microsoft does not say in these pages whether booked appointments were automatically moved to the new version or required rescheduling, so teams should plan on the live version rule when finalising preparation.',
      },
    ],
    references: [
      { title: 'Study guide for Exam AB-620: Designing and Building Integrated AI Solutions in Copilot Studio', url: 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/ab-620', source: 'Microsoft Learn · November 25, 2026' },
      { title: 'Microsoft Certified: AI Agent Builder Associate - Certifications', url: 'https://learn.microsoft.com/en-us/credentials/certifications/ai-agent-builder-associate/', source: 'Microsoft Learn · December 2026' },
      { title: 'Course AB-620T00-A: Design and build integrated AI agent solutions in Copilot Studio - Training', url: 'https://learn.microsoft.com/en-us/training/courses/ab-620t00', source: 'Microsoft Learn · December 2026' },
      { title: 'AB-620 (Microsoft Certified: AI Agent Builder Associate) Examination – Syllabus Transition and Retake Eligibility', url: 'https://learn.microsoft.com/en-us/answers/questions/6095112/ab-620-microsoft-certified-ai-agent-builder-associ', source: 'Microsoft Q&A · December 7, 2026' },
      { title: 'Where can I find learning paths or study references for Exam AB-620 (Copilot Studio Beta)?', url: 'https://learn.microsoft.com/en-us/answers/questions/5941097/where-can-i-find-learning-paths-or-study-reference', source: 'Microsoft Q&A · 2026' },
      { title: 'Learning paths or modules are not yet available for AB-620', url: 'https://learn.microsoft.com/en-us/answers/questions/6038834/learning-paths-or-modules-are-not-yet-available-fo', source: 'Microsoft Q&A · 2026' },
    ],
    content: `
<p><em>By Gennoor Tech · December 19, 2026</em></p>
<p>Microsoft changed the skills measured for <strong>Exam AB-620</strong>, the exam for the Microsoft Certified: AI Agent Builder Associate credential, on December 18, 2026. If someone on your team is preparing for this exam, the safest move now is to switch to the new study guide and check the plan against it.</p>
<p>This matters because AB-620 is the exam for the <a href="https://learn.microsoft.com/en-us/credentials/certifications/ai-agent-builder-associate/" target="_blank" rel="noopener noreferrer">Microsoft Certified: AI Agent Builder Associate credential</a>. Microsoft also says the exam is being updated to the <strong>Microsoft Copilot harness</strong>, the runtime environment that runs Copilot Studio agents.</p>
<p>When certifications change faster than training plans do, teams can spend days on the wrong topics. AB-620 preparation now needs to reflect the current skills outline, the updated weighting, and the shift in exam focus.</p>

<h2>Who should use this guide</h2>
<p>This guide is for a manager, team lead, or learner who already planned AB-620 preparation and now needs to adjust it. It is most useful if the exam date is close, or if the study plan was built before December 18, 2026.</p>
<p>Microsoft says candidates for this certification are professional developers or advanced builders who build, extend, and integrate custom agents for enterprise-grade solutions. An <strong>AI agent</strong> is a program that carries out a task step by step with some independence.</p>
<p>If your team is newer to the topic, it helps to read <a href="/resources/blog/what-are-ai-agents-enterprise-guide">What Are AI Agents? A No-Nonsense Enterprise Guide</a> before planning a study schedule.</p>

<h2>What changed in AB-620</h2>
<p>The main fact is simple: <a href="https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/ab-620" target="_blank" rel="noopener noreferrer">Microsoft’s AB-620 study guide says the skills measured changed as of December 18, 2026</a>. That makes the current study guide the working outline for exam preparation.</p>
<p>The same guide says the exam is in the process of being updated to the <strong>Microsoft Copilot harness</strong>. A <strong>harness</strong> here means the runtime environment that executes Copilot Studio agents.</p>
<p>Microsoft also says the original self-paced content aligned to the <strong>Standard harness</strong>, the older runtime environment for Copilot Studio agents, is still available on Microsoft Learn and <strong>ASN</strong>, Microsoft’s partner training channel mentioned on the page, until the update is complete. But the course page no longer points learners to those older paths in the same way.</p>
<p>One detail matters for planning: the study guide page says it was last updated on November 25, 2026, even though it describes changes effective December 18, 2026. That means date labels on pages may not tell the full story by themselves. The skills-measured notice is the part to trust.</p>

<h2>Step 1: Replace the old outline</h2>
<p>Start by treating the current study guide as the source of truth. Do not rely on saved screenshots, old course notes, or a checklist built around the previous version.</p>
<p>Microsoft says the new weighting is:</p>
<ul>
  <li><strong>50 to 55 percent</strong> for planning and configuring agent solutions</li>
  <li><strong>20 to 25 percent</strong> for integrating and extending agents in Copilot Studio</li>
  <li><strong>25 to 30 percent</strong> for testing and managing agents</li>
</ul>
<p>This means more of the exam now sits in planning and configuration, and in testing and management. Microsoft says the share decreased for integrating and extending agents in Copilot Studio.</p>
<p>For a manager, the practical point is clear: if the old plan spent most of its time on building integrations, that balance now needs to change. Think of it like moving revision time from one section of a driving test to another after the test board changes the route.</p>

<h2>Step 2: Remove topics that dropped</h2>
<p>Next, cut study time for topics Microsoft says were removed from the measured skills. This avoids a common mistake after an exam update: keeping the old reading list and just adding more on top.</p>
<p><a href="https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/ab-620" target="_blank" rel="noopener noreferrer">Microsoft’s change log says</a> these were removed:</p>
<ul>
  <li>Configure topics</li>
  <li>Connect to enterprise knowledge sources</li>
  <li>Integrate agents with Azure</li>
</ul>
<p>That does not mean these areas have no value at work. It means they are no longer named as measured skills in the current AB-620 outline.</p>
<p>If your team already built training time around those items, reduce that time now. Keep only enough background study to support understanding of the remaining measured areas.</p>

<h2>Step 3: Add the new skills</h2>
<p>After removing dropped items, add the areas Microsoft says are now in scope. These are not side notes. They are part of the updated measured skills.</p>
<p><a href="https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/ab-620" target="_blank" rel="noopener noreferrer">Microsoft says</a> these were added or changed:</p>
<ul>
  <li>Create and manage skills</li>
  <li>Configure agent identity, instructions, and behavior</li>
  <li>Create and configure workflows</li>
</ul>
<p>This wording matters. “Identity, instructions, and behavior” points learners toward how an agent is set up and controlled, not just how it connects to other systems.</p>
<p>“Workflows” also deserves attention. A workflow is a set of steps the system follows to complete a task. If someone studied “agent flows” under the older wording, refresh that work against the new wording instead of assuming it is identical.</p>
<p>For teams working in Copilot Studio already, <a href="/resources/blog/copilot-studio-agent-flows-complete-guide">Copilot Studio Agent Flows: Build Enterprise AI Workflows Without Code</a> can help frame the workflow side in plain terms.</p>

<h2>Step 4: Check the prerequisite knowledge</h2>
<p>AB-620 is not just about one tool. Microsoft says candidates should know several related tools and concepts.</p>
<ul>
  <li><strong>Power Fx</strong>, Microsoft’s low-code formula language for apps and agents</li>
  <li><strong>Microsoft Dataverse</strong>, the data platform used in Microsoft Power Platform to store and manage business data</li>
  <li><strong>Microsoft Power Platform environments and components</strong>, the workspaces and building blocks used across Power Platform</li>
  <li><strong>Microsoft 365 Copilot</strong></li>
  <li><strong>Microsoft Foundry</strong>, Microsoft’s platform for building and managing AI solutions</li>
  <li><strong>Adaptive cards</strong>, small interactive user interface cards used in Microsoft products</li>
</ul>
<p>Microsoft also says candidates should have intermediate knowledge of generative AI concepts including models, orchestration, retrieval-augmented generation, the Model Context Protocol, and the Agent2Agent protocol. <strong>Retrieval-augmented generation</strong>, often shortened to <strong>RAG</strong>, is a way AI uses retrieved documents to answer better.</p>
<p>The <strong>Model Context Protocol</strong> is a standard for giving AI models tools and context. The <strong>Agent2Agent protocol</strong> is a standard for one AI agent to work with another.</p>
<p>For a manager, this is the checkpoint: if the learner is strong in Copilot Studio but weak in the surrounding Microsoft stack or these AI concepts, the plan needs foundation work first. Without that, later study tends to become memorising labels instead of understanding tasks.</p>
<p>A useful companion read here is <a href="/resources/blog/mcp-protocol-universal-ai-integration">MCP: The Universal Protocol Connecting AI to Your Enterprise Systems</a>.</p>

<h2>Step 5: Use the right Microsoft materials</h2>
<p>Once the outline is updated, rebuild the study list around the Microsoft pages that still match the exam. Start with the <a href="https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/ab-620" target="_blank" rel="noopener noreferrer">current AB-620 study guide</a> and the <a href="https://learn.microsoft.com/en-us/credentials/certifications/ai-agent-builder-associate/" target="_blank" rel="noopener noreferrer">certification page</a>.</p>
<p>Then review the Microsoft training course for AB-620.</p>
<p><a href="https://learn.microsoft.com/en-us/training/courses/ab-620t00" target="_blank" rel="noopener noreferrer">Microsoft says this course</a> prepares learners to implement production-ready Copilot Studio agents and multi-agent solutions with reasoning, workflow automation, and enterprise integration.</p>
<p>If your team is comparing older and newer Copilot Studio runtime changes, <a href="/resources/blog/microsoft-copilot-harness-runtime-control-platform-strategy">Microsoft Copilot Harness: Why Runtime Control Now Matters More Than the Model</a> gives the business context.</p>

<h2>Step 6: Watch the transition risks</h2>
<p>The main risk is simple: a learner studies the wrong version. A <a href="https://learn.microsoft.com/en-us/answers/questions/6095112/ab-620-microsoft-certified-ai-agent-builder-associ" target="_blank" rel="noopener noreferrer">Microsoft Q&amp;A answer dated December 7, 2026 says</a> the exam version a person takes is the version live on the day they sit the exam.</p>
<p>That matters for anyone testing on or after December 18, 2026. A booked date does not protect someone from a live exam update if Microsoft changes the version before the sitting date.</p>
<p>There are also things Microsoft has not said. Microsoft has not said exactly when the move to the Microsoft Copilot harness will be fully complete beyond saying it should be updated by December 18, 2026.</p>
<p>Microsoft does not publish on these pages whether question formats, exam length, or pricing changed with the December 18, 2026 update. Microsoft also does not say whether existing booked appointments were automatically moved to the new version or required rescheduling.</p>
<p>Another gap matters in practice: Microsoft does not explain how much overlap remains between the old Standard harness study paths and the new skills outline. So use older learning content carefully, like reusing a map after a road layout changed. Some roads still connect, but the route may not be the one the examiner now uses.</p>

<h2>How to check your new plan works</h2>
<p>Use this short checklist with the learner or the team lead:</p>
<ul>
  <li>Does the study plan start from the current AB-620 study guide, not an older outline?</li>
  <li>Have removed skills been cut from the weekly plan?</li>
  <li>Has more time been assigned to planning and configuring agent solutions?</li>
  <li>Has enough time been added for testing and managing agents?</li>
  <li>Do learners understand the new items on skills, identity, instructions, behavior, and workflows?</li>
  <li>Have prerequisite topics been checked, including Power Fx, Dataverse, Microsoft 365 Copilot, Foundry, and adaptive cards?</li>
  <li>Has the learner reviewed RAG, the Model Context Protocol, and the Agent2Agent protocol in plain terms?</li>
</ul>
<p><strong>Example:</strong> if someone had ten hours left before the exam and most of those hours were reserved for integration work, the plan now needs rebalancing. More of those hours should move to planning, configuration, testing, and management because those areas now make up more of the measured skills.</p>

<h2>What to do next week</h2>
<p>Ask one person to own the update. That person should compare the old plan with the current AB-620 guide, remove outdated topics, add the new measured skills, and confirm the exam date against the live version rule.</p>
<p>Then ask the learner to do one short readiness review: prerequisites and current Microsoft materials. This takes less time than recovering from a week spent on the wrong outline.</p>
<p>The short version is this: AB-620 changed on December 18, 2026, and teams should now prepare from the new study guide. The biggest adjustment is not just the harness update. It is the shift in emphasis toward planning, configuring, testing, and managing agents.</p>
<p>If your team needs a structured way to close those gaps, Gennoor Tech’s <a href="/services/training">training programs</a> can help build the core Copilot Studio and AI agent skills behind the exam update.</p>
`,
    author: 'Gennoor Tech',
    date: '2026-12-19',
    readTime: '8 min read',
    category: 'Microsoft AI',
    tags: ['Microsoft', 'Copilot Studio', 'AI Agents', 'Education', 'AI Planning', 'Agent Testing'],
    hashtags: ['#AB620', '#MicrosoftAI', '#CopilotStudio', '#AIAgents', '#CertificationPrep'],
    coverColor: '#2F2A1F',
    icon: '🎓',
  }
