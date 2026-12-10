# BillionaireSwipe — Manual Testing Steps

**App:** https://billionaire-swipe.vercel.app
**Local:** `npm run dev` → http://localhost:3000

## Before You Start

- [ ] Use a private/incognito browser window (clean localStorage)
- [ ] Do NOT upload real bills, real phone numbers, or real personal details
- [ ] No real money is charged in test mode — payments are simulated unless Stripe test keys are configured
- [ ] Note your device/browser (e.g. "Chrome Android", "Safari iPhone", "Edge Windows")

---

## 1. Homepage / Feed

1. Open `/`
2. **First visit:** "Welcome to BillionaireSwipe" onboarding overlay appears → tap **Get Started** → overlay closes and does not reappear on refresh
3. Header shows **BillionaireSwipe** + "One bill. One helping hand."
4. Footer shows: `BillionaireSwipe • Evidence verified • Test bills hidden • N approved bills`
5. You see category filter pills AND category cards (School fees, Rent, Electricity/Power, Water, Medical, General, Emergency, Phone, Miscellaneous) with count + remaining amount on each
6. Swipe deck shows approved bill cards (18 on production seed)

**Pass if:** No blank/stuck "Loading verified bills…" screen. Cards render with amount, remaining, progress bar, category.

## 2. Filters & Sort

1. Tap each category pill → feed shows only bills of that category; counts match the category card
2. Tap **All** → all bills return
3. Change sort option (e.g. remaining amount, newest, progress) → order changes accordingly, no duplicates, no crash
4. Pick a category with few bills → use the category card's own shortcut if present → same filtered result

**Pass if:** Filter + sort combine without emptying the deck unexpectedly; back-to-All restores everything.

## 3. Swipe Actions

1. **Swipe right / tap Help** on a card → bill opens for contribution (Step 5) or is marked helped
2. **Swipe left / tap Pass** → card is removed, next card appears
3. Swipe through the whole deck → end-of-deck / empty state message appears (no infinite loop, no crash)
4. Refresh the page → passed/swiped state persists (localStorage `swipedebt_*` keys)

**Pass if:** Gesture and button both work; state survives refresh.

## 4. View Evidence

1. On any bill card, tap **View Evidence**
2. Evidence viewer opens at `/evidence/<filename>.pdf` showing the actual bill document (biller, amount, reference, due date) submitted by the person asking for help
3. Tap **Download** → file downloads
4. Tap **Print** → print dialog opens; print preview shows only the evidence document (header/nav hidden if possible)
5. Tap back → returns to the same bill, feed position preserved

**Pass if:** Document matches the bill's amount/category; no 404/error; download + print work.

## 5. Contribute / Pay

1. Open a bill (swipe right or tap card) → `/pay/<id>`
2. Bill details match the card (name, amount, amount paid, remaining, progress)
3. Enter an amount **greater than remaining** → error / capped, cannot overpay
4. Enter `0` or negative or blank → validation error, no submission
5. Enter a valid partial amount (e.g. $25) + name/email → tap **Contribute**
6. **Expected:** Success pop-up: *"You have successfully paid $25.00 for this bill"* (`ClearedCelebration`)
7. Close pop-up → amount paid increased by $25, remaining decreased, progress bar updated
8. Repeat until remaining = $0 → bill shows as fully cleared / paid
9. If Stripe test mode is enabled: complete checkout with test card `4242 4242 4242 4242`, any future date/CVC → return to app → success pop-up shows the contributed amount (not $0)

**Pass if:** Pop-up amount == amount entered; totals update exactly; no double-count on refresh (Stripe return).

## 6. Post a Bill (`/post`)

1. Open `/post` → "Post your bill" form
2. Fill a **fake** bill: name, fake phone/email, category, amount, description
3. Upload a sample evidence image/PDF (or a photo of a sample bill for OCR)
4. OCR (image upload) extracts amount/name if available — correct it manually if wrong
5. Submit without required fields → inline validation errors, nothing submitted
6. Submit valid form → confirmation that bill was submitted for verification
7. Copy the returned reference/bill ID

**Pass if:** Pending bill does NOT appear on public feed yet; appears in Admin (Step 7).

## 7. Admin (`/admin`)

1. Open `/admin` → Admin Login ("Enter password to access BillionaireSwipe Admin")
2. Wrong password → error, still locked out
3. Correct password → dashboard: "Admin — BillionaireSwipe", totals (total • test hidden)
4. Find the bill from Step 6 → open its evidence (Step 4 checks apply)
5. **Approve** it → it now appears on homepage feed (`N approved bills` increases by 1)
6. Post a second fake bill → **Reject** it → it never appears on feed
7. Log out / clear cookie → `/admin` is locked again

**Pass if:** Approve/reject take effect immediately on the public feed; unauthorized access blocked.

## 8. Matches (`/matches`)

1. After contributing/swiping right in Step 3/5, open `/matches`
2. Helped bills are listed with amounts; totals match what you contributed

**Pass if:** Matches list == bills you helped, no missing/duplicate entries.

## 9. Negative / Edge Cases

- [ ] Directly open `/pay/<nonexistent-id>` → friendly not-found, no crash/stack trace
- [ ] Directly open `/evidence/does-not-exist.pdf` → friendly not-found
- [ ] Very large amount ($999,999) → rejected/capped with clear message
- [ ] Upload wrong file type (e.g. `.exe`, `.zip`) to `/post` → rejected with clear message
- [ ] Double-tap Contribute quickly → only one contribution recorded
- [ ] Slow network (DevTools offline throttling) → loading state, then graceful error/retry

## 10. Automated Checks (developer)

```bash
npx tsc --noEmit        # type check — must be clean
npx jest --maxWorkers=1 # 50 tests — all pass
npx next build          # production build — must succeed
```

---

## How to Report a Bug

```
Title: <page> — <what broke>
URL: <exact page URL>
Steps: 1... 2... 3...
Expected: ...
Actual: ... (screenshot/video attached)
Device/Browser: ...
Severity: blocker / major / minor
```

## Exit Criteria

- [ ] Steps 1–8 pass on desktop + one mobile device
- [ ] No blocker bugs open (pay popup amount, evidence viewer, feed rendering, approve flow)
- [ ] Automated checks (Step 10) green
