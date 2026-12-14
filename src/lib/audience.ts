/**
 * Who is a real learner, visitor or customer, and who is us (audit 2026-12-14, fix 2).
 *
 * Staff, the owner's own accounts and test accounts are left out of every figure about people: learners,
 * the Academy, certificates, payments, chatbot conversations and enquiries. The list is made in ONE place:
 *   - everyone who may sign in to the admin centre or the CRM (`CRM_USERS` in src/lib/crm/users.ts),
 *   - any address at our own domain (gennoor.com),
 *   - the addresses in the env var TEST_EMAILS (comma separated; an entry "@example.com" means a whole domain),
 *
 * Plain constants and one env read: it loads on the server and in the browser (where the env part is empty).
 */
import { CRM_USERS } from '@/lib/crm/users'

/** Our own domains: every address there is staff. */
const STAFF_DOMAINS = ['gennoor.com', 'gennoor.tech']

/**
 * Test accounts named in code. Kept empty on purpose: personal addresses do not belong in the repository.
 * The owner's and test accounts are listed in the app setting TEST_EMAILS instead (no merge needed to change it).
 */
const TEST_ACCOUNTS: string[] = []

/** Domains that are only ever tests. */
const TEST_DOMAINS = ['example.com', 'example.org', 'test.com']

const clean = (e: unknown) => String(e ?? '').trim().toLowerCase()

function envList(): string[] {
  try {
    const raw = typeof process !== 'undefined' ? process.env?.TEST_EMAILS || '' : ''
    return raw.split(/[,;\s]+/).map(clean).filter(Boolean)
  } catch {
    return []
  }
}

/** True for staff, the owner's own and test accounts: leave them out of figures about people. */
export function isStaffOrTest(email: unknown, extra: readonly string[] = envList()): boolean {
  const e = clean(email)
  if (!e || !e.includes('@')) return false
  const domain = e.slice(e.lastIndexOf('@') + 1)
  if (STAFF_DOMAINS.includes(domain) || TEST_DOMAINS.includes(domain)) return true
  if (CRM_USERS.includes(e) || TEST_ACCOUNTS.includes(e)) return true
  return extra.some(x => (x.startsWith('@') ? domain === x.slice(1) : x === e))
}

/** Keep only the rows of real people; `emailOf` reads the address from a row. */
export function realPeople<T>(rows: readonly T[], emailOf: (row: T) => unknown): T[] {
  const extra = envList()
  return rows.filter(r => !isStaffOrTest(emailOf(r), extra))
}

/** How many rows were left out as staff or test, for the note under a figure. */
export function staffOrTestCount<T>(rows: readonly T[], emailOf: (row: T) => unknown): number {
  const extra = envList()
  return rows.reduce((n, r) => n + (isStaffOrTest(emailOf(r), extra) ? 1 : 0), 0)
}
