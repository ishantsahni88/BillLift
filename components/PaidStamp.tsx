export function PaidStamp({ className = '' }: { className?: string }) {
  return (
    <span
      aria-label="Paid"
      className={`inline-block rotate-[-8deg] border-2 border-pay text-pay font-black tracking-widest text-xs px-2 py-0.5 rounded ${className}`}
    >
      PAID
    </span>
  )
}
