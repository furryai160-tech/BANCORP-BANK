/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js';
import { Order, WarrantyRequest, StaffPermissions } from '../types';

// Initialize Supabase Client
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey && supabaseUrl !== 'https://placeholder.supabase.co');

// Only create the client if configured, otherwise use a no-op stub
function createNoopSupabase() {
  const noop = new Proxy({}, {
    get: () => () => Promise.resolve({ data: null, error: null }),
  });
  return noop as any;
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : createNoopSupabase();

export interface AppUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  createdAt: string;
  isAdmin?: boolean;
  isDesigner?: boolean;
  role?: 'admin' | 'staff' | 'designer' | 'customer';
  permissions?: StaffPermissions;
}

/**
 * AUTHENTICATION HELPERS
 */
function getEmailFromPhoneOrEmail(input: string): string {
  const clean = input.trim();
  if (clean.includes('@')) {
    return clean;
  }
  const digits = clean.replace(/[^0-9]/g, '');
  return `${digits}@morbido.com`;
}

export async function signUpUser(emailOrPhone: string, password: string, name: string, phone: string): Promise<{ user: AppUser | null; error: string | null }> {
  const resolvedEmail = getEmailFromPhoneOrEmail(emailOrPhone);

  // Check local storage first for existing user (faster and more reliable)
  const mockUsers = JSON.parse(localStorage.getItem('morbido_users') || '[]');
  const alreadyExistsLocal = mockUsers.some((u: any) => u.email === resolvedEmail || u.phone === phone);
  if (alreadyExistsLocal) {
    return { user: null, error: 'رقم الموبايل أو البريد الإلكتروني مسجل بالفعل!' };
  }

  // Also check Supabase if configured
  if (isSupabaseConfigured) {
    try {
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .or(`email.eq.${resolvedEmail},phone.eq.${phone}`)
        .maybeSingle();

      if (existingUser) {
        return { user: null, error: 'رقم الموبايل أو البريد الإلكتروني مسجل بالفعل!' };
      }
    } catch (err) {
      console.warn('Supabase check existing user failed:', err);
    }
  }

  const newUser: AppUser = {
    id: 'usr_' + Math.random().toString(36).substring(2, 11),
    email: resolvedEmail,
    name,
    phone,
    createdAt: new Date().toISOString(),
  };

  // Try to save to Supabase but don't fail if it doesn't work
  if (isSupabaseConfigured) {
    try {
      const { error } = await supabase
        .from('users')
        .upsert([newUser], { onConflict: 'id' });

      if (error) {
        console.warn('Supabase signup warning:', error.message);
      }
    } catch (err) {
      console.warn('Supabase signup error:', err);
    }
  }

  // Always store locally for reliability
  mockUsers.push({ ...newUser, password });
  localStorage.setItem('morbido_users', JSON.stringify(mockUsers));
  localStorage.setItem('morbido_current_user', JSON.stringify(newUser));

  return { user: newUser, error: null };
}

export async function signInUser(emailOrPhone: string, password: string): Promise<{ user: AppUser | null; error: string | null }> {
  const cleanInput = emailOrPhone.trim();

  // Check Admin first
  const adminPhone = localStorage.getItem('morbido_admin_phone') || '01228495250';
  const adminPassword = localStorage.getItem('morbido_admin_password') || '01228495250';

  if (cleanInput === adminPhone && password === adminPassword) {
    const adminUser: AppUser = {
      id: 'admin_user',
      email: 'admin@morbido.com',
      name: 'مسؤول النظام (الأدمن)',
      phone: adminPhone,
      createdAt: new Date().toISOString(),
      isAdmin: true,
    };
    localStorage.setItem('morbido_current_user', JSON.stringify(adminUser));
    await saveUserProfileToSupabase(adminUser);
    return { user: adminUser, error: null };
  }

  // Check Designer second
  const designerPhone = localStorage.getItem('morbido_designer_phone') || '01069820990';
  const designerPassword = localStorage.getItem('morbido_designer_password') || '01069820990';

  if (cleanInput === designerPhone && password === designerPassword) {
    const designerUser: AppUser = {
      id: 'designer_user',
      email: 'designer@morbido.com',
      name: 'مصمم الموقع (Designer)',
      phone: designerPhone,
      createdAt: new Date().toISOString(),
      isDesigner: true,
    };
    localStorage.setItem('morbido_current_user', JSON.stringify(designerUser));
    await saveUserProfileToSupabase(designerUser);
    return { user: designerUser, error: null };
  }

  const resolvedEmail = getEmailFromPhoneOrEmail(emailOrPhone);

  const mockUsers = JSON.parse(localStorage.getItem('morbido_users') || '[]');
  const found = mockUsers.find((u: any) => 
    (u.email === resolvedEmail || u.phone === cleanInput) && u.password === password
  );

  if (found) {
    const appUser: AppUser = {
      id: found.id,
      email: found.email,
      name: found.name,
      phone: found.phone,
      createdAt: found.createdAt,
    };
    localStorage.setItem('morbido_current_user', JSON.stringify(appUser));
    return { user: appUser, error: null };
  }

  return { user: null, error: 'رقم الموبايل / البريد الإلكتروني أو كلمة المرور غير صحيحة!' };
}

