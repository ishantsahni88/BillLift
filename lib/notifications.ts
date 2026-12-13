/**
 * Notification layer for BillionaireSwipe.
 *
 * Configuration:
 * - Set RESEND_API_KEY and NEXT_PUBLIC_APP_URL to enable email notifications.
 * - When RESEND_API_KEY is not set, notifications are silently no-op.
 *
 * Uses Resend's REST API via fetch — no SDK dependency.
 * Supports email notifications (SMS can be added via a Vercel messaging provider later).
 */

export const RESEND_API_KEY = process.env.RESEND_API_KEY
export const emailEnabled = Boolean(RESEND_API_KEY)

export interface EmailPayload {
  to: string
  subject: string
  html: string
}

export async function sendEmail({
  to,
  subject,
  html,
}: EmailPayload): Promise<{ ok: boolean; error?: string }> {
  if (!RESEND_API_KEY) {
    return { ok: false, error: 'RESEND_API_KEY not configured' }
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'BillionaireSwipe <notifications@billionaireswipe.vercel.app>',
      to,
      subject,
      html,
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    return { ok: false, error: err }
  }

  return { ok: true }
}

// Notify bill owner that their bill has received a contribution
export async function notifyContributionReceived(
  ownerEmail: string | null,
  bill: {
    studentName: string
    billId: string
    currency: string
    amountPaid: number
    amount: number
    billType: string
  },
  donorName: string | null,
  donorAmount: number
): Promise<{ ok: boolean }> {
  if (!ownerEmail || !emailEnabled) return { ok: false }

  const left = Math.max(0, Number(bill.amountPaid))
  const url = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}`

  const result = await sendEmail({
    to: ownerEmail,
    subject: `Someone helped clear your bill (${bill.billId})`,
    html: `
      <h2>Great news!</h2>
      <p>${donorName || 'Someone'} contributed <strong>${bill.currency} ${donorAmount}</strong> toward <strong>${bill.studentName}'s ${bill.billType}</strong> bill.</p>
      <p>Remaining balance: <strong>${bill.currency} ${Math.max(0, Number(bill.amount) - left)}</strong></p>
      <p>View your bill: ${url}/pay/${bill.billId}</p>
    `,
  })
  return { ok: result.ok }
}

// Notify bill owner that their bill was fully cleared (paid)
export async function notifyBillCleared(
  ownerEmail: string | null,
  bill: {
    studentName: string
    billId: string
    currency: string
    amount: number
    billType: string
  }
): Promise<{ ok: boolean }> {
  if (!ownerEmail || !emailEnabled) return { ok: false }

  const url = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}`

  const result = await sendEmail({
    to: ownerEmail,
    subject: `Your bill (${bill.billId}) is fully paid!`,
    html: `
      <h2>Your bill is cleared!</h2>
      <p>Good news — <strong>${bill.studentName}'s ${bill.billType}</strong> bill (${bill.billId}) has been fully funded: <strong>${bill.currency} ${bill.amount}</strong>.</p>
      <p>Thank you for using BillionaireSwipe. View details: ${url}/pay/${bill.billId}</p>
    `,
  })
  return { ok: result.ok }
}

// Notify bill owner that their bill was approved/rejected
export async function notifyBillStatusChanged(
  ownerEmail: string | null,
  studentName: string,
  billId: string,
  status: string
): Promise<{ ok: boolean }> {
  if (!ownerEmail || !emailEnabled) return { ok: false }

  const message =
    status === 'approved'
      ? 'Your bill has been approved and is now visible to donors.'
      : status === 'rejected'
        ? 'Unfortunately, your bill was not approved at this time.'
        : `Your bill status changed to: ${status}`

  const result = await sendEmail({
    to: ownerEmail,
    subject: `Your BillionaireSwipe bill (${billId}) ${status}`,
    html: `
      <h2>Update on your bill</h2>
      <p>Hello ${studentName},</p>
      <p>${message}</p>
      <p>Bill ID: ${billId}</p>
    `,
  })
  return { ok: result.ok }
}
