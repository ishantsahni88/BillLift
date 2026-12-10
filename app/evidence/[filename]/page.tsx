import Link from 'next/link'
import { readBills } from '@/lib/store'
import { formatMoney } from '@/lib/utils'
import { EvidenceActions } from '@/components/EvidenceActions'
import type { Bill } from '@/lib/types'

export const dynamic = 'force-dynamic'

const DOC_TITLE: Record<string, string> = {
  'School fees': 'Tuition Statement',
  'Rent': 'Rent Notice',
  'Electricity / Power': 'Electricity Bill',
  'Water Bill': 'Water Utility Bill',
  'Medical Bill': 'Medical Invoice',
  'General Bill': 'Statement of Account',
  'Emergency': 'Emergency Notice',
  'Phone bill': 'Phone Service Bill',
  'Miscellaneous': 'Statement of Account',
}

const ORG_SUFFIX: Record<string, string> = {
  'School fees': 'Student Accounts Office',
  'Rent': 'Property Management',
  'Electricity / Power': 'Utility Services',
  'Water Bill': 'Water & Sewerage',
  'Medical Bill': 'Billing Department',
  'General Bill': 'Accounts Receivable',
  'Emergency': 'Emergency Services',
  'Phone bill': 'Customer Billing',
  'Miscellaneous': 'Accounts Receivable',
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-CA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return iso
  }
}

export default async function EvidencePage({
  params,
}: {
  params: { filename: string }
}) {
  const { filename } = params
  const bills = (await readBills()) as Bill[]
  const bill = bills.find(b => b.evidenceUrl && b.evidenceUrl.includes(filename))

  if (!bill) {
    return (
      <main className="min-h-screen bg-background text-slate-900 flex items-center justify-center p-6">
        <div className="bg-surface rounded-[24px] border border-subtle p-8 max-w-md w-full text-center">
          <h1 className="text-xl font-black mb-2">Evidence not found</h1>
          <p className="text-sm text-slate-500 mb-6">
            This evidence document is no longer available.
          </p>
          <Link
            href="/"
            className="inline-block px-6 py-3 bg-primary text-white font-bold rounded-full"
          >
            Back to bills
          </Link>
        </div>
      </main>
    )
  }

  const title = DOC_TITLE[bill.billType] ?? 'Statement of Account'
  const org = bill.school || ORG_SUFFIX[bill.billType] || 'Accounts Office'
  const total = Number(bill.amount)
  const paid = Number(bill.amountPaid || 0)
  const due = Math.max(0, total - paid)
  const issued = formatDate(bill.createdAt)

  return (
    <main className="min-h-screen bg-[#0a0f1e] text-slate-900 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link
            href="/"
            className="text-sm text-slate-300 hover:text-white flex items-center gap-1"
          >
            &larr; Back to bills
          </Link>
          <span className="text-[11px] bg-pay/20 text-pay border border-pay/30 px-3 py-1 rounded-full font-bold">
            ✓ Verified Evidence
          </span>
        </div>

        {/* The actual bill document */}
        <div className="bg-white rounded-lg shadow-2xl overflow-hidden">
          {/* Letterhead */}
          <div className="border-b-2 border-slate-200 px-8 py-6 flex items-start justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                {ORG_SUFFIX[bill.billType] ?? 'Billing Department'}
              </div>
              <h1 className="text-2xl font-black text-slate-900 mt-1">{org}</h1>
              <div className="text-[11px] text-slate-500 mt-1">
                {bill.country} • {bill.currency}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                {title}
              </div>
              <div className="text-sm font-bold text-slate-700 mt-1">#{bill.billId}</div>
              <div className="text-[11px] text-slate-500">Issued: {issued}</div>
            </div>
          </div>

          {/* Bill to */}
          <div className="px-8 py-6 grid grid-cols-2 gap-6 border-b border-slate-100">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">
                Billed To
              </div>
              <div className="text-sm font-bold text-slate-900">{bill.studentName}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{bill.description}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">
                Account Status
              </div>
              <div
                className={`inline-block text-[11px] font-bold px-3 py-1 rounded-full ${
                  bill.status === 'paid'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                {bill.status === 'paid' ? 'PAID IN FULL' : 'OUTSTANDING'}
              </div>
            </div>
          </div>

          {/* Line items */}
          <div className="px-8 py-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-200">
                  <th className="text-left py-2 font-bold">Description</th>
                  <th className="text-right py-2 font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-100">
                  <td className="py-3 text-slate-700">{bill.description}</td>
                  <td className="py-3 text-right font-bold text-slate-900">
                    {formatMoney(total, bill.currency)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Totals */}
            <div className="mt-4 ml-auto max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Total billed</span>
                <span>{formatMoney(total, bill.currency)}</span>
              </div>
              <div className="flex justify-between text-green-600">
                <span>Payments received</span>
                <span>- {formatMoney(paid, bill.currency)}</span>
              </div>
              <div className="flex justify-between font-black text-slate-900 border-t border-slate-200 pt-2 text-base">
                <span>Balance due</span>
                <span>{formatMoney(due, bill.currency)}</span>
              </div>
            </div>
          </div>

          {/* Footer / stamp */}
          <div className="px-8 py-6 border-t border-slate-100 flex items-end justify-between">
            <div className="text-[10px] text-slate-400 leading-relaxed">
              This document was submitted by the account holder as proof of the
              outstanding balance. BillionaireSwipe has verified the submission.
              <br />
              Reference: {bill.billId} • {bill.country}
            </div>
            <div className="border-2 border-pay text-pay font-black text-xs px-4 py-2 rounded rotate-[-6deg] opacity-70">
              VERIFIED
            </div>
          </div>
        </div>

        <EvidenceActions evidenceUrl={bill.evidenceUrl ?? null} />

        <p className="text-center text-[11px] text-slate-500 mt-6">
          BillionaireSwipe • Evidence shown is the document provided by the person asking for help
        </p>
      </div>
    </main>
  )
}