-- BillionaireSwipe Database Schema
-- Run this against your PostgreSQL database (Neon, Supabase, etc.)

CREATE TABLE IF NOT EXISTS bills (
  id TEXT PRIMARY KEY,
  bill_id TEXT UNIQUE NOT NULL,
  student_name TEXT NOT NULL,
  bill_type TEXT NOT NULL DEFAULT 'General Bill',
  amount NUMERIC(12,2) NOT NULL,
  amount_paid NUMERIC(12,2) DEFAULT 0,
  school TEXT,
  description TEXT NOT NULL,
  country TEXT DEFAULT 'CA',
  currency TEXT DEFAULT 'CAD',
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  evidence_url TEXT,
  evidence_ocr TEXT,
  owner_phone TEXT,
  owner_email TEXT,
  is_test BOOLEAN DEFAULT false,
  payer_name TEXT,
  payer_phone TEXT,
  payer_email TEXT,
  last_payment_amount NUMERIC(12,2),
  last_payment_at TIMESTAMPTZ,
  province TEXT,
  city TEXT,
  due_date TEXT,
  household_size INT,
  fundraiser_url TEXT,
  evidence_hash TEXT
);

CREATE INDEX IF NOT EXISTS idx_bills_status ON bills(status);
CREATE INDEX IF NOT EXISTS idx_bills_created ON bills(created_at DESC);

-- Idempotent migrations for databases created before Phase 0 (safe to re-run)
ALTER TABLE bills ADD COLUMN IF NOT EXISTS province TEXT;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS due_date TEXT;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS household_size INT;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS fundraiser_url TEXT;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS evidence_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_bills_province ON bills(province);
CREATE INDEX IF NOT EXISTS idx_bills_evidence_hash ON bills(evidence_hash);

-- Payments ledger (authoritative record of every contribution)
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  bill_id TEXT NOT NULL REFERENCES bills(id),
  donor_user_id TEXT,
  donor_email TEXT,
  donor_name TEXT,
  method TEXT NOT NULL DEFAULT 'manual' CHECK (method IN ('stripe', 'venmo', 'manual')),
  gross_cents INT NOT NULL DEFAULT 0,
  fee_cents INT NOT NULL DEFAULT 0,
  net_cents INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'counted' CHECK (status IN ('counted', 'pending', 'rejected')),
  stripe_session_id TEXT,
  cart_id TEXT,
  proof_url TEXT,
  confirm_deadline TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_bill ON payments(bill_id);
-- Webhook idempotency: one ledger row per (Stripe session, bill)
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_stripe_bill ON payments(stripe_session_id, bill_id);

