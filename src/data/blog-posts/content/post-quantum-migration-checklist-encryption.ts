import type { BlogPost } from '../index'

export const post: BlogPost = {
    slug: 'post-quantum-migration-checklist-encryption',
    title: 'Post-Quantum Migration Checklist After New Encryption Warnings',
    excerpt: 'New encryption warnings do not signal an immediate public crisis, but they do make post-quantum planning a current management task. Here is how to inventory exposure, question suppliers, and prioritize upgrades without needing deep technical knowledge.',
    tldr: 'New encryption warnings do not signal an immediate public crisis, but they do make post-quantum planning a current management task. Start with an inventory of where cryptography is used, prioritize internet-facing and hard-to-update systems, question suppliers about migration paths, and avoid purchases that create future hardware replacement risk.',
    keyTakeaways: [
      'Treat post-quantum migration as a current inventory, procurement, and supplier-risk task.',
      'Start by listing every system that uses cryptography for web traffic, private connections, identity, certificates, software signing, Wi‑Fi, and device trust.',
      'Prioritize internet-facing services, code-signing systems, identity platforms, and long-life hardware that may be costly or difficult to update later.',
      'Ask suppliers for support status, roadmap timing, migration paths for certificates and trust settings, and hardware update limits.',
      'Move TLS services to TLS 1.3 with approved profiles, enable post-quantum settings where vendors make them available, and otherwise use the strongest approved classical options.',
      'Do not wait for perfect public detail before reducing dependence on older cryptography.',
    ],
    faqs: [
      {
        question: 'What happened with OpenAI and Anthropic encryption research?',
        answer: 'Public agency statements said recent advances do not create an immediate and widespread threat to cryptography in use today. At the same time, they said migration to post-quantum cryptography should move faster. For managers, the practical point is simple: speed up planning.',
      },
      {
        question: 'Does this mean internet encryption is broken right now?',
        answer: 'No public statement says that ordinary internet encryption has suddenly failed across the board. U.S. agencies said recent advances do not create an immediate and widespread threat to cryptography in use today. At the same time, they said upgrades should move faster. The practical reading is that the risk direction has changed, even if the exact impact on everyday enterprise traffic is still not public.',
      },
      {
        question: 'What is post-quantum cryptography in plain English?',
        answer: 'Post-quantum cryptography is encryption designed to resist future attacks from quantum computers. Quantum computers are expected to be better at solving some of the mathematical problems that current encryption relies on. NIST, a U.S. standards agency, has already published post-quantum standards, and current public guidance still points organizations toward those standards.',
      },
      {
        question: 'What should a non-technical manager do first?',
        answer: 'Start with an inventory. Find where cryptography is used, who owns each system, which supplier controls it, and how hard it would be to change. Include websites, application programming interfaces, also called APIs, which let software systems exchange data, virtual private networks, also called VPNs, which create protected connections over the internet, IPsec, a common way to secure network traffic between systems, SSH access, a secure way administrators log in to systems remotely, certificates, identity systems, code signing, Wi‑Fi, and hardware with built-in trust features. This creates a practical list of assets, owners, contracts, and renewal dates.',
      },
      {
        question: 'Which systems should be prioritized for review?',
        answer: 'Start with systems that are exposed, central, or hard to replace. That usually means internet-facing TLS services, code-signing systems, identity and certificate platforms, and long-life devices with firmware signatures or roots of trust. TLS is the main protocol that encrypts website connections. Firmware signatures verify that device software is authentic, while a root of trust is the built-in security base a device relies on.',
      },
      {
        question: 'What questions should be asked of vendors and suppliers?',
        answer: 'Ask where each product uses cryptography for traffic, identity, certificates, software signing, or device security. Ask whether it supports NIST post-quantum standards today, whether TLS 1.3 is enabled, and whether post-quantum settings are available or planned. Also ask how certificates, cryptographic keys, trust stores, firmware signatures, and built-in hardware trust are handled, whether field updates are possible, and what support deadlines apply.',
      },
    ],
    references: [

    ],
    content: `
<p>New warnings on encryption research do not mean internet security has suddenly failed. They do mean managers should speed up planning for post-quantum cryptography. The immediate job is practical: find where encryption is used, identify systems that are hard to update, and ask suppliers how they will support the move.</p>

<p><strong>Cryptography</strong> means the mathematics used to keep data secret and to prove who sent it. <strong>Post-quantum cryptography</strong> means encryption designed to resist future attacks from quantum computers.</p>

<p>Public guidance says this is not an immediate and widespread threat to cryptography in use today. At the same time, public agencies have said upgrades should move faster.</p>

<p>For a business, the message is direct. Post-quantum migration is now a current management task. It is an inventory job, a procurement job, and a supplier-risk job. If your team stores customer data, signs software, runs websites, or depends on devices that stay in use for years, this is the right time to map exposure and reduce future replacement risk.</p>

<h2>What happened, in plain terms</h2>

<p>U.S. public agencies said recent advances do not create an immediate and widespread threat to cryptography in use today. At the same time, the agencies said upgrades should move faster.</p>

<p>That matters because this was not only a technical research discussion. Public guidance now points organizations toward faster migration to <strong>NIST</strong> post-quantum standards. <strong>NIST</strong> is the U.S. agency that sets many technical standards.</p>

<p>The management takeaway is simple. You do not need to know every detail of a mathematical weakness before acting. You do need to know where your organization relies on older encryption, which vendors control it, and which products may be difficult or expensive to change later.</p>

<h2>Why this is now a manager issue</h2>

<p>The main risk is not that every encrypted connection becomes readable overnight. The risk is that many organizations still do not know where cryptography is used across websites, applications, devices, software updates, and identity systems.</p>

<p>That gap creates three business problems.</p>

<ul>
  <li><strong>Planning risk:</strong> teams cannot prioritize upgrades if they do not know what they own.</li>
  <li><strong>Procurement risk:</strong> new purchases may lock in hardware or software that is expensive to replace later.</li>
  <li><strong>Supplier risk:</strong> vendors may not be ready, and customers often find that out too late.</li>
</ul>

<p>The NSA said owners, operators, and vendors of National Security Systems should immediately accelerate the move to post-quantum cryptography. Even if your business is outside that U.S. category, the planning logic still applies. Systems with a long life are the problem area. If they cannot be updated in the field, a future cryptography change can turn into a hardware replacement program.</p>

<p>That is why this topic belongs in management reviews now. It touches asset inventory, vendor management, contract language, architecture standards, and budget timing. It is not only a technical research issue.</p>

<h2>Your first checklist: find where cryptography is used</h2>

<p>The best first step is an inventory. Do not start with algorithm names. Start with systems, owners, vendors, and renewal dates.</p>

<p>A non-technical manager can run this as a structured review. Ask one question: where does the organization rely on encryption or digital proof of identity?</p>

<ul>
  <li><strong>Web traffic:</strong> public websites, customer portals, mobile app back ends, application programming interfaces, also called <strong>APIs</strong>, and partner connections. An API is the way software systems exchange data with each other.</li>
  <li><strong>Private network traffic:</strong> virtual private networks, also called <strong>VPNs</strong>, and site-to-site links between offices or cloud environments. A VPN is a protected connection over the internet. Also include <strong>IPsec</strong>, a common method for securing network traffic between systems, and <strong>SSH</strong>, a secure method administrators use to log in to systems and manage them remotely.</li>
  <li><strong>Identity systems:</strong> login platforms, single sign-on, smart cards, identity credentials, and <strong>PKI</strong>. PKI is the certificate system used to prove identities online.</li>
  <li><strong>Certificates:</strong> digital files that prove a website, service, device, or user is genuine.</li>
  <li><strong>Software signing:</strong> build pipelines, update services, installer signing, and app distribution systems. Software signing proves that an update or application really came from the expected publisher.</li>
  <li><strong>Devices and networks:</strong> Wi‑Fi, routers, firewalls, laptops, phones, printers, and any industrial, medical, or field device with built-in security checks.</li>
  <li><strong>Suppliers:</strong> cloud services, software-as-a-service products, network vendors, device makers, managed service providers, and outsourced development partners.</li>
</ul>

<p>A practical rule helps. If a system encrypts traffic, proves identity, signs software, or verifies updates, put it on the list.</p>

<p>This inventory should also record four simple details for each item:</p>

<ul>
  <li>Who owns it inside the business.</li>
  <li>Which supplier controls the technology.</li>
  <li>How the system is updated.</li>
  <li>When the contract, hardware, or support period ends.</li>
</ul>

<p>Without those basics, later planning becomes guesswork.</p>

<h2>Which systems need attention first</h2>

<p>Not every item has the same urgency. Start with the systems that are most exposed, most central to trust, or hardest to change.</p>

<ul>
  <li><strong>Internet-facing services</strong> using <strong>TLS</strong>, which is the standard security method that encrypts website and app connections.</li>
  <li><strong>Code-signing systems</strong> that prove your software and updates are authentic.</li>
  <li><strong>Identity and certificate platforms</strong> that many other systems depend on.</li>
  <li><strong>Long-life devices</strong> that may stay in service for years.</li>
  <li><strong>Embedded hardware</strong> with limited update options.</li>
</ul>

<p>Two technical ideas matter here because they affect cost later. A <strong>firmware signature</strong> is the cryptographic check that a device’s internal software is authentic. A <strong>root of trust</strong> is the built-in security base that the device relies on. If those parts were not designed with future migration in mind, the fix may require replacing hardware instead of sending a software update.</p>

<p>That is why procurement matters now as much as engineering. A purchase made this year can create a replacement project years later.</p>

<h2>What to ask suppliers now</h2>

<p>This is where managers can make progress quickly. A short supplier questionnaire will show who is prepared and who is not.</p>

<ul>
  <li>Where does your product use cryptography for traffic, identity, certificates, software signing, or device security?</li>
  <li>Do you support NIST post-quantum standards today, or is support on a published roadmap?</li>
  <li>For <strong>TLS</strong> services, do you support <strong>TLS 1.3</strong>? TLS 1.3 is the current version of TLS that many organizations are being told to prefer for secure connections.</li>
  <li>Do you support the approved <strong>profiles</strong> for TLS 1.3? A profile is a defined set of security choices and settings that an organization is expected to use.</li>
  <li>Are post-quantum settings available for those TLS services, and if so, how are they enabled?</li>
  <li>If post-quantum settings are not available yet, what are the strongest approved classical options you support today? Here, <strong>classical</strong> means current cryptography that is not post-quantum.</li>
  <li>How will you migrate <strong>certificates</strong>, the digital files that prove identity, <strong>cryptographic keys</strong>, the secret values used in encryption and signing, and <strong>trust stores</strong>, the lists of certificates and authorities that a system accepts as trusted?</li>
  <li>How are firmware signatures and roots of trust handled for hardware products?</li>
  <li>Can the product be updated in the field, or would hardware replacement be required?</li>
  <li>What dates matter for support, roadmap milestones, and end of life?</li>
  <li>What contract terms cover cryptography updates and standards changes?</li>
</ul>

<p>The NSA advisory says organizations should move TLS services to TLS 1.3 with approved profiles. It also says they should enable post-quantum settings where available. If those settings are not available, the fallback is to use the strongest approved classical options. That gives you a clear reference point for vendor discussions.</p>

<p>If a vendor cannot explain how its products handle TLS 1.3 profiles, post-quantum settings, certificates, software signing, device trust, and updates, that is a planning risk. It may not mean replacing the vendor immediately. It does mean raising the issue before the next renewal, expansion, or hardware purchase.</p>

<h2>What is known, and what is still unclear</h2>

<p>There is enough public information to justify action. There is not enough public information to map exact exposure for every business.</p>

<p>Public statements said there is no immediate and widespread threat to cryptography in use today. Public statements also said faster migration is now necessary. Those two facts can both be true at the same time.</p>

<p>For managers, uncertainty is not a reason to wait. It is a reason to reduce dependence on older cryptography, review hard-to-update systems, and stop buying products that have no clear migration path.</p>

<h2>A practical example for managers</h2>

<p>Consider a retailer with an e-commerce site, a third-party identity provider, signed point-of-sale updates, and store devices that remain in service for years. The management team does not need to understand the underlying mathematics to act well.</p>

<p>It can ask for a list of all services that use TLS. It can ask who owns each certificate. It can ask which systems sign software updates. It can identify every device that relies on built-in trust checks before it accepts new software.</p>

<p>Then it can ask each supplier four practical questions:</p>

<ul>
  <li>Do you support TLS 1.3 with approved profiles?</li>
  <li>Are post-quantum TLS settings available now, and how are they enabled?</li>
  <li>If not, what is your strongest approved classical option today?</li>
  <li>Can your hardware be updated in the field, or what would require replacement instead of an update?</li>
</ul>

<p>This gives the team a practical plan. The work becomes similar to renewal planning, disaster recovery preparation, or insurance review. You are identifying dependencies before they become urgent.</p>

<h2>Your next 30-day readiness plan</h2>

<p>Use the next month to create a simple working view of exposure and ownership.</p>

<ul>
  <li><strong>Name one owner.</strong> A senior person should coordinate post-quantum readiness across IT, security, procurement, and legal.</li>
  <li><strong>Build the inventory.</strong> Include websites, APIs, VPNs, IPsec, SSH access, PKI, certificates, code signing, Wi‑Fi, identity credentials, and device trust features.</li>
  <li><strong>Mark internet-facing and long-life assets.</strong> These usually need the earliest review.</li>
  <li><strong>Check TLS posture.</strong> Confirm where TLS 1.3 is in use, whether approved profiles are used, and where older versions remain.</li>
  <li><strong>Review certificate and signing systems.</strong> These are trust foundations for the rest of the business.</li>
  <li><strong>Question suppliers.</strong> Ask for support status, roadmap timing, post-quantum availability, and hardware update limits.</li>
  <li><strong>Pause risky purchases.</strong> Avoid buying devices or platforms with no clear path to future cryptography updates.</li>
  <li><strong>Update standards for new projects.</strong> Make post-quantum readiness part of architecture and procurement reviews.</li>
</ul>

<p>If your team has not done this kind of review before, keep it simple. You do not need a perfect technical map in week one. You need a ranked list of major systems, owners, suppliers, and likely problem areas.</p>

<h2>The practical next step</h2>

<p>Set up a short working session this week with IT, security, procurement, and any team that buys long-life devices. Ask for one output: a ranked list of where cryptography is used, who owns it, which suppliers control it, and which items would be hard to update.</p>

<p>That list is the basis for later decisions on budget, architecture, renewals, and vendor pressure. The organizations that handle this well will not be the ones that know the most mathematics. They will be the ones that know their environment, ask suppliers better questions, and make better buying decisions earlier.</p>

<p>For related guidance on planning security upgrades and vendor readiness, see <a href="/resources/blog/tls-migration-checklist">our TLS migration checklist</a> and <a href="/resources/blog/vendor-risk-security-questionnaire">our vendor security questionnaire guide</a>.</p>

<p>If your team needs a plain-language way to build that capability, Gennoor Tech’s <a href="/services/training">training programs</a> help managers and delivery teams turn security and AI changes into clear operating steps.</p>
`,
    author: 'Gennoor Tech',
    date: '2026-12-06',
    readTime: '9 min read',
    category: 'AI Security',
    tags: ['AI Security', 'Risk Management', 'Compliance', 'Enterprise Architecture', 'Vendor Risk Management', 'Cybersecurity Strategy'],
    hashtags: ['#PostQuantumCryptography', '#EncryptionRisk', '#CyberRiskManagement', '#VendorRisk', '#TLSMigration'],
    coverColor: '#1F3A2E',
    icon: '🔐',
  }
