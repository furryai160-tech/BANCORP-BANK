-- ============================================================
-- FIX: RLS Policies for Morbido E-Commerce
-- ============================================================
-- Run this script ONLY in the Supabase SQL Editor of your existing project.
-- DO NOT re-run supabase_schema.sql (it would fail because tables already exist).
--
-- What this fixes:
-- The products uploaded by the admin were saved to Supabase, but other
-- visitors could NOT read them because RLS policies were missing.
-- Without policies, Supabase denies ALL reads/writes via the anon key.
-- This script grants the necessary permissions so public visitors can
-- read store data, place orders, register warranties, etc.

-- ============================================================
-- 1. Enable Row Level Security on all tables
-- ============================================================
ALTER TABLE IF EXISTS orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS warranties ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS store_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 2. store_data — full public access (products, phrases, shipping, categories, coupons)
-- ============================================================
DROP POLICY IF EXISTS "store_data_public_all" ON store_data;
CREATE POLICY "store_data_public_all"
  ON store_data FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- 3. orders — public can create orders and admin can update status
-- ============================================================
DROP POLICY IF EXISTS "orders_public_select" ON orders;
CREATE POLICY "orders_public_select"
  ON orders FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "orders_public_insert" ON orders;
CREATE POLICY "orders_public_insert"
  ON orders FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "orders_public_update" ON orders;
CREATE POLICY "orders_public_update"
  ON orders FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "orders_public_delete" ON orders;
CREATE POLICY "orders_public_delete"
  ON orders FOR DELETE
  USING (true);

-- ============================================================
-- 4. warranties — public can register and view warranties
-- ============================================================
DROP POLICY IF EXISTS "warranties_public_all" ON warranties;
CREATE POLICY "warranties_public_all"
  ON warranties FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- 5. users — public can sign up and read/update profiles
-- ============================================================
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS password TEXT;
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS role TEXT;
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS permissions JSONB;

DROP POLICY IF EXISTS "users_public_select" ON users;
CREATE POLICY "users_public_select"
  ON users FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "users_public_insert" ON users;
CREATE POLICY "users_public_insert"
  ON users FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "users_public_update" ON users;
CREATE POLICY "users_public_update"
  ON users FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "users_public_delete" ON users;
CREATE POLICY "users_public_delete"
  ON users FOR DELETE
  USING (true);

-- ============================================================
-- 6. notifications — public can read and create
-- ============================================================
DROP POLICY IF EXISTS "notifications_public_all" ON notifications;
CREATE POLICY "notifications_public_all"
  ON notifications FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- 7. Verify Realtime is enabled for store_data
--    (so visitors get product updates instantly)
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'store_data'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE store_data;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'warranties'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE warranties;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
  END IF;
END $$;