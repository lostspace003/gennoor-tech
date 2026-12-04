// Takes the AI Weekend and "free" out of the partnership seeds (owner, 4 December 2026), with the same words the
// CRM uses on its stored copies (src/lib/crm/no-weekend.ts). Run once; running again changes nothing.
//   npx tsx scripts/clean-partnership-seeds.ts
import { readFileSync, writeFileSync } from 'fs'
import { withoutWeekend } from '../src/lib/crm/no-weekend'

const FILES = ['india-universities', 'mumbai-colleges', 'pune-colleges', 'government-skilling', 'mid-size-corporates'].map((n) => `src/data/partnerships/${n}.ts`)
for (const f of FILES) {
  const before = readFileSync(f, 'utf-8')
  const after = withoutWeekend(before)
  if (after !== before) writeFileSync(f, after)
  console.log(f, after === before ? 'unchanged' : 'cleaned', '| AI Weekend left:', (after.match(/AI Weekend/g) || []).length)
}
