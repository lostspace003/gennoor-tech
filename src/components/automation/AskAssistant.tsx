'use client'

/** Opens the assistant's window (src/components/GennoorCare), with a question already asked when one is given. */
export default function AskAssistant({ question, className, children }: { question?: string; className?: string; children: React.ReactNode }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new CustomEvent('gennoorcare:open', { detail: { question } }))}>{children}</button>
}
