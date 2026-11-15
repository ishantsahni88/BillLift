-- BillLift Database Schema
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
  owner_phone TEXT,
  owner_email TEXT,
  is_test BOOLEAN DEFAULT false,
  payer_name TEXT,
  payer_phone TEXT,
  payer_email TEXT,
  last_payment_amount NUMERIC(12,2),
  last_payment_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bills_status ON bills(status);
CREATE INDEX IF NOT EXISTS idx_bills_created ON bills(created_at DESC);

-- Seed data (idempotent)
INSERT INTO bills (id, bill_id, student_name, bill_type, amount, amount_paid, school, description, country, currency, status, created_at, evidence_url, owner_phone, is_test)
VALUES
  ('bill-CA-100001', 'CA-100001', 'Maya Chen', 'School fees', 1500, 450, 'University of British Columbia', 'Outstanding semester tuition for level 300 Computer Science. Single mother trying to keep Maya in school.', 'CA', 'CAD', 'approved', '2026-10-28T14:22:00Z', 'https://billionaire-swipe.vercel.app/evidence/tuition1.pdf', '14165551234', false),
  ('bill-CA-100002', 'CA-100002', 'Liam O''Brien', 'Electricity / Power', 850, 0, NULL, 'Monthly electricity bill overdue; household of four risking disconnection.', 'CA', 'CAD', 'pending', '2026-10-29T09:10:00Z', 'https://billionaire-swipe.vercel.app/evidence/ecg1.png', '15145559876', false),
  ('bill-CA-100003', 'CA-100003', 'Sophie Dubois', 'Medical Bill', 3200, 3200, 'Toronto General Hospital', 'Emergency surgery bill cleared thanks to community support.', 'CA', 'CAD', 'paid', '2026-10-25T18:45:00Z', NULL, '16045551123', false),
  ('bill-CA-100004', 'CA-100004', 'Noah Patel', 'Rent', 6000, 0, 'Vancouver Landlord', 'Quarterly rent due for a two-bedroom flat in Vancouver.', 'CA', 'CAD', 'approved', '2026-10-27T20:05:00Z', 'https://billionaire-swipe.vercel.app/evidence/lease1.pdf', '14165553456', false),
  ('bill-CA-100005', 'CA-100005', 'Emma Wilson', 'Water Bill', 420, 0, NULL, 'Water utility arrears for a small tailoring shop in Montreal.', 'CA', 'CAD', 'rejected', '2026-10-26T12:00:00Z', NULL, '15145550123', false),
  ('bill-CA-100006', 'CA-100006', 'Olivia Smith', 'General Bill', 950, 200, 'Toronto Market Queens', 'Market stall inventory restock loan for dry goods.', 'CA', 'CAD', 'approved', '2026-10-30T07:30:00Z', 'https://billionaire-swipe.vercel.app/evidence/market1.jpg', '14165557890', false),
  ('bill-CA-100007', 'CA-100007', 'Ethan Brown', 'Emergency', 2400, 0, NULL, 'Family medical emergency transport and initial treatment costs.', 'CA', 'CAD', 'pending', '2026-10-31T16:55:00Z', 'https://billionaire-swipe.vercel.app/evidence/emergency1.png', '15145551122', false),
  ('bill-CA-100008', 'CA-100008', 'Ava Taylor', 'Medical Bill', 1800, 500, 'Vancouver General Hospital', 'Follow-up treatment bill for chronic condition.', 'CA', 'CAD', 'approved', '2026-11-01T10:15:00Z', 'https://billionaire-swipe.vercel.app/evidence/med2.pdf', '16045552345', false)
ON CONFLICT (id) DO NOTHING;