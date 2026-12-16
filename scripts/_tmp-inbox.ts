import { readBlob } from '../src/lib/social/studio'
;(async () => {
  const s = JSON.parse((await readBlob('inbox/students.json'))!.toString('utf-8'))
  const n: Record<string, number> = {}; for (const i of s.items) n[`${i.source} ${i.status}`] = (n[`${i.source} ${i.status}`] || 0) + 1
  console.log(JSON.stringify({ checkedAt: s.checkedAt, udemy: s.udemy, n }))
})()