export async function signOutUser(): Promise<void> {
  localStorage.removeItem('morbido_current_user');
}

export function getCurrentUserSync(): AppUser | null {
  const stored = localStorage.getItem('morbido_current_user');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (_) {
      return null;
    }
  }
  return null;
}

export async function saveUserProfileToSupabase(user: any) {
  try {
    if (!user || !user.id) return;
    const { error } = await supabase
      .from('users')
      .upsert({
        ...user,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
    if (error) console.warn("Supabase save user profile info:", error.message);
  } catch (err: any) {
    console.warn("Supabase save user profile error:", err.message);
  }
}

export async function getUserProfileFromSupabase(userId: string): Promise<any | null> {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    if (error) throw error;
    return data;
  } catch (err: any) {
    console.warn("Supabase get user profile info:", err.message);
    return null;
  }
}


/**
 * DATABASE CRUD HELPERS USING SUPABASE
 */

// --- Store Data generic helpers ---
async function getStoreData(id: string, retries = 3): Promise<any | null> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const { data, error } = await supabase.from('store_data').select('data').eq('id', id).maybeSingle();
      if (error) {
        console.warn(`Supabase getStoreData error for ${id} (attempt ${attempt}/${retries}):`, error.message);
      } else {
        return data?.data ?? null;
      }
    } catch (err: any) {
      console.warn(`Supabase getStoreData exception for ${id} (attempt ${attempt}/${retries}):`, err.message);
    }
    if (attempt < retries) {
      await new Promise(resolve => setTimeout(resolve, 800 * attempt));
    }
  }
  return null;
}

async function setStoreData(id: string, payload: any): Promise<{ ok: boolean; error?: string }> {
  try {
    const { error } = await supabase.from('store_data').upsert(
      { id, data: payload, updated_at: new Date().toISOString() },
      { onConflict: 'id' }
    );
    if (error) {
      console.error(`Supabase setStoreData error for ${id}:`, error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: any) {
    console.error(`Supabase setStoreData exception for ${id}:`, err.message);
    return { ok: false, error: err.message };
  }
}

// 1. Synchronize Products
export function subscribeToProducts(onProductsChange: (products: any[]) => void) {
  let cancelled = false;

  // Fetch initial (with retry built into getStoreData)
  const fetchInitial = async () => {
    const data = await getStoreData('products');
    if (!cancelled && data && Array.isArray(data.items)) {
      onProductsChange(data.items);
    }
  };
  fetchInitial();

  // Subscribe to changes
  const channel = supabase.channel('public:store_data:products')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.products' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.items) {
        onProductsChange((payload.new as any).data.items);
      }
    })
    .subscribe();

  return () => {
    cancelled = true;
    supabase.removeChannel(channel);
  };
}

export async function syncProductsToSupabase(products: any[]): Promise<boolean> {
  if (!isSupabaseConfigured) return true;
  try {
    const result = await setStoreData('products', { items: products });
    if (!result.ok) {
      console.warn("Supabase sync products failed:", result.error);
    }
    return result.ok;
  } catch (err: any) {
    console.warn("Supabase sync products info:", err.message);
    return false;
  }
}

// 2. Synchronize Site Phrases
export async function fetchSitePhrasesFromSupabase(): Promise<Record<string, string> | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const data = await getStoreData('phrases');
    if (data && data.phrases && typeof data.phrases === 'object') {
      return data.phrases as Record<string, string>;
    }
  } catch (err: any) {
    console.warn("Supabase fetch phrases info:", err.message);
  }
  return null;
}

