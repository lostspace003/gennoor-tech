// Which subscriptions the Azure costs page may read, and which budget it shows. Server only.
//
// AZURE_COST_SUBSCRIPTIONS   "id=Display name;id=Display name" (first is the default). When it is not set, the
//                            page reads AZURE_COST_SUBSCRIPTION_ID, else the Visual Studio Subscription.
// AZURE_COST_BUDGET_NAME     the budget to show (default budget-check-monthly), looked up on each subscription.
// AZURE_COST_CACHE_MINUTES   how long an answer is kept (default 60).

import { isSubscriptionId } from './query'

export interface SubscriptionChoice { id: string; name: string }

export const DEFAULT_SUBSCRIPTION: SubscriptionChoice = { id: '2f55ca6d-7f38-4220-919c-591a66eb1a2b', name: 'Visual Studio Subscription' }

/** Reads the list; entries that are not a subscription id are left out. */
export function parseSubscriptions(raw: string | undefined, fallbackId?: string): SubscriptionChoice[] {
  const out: SubscriptionChoice[] = []
  for (const part of (raw || '').split(/[;\n]/)) {
    const [idRaw, ...nameParts] = part.split('=')
    const id = (idRaw || '').trim().toLowerCase()
    if (!isSubscriptionId(id) || out.some(s => s.id === id)) continue
    const name = nameParts.join('=').trim().slice(0, 80) || id
    out.push({ id, name })
  }
  if (out.length) return out
  if (fallbackId && isSubscriptionId(fallbackId.trim())) {
    const id = fallbackId.trim().toLowerCase()
    return [{ id, name: id === DEFAULT_SUBSCRIPTION.id ? DEFAULT_SUBSCRIPTION.name : id }]
  }
  return [DEFAULT_SUBSCRIPTION]
}

export function subscriptions(): SubscriptionChoice[] {
  return parseSubscriptions(process.env.AZURE_COST_SUBSCRIPTIONS, process.env.AZURE_COST_SUBSCRIPTION_ID)
}

export function budgetName(): string {
  const n = (process.env.AZURE_COST_BUDGET_NAME || '').trim()
  return /^[\w.-]{1,63}$/.test(n) ? n : 'budget-check-monthly'
}

export function cacheMs(): number {
  const m = Number(process.env.AZURE_COST_CACHE_MINUTES || 60)
  return Math.min(24 * 60, Math.max(1, Number.isFinite(m) ? m : 60)) * 60 * 1000
}
