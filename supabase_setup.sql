-- ============================================================
-- MORBIDO E-COMMERCE — COMPLETE SUPABASE SETUP
-- ============================================================
-- Run this ENTIRE script in your Supabase SQL Editor.
-- It works on BOTH:
--   • A brand-new database (creates all tables)
--   • An existing database (skips existing tables, adds missing ones)
--
-- This fixes the issue where products uploaded by the admin
-- only appear for the admin and NOT for other visitors.
-- ============================================================

-- ============================================================
-- 1. CREATE TABLES (if they don't already exist)
-- ============================================================

-- 1.1 Orders Table
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_name TEXT,
  phone TEXT,
  city TEXT,
  address TEXT,
  items JSONB,
  total NUMERIC,
  status TEXT DEFAULT 'pending',
  payment_method TEXT DEFAULT 'cod',
  payment_status TEXT DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 1.2 Warranties Table
CREATE TABLE IF NOT EXISTS warranties (
  id TEXT PRIMARY KEY,
  customer_name TEXT,
  phone TEXT,
  product_type TEXT,
  product_name TEXT,
  serial_number TEXT,
  invoice_number TEXT,
  purchase_date TEXT,
  notes TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 1.3 Users Table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  name TEXT,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  is_admin BOOLEAN DEFAULT false,
  is_designer BOOLEAN DEFAULT false,
  role TEXT,
  permissions JSONB
);

-- 1.4 Store Data (Products, Phrases, Shipping, Categories, Coupons)
CREATE TABLE IF NOT EXISTS store_data (
  id TEXT PRIMARY KEY,
  data JSONB,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 1.5 Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  type TEXT,
  message TEXT,
  read BOOLEAN DEFAULT false,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- ============================================================
-- 2. INITIAL DATA (safe — won't overwrite existing rows)
-- ============================================================
INSERT INTO store_data (id, data) VALUES ('products', '{"items": []}'::jsonb)
  ON CONFLICT (id) DO NOTHING;
INSERT INTO store_data (id, data) VALUES ('phrases', '{"phrases": {}}'::jsonb)
  ON CONFLICT (id) DO NOTHING;
INSERT INTO store_data (id, data) VALUES ('shipping', '{"config": {}}'::jsonb)
  ON CONFLICT (id) DO NOTHING;
INSERT INTO store_data (id, data) VALUES ('categories', '{"items": []}'::jsonb)
  ON CONFLICT (id) DO NOTHING;
INSERT INTO store_data (id, data) VALUES ('coupons', '{"items": []}'::jsonb)
  ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- 3. ENABLE ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE warranties ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 4. RLS POLICIES
-- ============================================================

-- 4.1 store_data — full public access (products, phrases, shipping, categories, coupons)
DROP POLICY IF EXISTS "store_data_public_all" ON store_data;
CREATE POLICY "store_data_public_all"
  ON store_data FOR ALL
  USING (true)
  WITH CHECK (true);

-- 4.2 orders — public can create orders, admin can update status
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

-- 4.3 warranties — public can register and view warranties
DROP POLICY IF EXISTS "warranties_public_all" ON warranties;
CREATE POLICY "warranties_public_all"
  ON warranties FOR ALL
  USING (true)
  WITH CHECK (true);

-- 4.4 users — public can sign up and read/update profiles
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

-- 4.5 notifications — public can read and create
DROP POLICY IF EXISTS "notifications_public_all" ON notifications;
CREATE POLICY "notifications_public_all"
  ON notifications FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- 5. ENABLE REALTIME (so visitors get instant updates)
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'store_data'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE store_data;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'warranties'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE warranties;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
  END IF;
END $$;