-- Seed data (idempotent)
INSERT INTO bills (id, bill_id, student_name, bill_type, amount, amount_paid, school, description, country, currency, status, created_at, evidence_url, owner_phone, is_test)
VALUES
  -- School fees (3)
  ('bill-CA-100001', 'CA-100001', 'Maya Chen', 'School fees', 1500, 450, 'University of British Columbia', 'Outstanding semester tuition for level 300 Computer Science. Single mother trying to keep Maya in school.', 'CA', 'CAD', 'approved', '2026-10-28T14:22:00Z', 'https://billionaire-swipe.vercel.app/evidence/tuition1.pdf', '14165551234', false),
  ('bill-CA-100011', 'CA-100011', 'Daniel Osei', 'School fees', 2200, 0, 'McGill University', 'Second-year engineering tuition. Parents recently lost their jobs and cannot cover the remaining balance.', 'CA', 'CAD', 'approved', '2026-11-02T09:15:00Z', 'https://billionaire-swipe.vercel.app/evidence/school1.jpg', '15145558888', false),
  ('bill-CA-100012', 'CA-100012', 'Aisha Rahman', 'School fees', 980, 300, 'University of Toronto', 'Final semester fees for nursing program. Working part-time but still short on tuition.', 'CA', 'CAD', 'approved', '2026-11-03T11:30:00Z', 'https://billionaire-swipe.vercel.app/evidence/school2.pdf', '16045559999', false),

  -- Rent (3)
  ('bill-CA-100004', 'CA-100004', 'Noah Patel', 'Rent', 6000, 0, 'Vancouver Landlord', 'Quarterly rent due for a two-bedroom flat in Vancouver.', 'CA', 'CAD', 'approved', '2026-10-27T20:05:00Z', 'https://billionaire-swipe.vercel.app/evidence/lease1.pdf', '14165553456', false),
  ('bill-CA-100021', 'CA-100021', 'Grace Kim', 'Rent', 1800, 600, 'Toronto Property Mgmt', 'Monthly rent arrears for a basement apartment. Single mother with two children facing eviction.', 'CA', 'CAD', 'approved', '2026-11-04T08:00:00Z', 'https://billionaire-swipe.vercel.app/evidence/rent1.jpg', '14165557777', false),
  ('bill-CA-100022', 'CA-100022', 'Jamal Mohamed', 'Rent', 2400, 0, 'Calgary Rentals Inc', 'Two months behind on rent after workplace injury. Currently recovering and unable to work.', 'CA', 'CAD', 'pending', '2026-11-05T13:45:00Z', 'https://billionaire-swipe.vercel.app/evidence/rent2.png', '15145556666', false),

  -- Phone bill (3)
  ('bill-CA-100031', 'CA-100031', 'Chloe Martin', 'Phone bill', 280, 0, 'Rogers Wireless', 'Monthly phone bill overdue; line will be suspended affecting job search and family contact.', 'CA', 'CAD', 'approved', '2026-11-01T10:20:00Z', 'https://billionaire-swipe.vercel.app/evidence/phone1.jpg', '14165554444', false),
  ('bill-CA-100032', 'CA-100032', 'Marcus Johnson', 'Phone bill', 450, 100, 'Bell Mobility', 'Three months accumulated phone debt. Needs phone for remote work and emergency contact.', 'CA', 'CAD', 'approved', '2026-11-06T09:30:00Z', 'https://billionaire-swipe.vercel.app/evidence/phone2.pdf', '16045553333', false),
  ('bill-CA-100033', 'CA-100033', 'Priya Sharma', 'Phone bill', 320, 0, 'Telus Mobility', 'Phone cut off due to overdue bill. Single parent using phone for school communication and medical appointments.', 'CA', 'CAD', 'pending', '2026-11-07T14:00:00Z', 'https://billionaire-swipe.vercel.app/evidence/phone3.jpg', '15145552222', false),

  -- Electricity / Power (3)
  ('bill-CA-100002', 'CA-100002', 'Liam O''Brien', 'Electricity / Power', 850, 0, NULL, 'Monthly electricity bill overdue; household of four risking disconnection.', 'CA', 'CAD', 'pending', '2026-10-29T09:10:00Z', 'https://billionaire-swipe.vercel.app/evidence/ecg1.png', '15145559876', false),
  ('bill-CA-100041', 'CA-100041', 'Fatima Al-Rashid', 'Electricity / Power', 620, 150, 'Toronto Hydro', 'Hydro bill arrears for family apartment. Elderly parent has medical equipment requiring constant power.', 'CA', 'CAD', 'approved', '2026-11-03T16:15:00Z', 'https://billionaire-swipe.vercel.app/evidence/power1.pdf', '14165551111', false),
  ('bill-CA-100042', 'CA-100042', 'Carlos Mendez', 'Electricity / Power', 1100, 0, 'BC Hydro', 'Electricity cut off due to unpaid balance. Family of five including two young children in winter.', 'CA', 'CAD', 'pending', '2026-11-08T07:45:00Z', 'https://billionaire-swipe.vercel.app/evidence/power2.jpg', '16045550000', false),

  -- Water Bill (3)
  ('bill-CA-100005', 'CA-100005', 'Emma Wilson', 'Water Bill', 420, 0, NULL, 'Water utility arrears for a small tailoring shop in Montreal.', 'CA', 'CAD', 'rejected', '2026-10-26T12:00:00Z', NULL, '15145550123', false),
  ('bill-CA-100051', 'CA-100051', 'Kwame Asante', 'Water Bill', 380, 0, 'City of Ottawa Water', 'Water bill overdue for family home. Risk of water shutoff affecting children.', 'CA', 'CAD', 'approved', '2026-11-04T10:00:00Z', 'https://billionaire-swipe.vercel.app/evidence/water1.jpg', '14165559999', false),
  ('bill-CA-100052', 'CA-100052', 'Mei Lin Wong', 'Water Bill', 560, 200, 'EPCOR Utilities', 'Commercial water bill arrears for small restaurant business. Struggling after pandemic closures.', 'CA', 'CAD', 'approved', '2026-11-09T12:30:00Z', 'https://billionaire-swipe.vercel.app/evidence/water2.pdf', '16045558888', false),

  -- Medical Bill (3)
  ('bill-CA-100003', 'CA-100003', 'Sophie Dubois', 'Medical Bill', 3200, 3200, 'Toronto General Hospital', 'Emergency surgery bill cleared thanks to community support.', 'CA', 'CAD', 'paid', '2026-10-25T18:45:00Z', NULL, '16045551123', false),
  ('bill-CA-100008', 'CA-100008', 'Ava Taylor', 'Medical Bill', 1800, 500, 'Vancouver General Hospital', 'Follow-up treatment bill for chronic condition.', 'CA', 'CAD', 'approved', '2026-11-01T10:15:00Z', 'https://billionaire-swipe.vercel.app/evidence/med2.pdf', '16045552345', false),
  ('bill-CA-100061', 'CA-100061', 'Ibrahim Toure', 'Medical Bill', 2500, 800, 'Montreal General Hospital', 'Emergency appendectomy bill. Recently immigrated and still establishing residency for healthcare coverage.', 'CA', 'CAD', 'approved', '2026-11-05T15:20:00Z', 'https://billionaire-swipe.vercel.app/evidence/med1.jpg', '14165556666', false),
  ('bill-CA-100062', 'CA-100062', 'Lucia Santos', 'Medical Bill', 950, 0, 'Foothills Medical Centre', 'Prescription and physiotherapy costs for workplace injury recovery.', 'CA', 'CAD', 'pending', '2026-11-10T08:30:00Z', 'https://billionaire-swipe.vercel.app/evidence/med3.pdf', '15145555555', false),

  -- General Bill (3)
  ('bill-CA-100006', 'CA-100006', 'Olivia Smith', 'General Bill', 950, 200, 'Toronto Market Queens', 'Market stall inventory restock loan for dry goods.', 'CA', 'CAD', 'approved', '2026-10-30T07:30:00Z', 'https://billionaire-swipe.vercel.app/evidence/market1.jpg', '14165557890', false),
  ('bill-CA-100071', 'CA-100071', 'Ahmed Hassan', 'General Bill', 700, 0, 'City of Winnipeg', 'Property tax arrears for family home. Facing lien if unpaid by end of month.', 'CA', 'CAD', 'approved', '2026-11-06T11:00:00Z', 'https://billionaire-swipe.vercel.app/evidence/general1.jpg', '14165554444', false),
  ('bill-CA-100072', 'CA-100072', 'Isabella Rossi', 'General Bill', 1200, 400, 'Insurance Corp', 'Insurance premium arrears after job loss. Policy about to lapse leaving family uncovered.', 'CA', 'CAD', 'approved', '2026-11-11T09:45:00Z', 'https://billionaire-swipe.vercel.app/evidence/general2.pdf', '16045557777', false),

  -- Emergency (3)
  ('bill-CA-100007', 'CA-100007', 'Ethan Brown', 'Emergency', 2400, 0, NULL, 'Family medical emergency transport and initial treatment costs.', 'CA', 'CAD', 'pending', '2026-10-31T16:55:00Z', 'https://billionaire-swipe.vercel.app/evidence/emergency1.png', '15145551122', false),
  ('bill-CA-100081', 'CA-100081', 'Nadia Petrova', 'Emergency', 1800, 600, NULL, 'Emergency dental surgery after accident. No insurance coverage for procedure.', 'CA', 'CAD', 'approved', '2026-11-07T16:00:00Z', 'https://billionaire-swipe.vercel.app/evidence/emergency2.jpg', '14165553333', false),
  ('bill-CA-100082', 'CA-100082', 'Samuel Okafor', 'Emergency', 3500, 0, NULL, 'Emergency veterinary surgery for family pet after car accident. Children deeply attached to animal.', 'CA', 'CAD', 'pending', '2026-11-12T13:15:00Z', 'https://billionaire-swipe.vercel.app/evidence/emergency3.png', '15145550000', false),

  -- Miscellaneous (3)
  ('bill-CA-100091', 'CA-100091', 'Rosa Jimenez', 'Miscellaneous', 450, 0, 'City of Edmonton', 'Pawning shop redemption for essential work tools needed to maintain employment.', 'CA', 'CAD', 'approved', '2026-11-08T10:30:00Z', 'https://billionaire-swipe.vercel.app/evidence/misc1.jpg', '14165551111', false),
  ('bill-CA-100092', 'CA-100092', 'Kevin O''Neill', 'Miscellaneous', 680, 200, 'Canada Revenue Agency', 'Tax arrears payment plan installment to avoid wage garnishment.', 'CA', 'CAD', 'approved', '2026-11-09T14:45:00Z', 'https://billionaire-swipe.vercel.app/evidence/misc2.pdf', '16045559999', false),
  ('bill-CA-100093', 'CA-100093', 'Amina Diallo', 'Miscellaneous', 320, 0, 'Service Canada', 'Replacement of lost identification documents and certificates needed for employment.', 'CA', 'CAD', 'pending', '2026-11-13T09:00:00Z', 'https://billionaire-swipe.vercel.app/evidence/misc3.jpg', '15145552222', false)
