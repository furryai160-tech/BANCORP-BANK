-- Supabase Schema for Morbido E-Commerce
-- Run this in your Supabase SQL Editor

-- 1. Orders Table
CREATE TABLE orders (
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

-- 2. Warranties Table
CREATE TABLE warranties (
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

-- 3. Users Table (if using custom user table instead of Supabase Auth)
CREATE TABLE users (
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

-- 4. Store Data (Products, Phrases, Shipping, Categories, Coupons)
-- We will use a key-value store approach for flexibility since they were single documents in Firestore.
CREATE TABLE store_data (
  id TEXT PRIMARY KEY, -- e.g., 'products', 'phrases', 'shipping', 'categories', 'coupons'
  data JSONB,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 5. Notifications
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  type TEXT,
  message TEXT,
  read BOOLEAN DEFAULT false,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Initial inserts for store_data
INSERT INTO store_data (id, data) VALUES ('products', '{"items": []}'::jsonb);
INSERT INTO store_data (id, data) VALUES ('phrases', '{"phrases": {}}'::jsonb);
INSERT INTO store_data (id, data) VALUES ('shipping', '{"config": {}}'::jsonb);
INSERT INTO store_data (id, data) VALUES ('categories', '{"items": []}'::jsonb);
INSERT INTO store_data (id, data) VALUES ('coupons', '{"items": []}'::jsonb);

-- Enable Realtime for these tables
alter publication supabase_realtime add table orders;
alter publication supabase_realtime add table warranties;
alter publication supabase_realtime add table store_data;
alter publication supabase_realtime add table notifications;

-- ============================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================
-- IMPORTANT: Without these policies, Supabase blocks ALL reads/writes
-- via the anon key. This is why products uploaded by the admin appear
-- only locally and do NOT show for other visitors.

-- Enable RLS on all tables
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE warranties ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- store_data: Allow full public read/write.
-- This table stores public store content (products, phrases, shipping, categories, coupons).
CREATE POLICY "store_data_public_all"
  ON store_data FOR ALL
  USING (true)
  WITH CHECK (true);

-- orders: Allow public read/insert (customers can place orders).
-- Update allowed so admin dashboard can change order status.
CREATE POLICY "orders_public_select"
  ON orders FOR SELECT
  USING (true);

CREATE POLICY "orders_public_insert"
  ON orders FOR INSERT
  WITH CHECK (true);

CREATE POLICY "orders_public_update"
  ON orders FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "orders_public_delete"
  ON orders FOR DELETE
  USING (true);

-- warranties: Allow public read/insert (customers can register warranties).
CREATE POLICY "warranties_public_all"
  ON warranties FOR ALL
  USING (true)
  WITH CHECK (true);

-- users: Allow public read/insert/update so signup and profile updates work.
CREATE POLICY "users_public_select"
  ON users FOR SELECT
  USING (true);

CREATE POLICY "users_public_insert"
  ON users FOR INSERT
  WITH CHECK (true);

CREATE POLICY "users_public_update"
  ON users FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "users_public_delete"
  ON users FOR DELETE
  USING (true);

-- notifications: Allow public read/insert.
CREATE POLICY "notifications_public_all"
  ON notifications FOR ALL
  USING (true)
  WITH CHECK (true);