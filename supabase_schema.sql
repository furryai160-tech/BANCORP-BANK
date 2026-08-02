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