ON CONFLICT (id) DO NOTHING;

-- Seed bill locations (idempotent; fills province/city on re-seed — the INSERT
-- above uses DO NOTHING, so existing rows need these UPDATEs to gain locations)
UPDATE bills SET province = 'BC', city = 'Vancouver' WHERE id = 'bill-CA-100001';
UPDATE bills SET province = 'QC', city = 'Montreal' WHERE id = 'bill-CA-100011';
UPDATE bills SET province = 'ON', city = 'Toronto' WHERE id = 'bill-CA-100012';
UPDATE bills SET province = 'BC', city = 'Vancouver' WHERE id = 'bill-CA-100004';
UPDATE bills SET province = 'ON', city = 'Toronto' WHERE id = 'bill-CA-100021';
UPDATE bills SET province = 'AB', city = 'Calgary' WHERE id = 'bill-CA-100022';
UPDATE bills SET province = 'ON', city = 'Ottawa' WHERE id = 'bill-CA-100031';
UPDATE bills SET province = 'QC', city = 'Montreal' WHERE id = 'bill-CA-100032';
UPDATE bills SET province = 'AB', city = 'Calgary' WHERE id = 'bill-CA-100033';
UPDATE bills SET province = 'NS', city = 'Halifax' WHERE id = 'bill-CA-100002';
UPDATE bills SET province = 'ON', city = 'Toronto' WHERE id = 'bill-CA-100041';
UPDATE bills SET province = 'BC', city = 'Vancouver' WHERE id = 'bill-CA-100042';
UPDATE bills SET province = 'QC', city = 'Montreal' WHERE id = 'bill-CA-100005';
UPDATE bills SET province = 'ON', city = 'Ottawa' WHERE id = 'bill-CA-100051';
UPDATE bills SET province = 'AB', city = 'Edmonton' WHERE id = 'bill-CA-100052';
UPDATE bills SET province = 'ON', city = 'Toronto' WHERE id = 'bill-CA-100003';
UPDATE bills SET province = 'BC', city = 'Vancouver' WHERE id = 'bill-CA-100008';
UPDATE bills SET province = 'QC', city = 'Montreal' WHERE id = 'bill-CA-100061';
UPDATE bills SET province = 'AB', city = 'Calgary' WHERE id = 'bill-CA-100062';
UPDATE bills SET province = 'ON', city = 'Toronto' WHERE id = 'bill-CA-100006';
UPDATE bills SET province = 'MB', city = 'Winnipeg' WHERE id = 'bill-CA-100071';
UPDATE bills SET province = 'NB', city = 'Moncton' WHERE id = 'bill-CA-100072';
UPDATE bills SET province = 'NL', city = 'St. John''s' WHERE id = 'bill-CA-100007';
UPDATE bills SET province = 'PE', city = 'Charlottetown' WHERE id = 'bill-CA-100081';
UPDATE bills SET province = 'YT', city = 'Whitehorse' WHERE id = 'bill-CA-100082';
UPDATE bills SET province = 'AB', city = 'Edmonton' WHERE id = 'bill-CA-100091';
UPDATE bills SET province = 'ON', city = 'Ottawa' WHERE id = 'bill-CA-100092';
UPDATE bills SET province = 'NT', city = 'Yellowknife' WHERE id = 'bill-CA-100093';