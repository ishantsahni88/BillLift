// Central platform config. Money values are integer cents.
// Env-driven so fees/caps can change without a code deploy (Phase 3+).

function numEnv(name: string, fallback: number): number {
  const v = Number(process.env[name])
  return Number.isFinite(v) && v >= 0 ? v : fallback
}

/** Max bill amount donors can post against, in cents ($1,000 CAD). New posts only. */
export const MAX_BILL_CENTS = numEnv('MAX_BILL_CENTS', 1000_00)

/** Bills over this amount require identity verification of the holder. */
export const ID_THRESHOLD_CENTS = numEnv('ID_THRESHOLD_CENTS', 500_00)

/** Days the poster has to confirm a Venmo payment after proof upload. */
export const VENMO_CONFIRM_DAYS = numEnv('VENMO_CONFIRM_DAYS', 3)

/** Platform fee charged on top of the donor's gift (0 until Phase 3 decision). */
export const PLATFORM_FEE_PCT = numEnv('PLATFORM_FEE_PCT', 0)
export const PLATFORM_FEE_FLAT_CENTS = numEnv('PLATFORM_FEE_FLAT_CENTS', 0)

export const MAX_BILL_DOLLARS = MAX_BILL_CENTS / 100