export function subscribeToSitePhrases(onPhrasesChange: (phrases: Record<string, string>) => void) {
  // Fetch initial (retries if fails silently)
  let retryCount = 0;
  const fetchPhrases = async () => {
    try {
      const phrases = await fetchSitePhrasesFromSupabase();
      if (phrases && Object.keys(phrases).length > 0) {
        onPhrasesChange(phrases);
      }
    } catch (err: any) {
      retryCount++;
      if (retryCount < 3) {
        setTimeout(fetchPhrases, 1500);
      }
    }
  };
  fetchPhrases();

  // Subscribe to changes
  const channel = supabase.channel('public:store_data:phrases')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.phrases' }, payload => {
      if (payload.new && (payload.new as any).data?.phrases) {
        onPhrasesChange((payload.new as any).data.phrases);
      }
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export async function syncSitePhrasesToSupabase(phrases: Record<string, string>) {
  try {
    await setStoreData('phrases', { phrases });
  } catch (err: any) {
    console.warn("Supabase sync phrases info:", err.message);
  }
}

// 3. Synchronize Shipping Config
export function subscribeToShippingConfig(onShippingChange: (config: any) => void) {
  getStoreData('shipping').then(data => {
    if (data && data.config) onShippingChange(data.config);
  });

  const channel = supabase.channel('public:store_data:shipping')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.shipping' }, payload => {
      if (payload.new && (payload.new as any).data?.config) {
        onShippingChange((payload.new as any).data.config);
      }
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export async function syncShippingConfigToSupabase(config: any) {
  try {
    await setStoreData('shipping', { config });
  } catch (err: any) {
    console.warn("Supabase sync shipping info:", err.message);
  }
}

// 4. Synchronize Orders Real-time
export function subscribeToOrders(onOrdersChange: (orders: any[]) => void) {
  supabase.from('orders').select('*').order('created_at', { ascending: false }).then(({ data }) => {
    if (data) onOrdersChange(data);
  });

  const channel = supabase.channel('public:orders')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, async () => {
      const { data } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
      if (data) onOrdersChange(data);
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export async function saveOrderToDatabase(order: Order, paymentMethod: 'cod' | 'fawaiterk' = 'cod', paymentStatus: 'pending' | 'paid' = 'pending'): Promise<void> {
  try {
    const orderData = {
      id: order.id,
      customer_name: (order as any).customerName || (order as any).customer_name,
      phone: order.phone,
      city: order.city,
      address: order.address,
      items: order.items,
      total: order.total,
      status: order.status || 'pending',
      payment_method: paymentMethod,
      payment_status: paymentStatus,
    };
    await supabase.from('orders').upsert(orderData, { onConflict: 'id' });

    // Local storage cache
    const localOrders = JSON.parse(localStorage.getItem('morbido_orders') || '[]');
    const filteredOrders = localOrders.filter((item: any) => item.id !== order.id);
    filteredOrders.unshift({
      ...order,
      paymentMethod,
      paymentStatus,
      created_at: new Date().toISOString(),
    });
    localStorage.setItem('morbido_orders', JSON.stringify(filteredOrders));

  } catch (err) {
    console.error("Error saving order to Supabase:", err);
  }
}

export async function getOrdersFromDatabase(): Promise<any[]> {
  try {
    const { data } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
    if (data && data.length > 0) {
      const localOrders = JSON.parse(localStorage.getItem('morbido_orders') || '[]');

      return data.map(o => {
        const localOrder = localOrders.find((item: any) => item.id === o.id);

        const normalizedOrder = {
          id: o.id,
          customerName: o.customer_name,
          phone: o.phone,
          city: o.city,
          address: o.address,
          items: o.items,
          total: o.total,
          status: o.status || localOrder?.status || 'pending',
          paymentMethod: o.payment_method,
          paymentStatus: o.payment_status,
          createdAt: o.created_at ? new Date(o.created_at).toLocaleDateString('ar-EG') : '',
        };

        return normalizedOrder;
      });

      localStorage.setItem('morbido_orders', JSON.stringify(data.map(o => ({
        id: o.id,
        customerName: o.customer_name,
        phone: o.phone,
        city: o.city,
        address: o.address,
        items: o.items,
        total: o.total,
        status: o.status || 'pending',
        paymentMethod: o.payment_method,
        paymentStatus: o.payment_status,
        created_at: o.created_at,
      }))));
    }
  } catch (err) {
    console.error("Error fetching orders from Supabase:", err);
  }
  const local = JSON.parse(localStorage.getItem('morbido_orders') || '[]');
  return local.reverse();
}

export async function updateOrderStatusInSupabase(orderId: string, status: string) {
  try {
    const localOrders = JSON.parse(localStorage.getItem('morbido_orders') || '[]');
    const updatedLocal = localOrders.map((item: any) => item.id === orderId ? { ...item, status } : item);
    localStorage.setItem('morbido_orders', JSON.stringify(updatedLocal));

    const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);

    if (error) {
      console.warn('Supabase order status update failed, local cache preserved:', error.message);
    }
  } catch (err) {
    console.error("Error updating order status in Supabase:", err);
  }
}

// 5. Synchronize Warranty Requests Real-time
export function subscribeToWarranties(onWarrantiesChange: (warranties: any[]) => void) {
  supabase.from('warranties').select('*').order('created_at', { ascending: false }).then(({ data }) => {
    if (data) onWarrantiesChange(data);
  });

  const channel = supabase.channel('public:warranties')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'warranties' }, async () => {
      const { data } = await supabase.from('warranties').select('*').order('created_at', { ascending: false });
      if (data) onWarrantiesChange(data);
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export async function saveWarrantyToDatabase(warranty: WarrantyRequest): Promise<void> {
  try {
    const wData = {
      id: warranty.id,
      customer_name: warranty.customerName,
      phone: warranty.phone,
      product_type: warranty.productType,
      product_name: warranty.productName,
      serial_number: warranty.serialNumber,
      invoice_number: warranty.invoiceNumber,
      purchase_date: warranty.purchaseDate,
      notes: warranty.notes,
      status: warranty.status || 'pending',
    };
    await supabase.from('warranties').upsert(wData, { onConflict: 'id' });

    const local = JSON.parse(localStorage.getItem('morbido_warranties') || '[]');
    local.push(warranty);
    localStorage.setItem('morbido_warranties', JSON.stringify(local));
  } catch (err: any) {
    console.warn("Supabase save warranty info:", err.message);
  }
}

export async function getWarrantiesFromDatabase(): Promise<WarrantyRequest[]> {
  try {
    const { data } = await supabase.from('warranties').select('*').order('created_at', { ascending: false });
    if (data && data.length > 0) {
      return data.map(w => ({
        id: w.id,
        customerName: w.customer_name,
        phone: w.phone,
        productType: w.product_type,
        productName: w.product_name,
        serialNumber: w.serial_number,
        invoiceNumber: w.invoice_number,
        purchaseDate: w.purchase_date,
        notes: w.notes || '',
        status: w.status,
        createdAt: w.created_at ? new Date(w.created_at).toLocaleDateString('ar-EG') : '',
      }));
    }
  } catch (err: any) {
    console.warn("Supabase fetch warranties info:", err.message);
  }
  const local = JSON.parse(localStorage.getItem('morbido_warranties') || '[]');
  return local.reverse();
}

// 6. Synchronize Notifications Real-time
export function subscribeToNotifications(onNotifsChange: (notifs: any[]) => void) {
  supabase.from('notifications').select('*').order('timestamp', { ascending: false }).then(({ data }) => {
    if (data) onNotifsChange(data);
  });

  const channel = supabase.channel('public:notifications')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, async () => {
      const { data } = await supabase.from('notifications').select('*').order('timestamp', { ascending: false });
      if (data) onNotifsChange(data);
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export async function addNotificationToSupabase(notif: any) {
  try {
    await supabase.from('notifications').insert([{
      id: notif.id || 'notif_' + Date.now(),
      type: notif.type,
      message: notif.message,
      read: notif.read || false,
    }]);
  } catch (err: any) {
    console.warn("Supabase save notification info:", err.message);
  }
}

// 7. Synchronize Coupons
export function subscribeToCoupons(onCouponsChange: (coupons: any[]) => void) {
  getStoreData('coupons').then(data => {
    if (data && Array.isArray(data.items)) onCouponsChange(data.items);
  });

  const channel = supabase.channel('public:store_data:coupons')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.coupons' }, payload => {
      if (payload.new && (payload.new as any).data?.items) {
        onCouponsChange((payload.new as any).data.items);
      }
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export async function syncCouponsToSupabase(coupons: any[]) {
  try {
    await setStoreData('coupons', { items: coupons });
  } catch (err: any) {
    console.warn("Supabase sync coupons info:", err.message);
  }
}

// 8. Synchronize Custom Categories
export function subscribeToCategories(onCategoriesChange: (categories: any[]) => void) {
  getStoreData('categories').then(data => {
    if (data && Array.isArray(data.items)) onCategoriesChange(data.items);
  });

  const channel = supabase.channel('public:store_data:categories')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.categories' }, payload => {
      if (payload.new && (payload.new as any).data?.items) {
        onCategoriesChange((payload.new as any).data.items);
      }
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export async function syncCategoriesToSupabase(categories: any[]) {
  try {
    await setStoreData('categories', { items: categories });
  } catch (err: any) {
    console.warn("Supabase sync categories info:", err.message);
  }
}
