-- SwipeDebt Database Schema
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
  country TEXT DEFAULT 'GH',
  currency TEXT DEFAULT 'GHS',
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
  ('bill-GH-100001', 'GH-100001', 'Ama Mensah', 'School fees', 1500, 450, 'University of Ghana', 'Outstanding semester tuition for level 300 Computer Science. Single mother trying to keep Ama in school.', 'GH', 'GHS', 'approved', '2026-10-28T14:22:00Z', 'https://swipedebt.vercel.app/evidence/tuition1.pdf', '233551234567', false),
  ('bill-GH-100002', 'GH-100002', 'Kwame Boateng', 'ECG / Electricity', 850, 0, NULL, 'Monthly electricity bill overdue; household of four risking disconnection.', 'GH', 'GHS', 'pending', '2026-10-29T09:10:00Z', 'https://swipedebt.vercel.app/evidence/ecg1.png', '233244987654', false),
  ('bill-GH-100003', 'GH-100003', 'Abena Owusu', 'Medical Bill', 3200, 3200, 'Korle Bu Teaching Hospital', 'Emergency surgery bill cleared thanks to community support.', 'GH', 'GHS', 'paid', '2026-10-25T18:45:00Z', NULL, '233501112233', false),
  ('bill-GH-100004', 'GH-100004', 'Yaw Asante', 'Rent', 6000, 0, 'East Legon Landlord', 'Quarterly rent due for a two-bedroom flat in Accra.', 'GH', 'GHS', 'approved', '2026-10-27T20:05:00Z', 'https://swipedebt.vercel.app/evidence/lease1.pdf', '233553344556', false),
  ('bill-GH-100005', 'GH-100005', 'Esi Donkor', 'Water Bill', 420, 0, NULL, 'Water utility arrears for a small tailoring shop in Kumasi.', 'GH', 'GHS', 'rejected', '2026-10-26T12:00:00Z', NULL, '233200123456', false),
  ('bill-GH-100006', 'GH-100006', 'Freda Akoto', 'General Bill', 950, 200, 'Takoradi Market Queens', 'Market stall inventory restock loan for dry goods.', 'GH', 'GHS', 'approved', '2026-10-30T07:30:00Z', 'https://swipedebt.vercel.app/evidence/market1.jpg', '233556789012', false),
  ('bill-GH-100007', 'GH-100007', 'Kofi Mensah', 'Emergency', 2400, 0, NULL, 'Family medical emergency transport and initial treatment costs.', 'GH', 'GHS', 'pending', '2026-10-31T16:55:00Z', 'https://swipedebt.vercel.app/evidence/emergency1.png', '233244112233', false),
  ('bill-GH-100008', 'GH-100008', 'Naa Lamiley', 'Medical Bill', 1800, 500, 'Komfo Anokye Teaching Hospital', 'Follow-up treatment bill for chronic condition.', 'GH', 'GHS', 'approved', '2026-11-01T10:15:00Z', 'https://swipedebt.vercel.app/evidence/med2.pdf', '233502233445', false)
ON CONFLICT (id) DO NOTHING;