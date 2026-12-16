import BotFace from '@/components/GennoorCare/BotFace'

/** The start of a course chat: the assistant's face, large, and what it can be asked. */
export default function AskWelcome({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center pt-1">
      <BotFace who="bella" large className="w-28 h-28 ring-4 ring-primary-50 shadow-lg" />
      <p className="mt-3 text-[16px] font-semibold text-gray-900">{title}</p>
      <p className="mt-1 max-w-[34ch] text-[13px] leading-relaxed text-gray-600">{children}</p>
    </div>
  )
}
