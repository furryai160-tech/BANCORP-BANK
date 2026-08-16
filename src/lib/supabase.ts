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
  const cleanPhone = phone.trim();

  // Load existing users from Supabase store_data or local
  let currentUsersList: any[] = [];
  try {
    const dbData = await getStoreData('users_list');
    if (dbData && Array.isArray(dbData.items)) {
      currentUsersList = dbData.items;
    } else {
      currentUsersList = JSON.parse(localStorage.getItem('morbido_users') || '[]');
    }
  } catch (e) {
    currentUsersList = JSON.parse(localStorage.getItem('morbido_users') || '[]');
  }

  const alreadyExists = currentUsersList.some((u: any) => u.email === resolvedEmail || u.phone === cleanPhone);
  if (alreadyExists) {
    return { user: null, error: 'رقم الموبايل أو البريد الإلكتروني مسجل بالفعل!' };
  }

  const newUser: AppUser = {
    id: 'usr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    email: resolvedEmail,
    name: name.trim(),
    phone: cleanPhone,
    createdAt: new Date().toISOString(),
    role: 'customer',
    isAdmin: false,
    isDesigner: false,
  };

  const updatedUsers = [...currentUsersList, { ...newUser, password }];
  localStorage.setItem('morbido_users', JSON.stringify(updatedUsers));
  localStorage.setItem('morbido_current_user', JSON.stringify(newUser));

  // Sync to Supabase store_data AND users table so all devices can log in
  await syncUsersToSupabase(updatedUsers);
  await saveUserProfileToSupabase({ ...newUser, password });

  return { user: newUser, error: null };
}

export async function signInUser(emailOrPhone: string, password: string): Promise<{ user: AppUser | null; error: string | null }> {
  const cleanInput = emailOrPhone.trim();

  // 1. Fetch latest security credentials from Supabase store_data or local storage
  let adminPhone = localStorage.getItem('morbido_admin_phone') || '01228495250';
  let adminPassword = localStorage.getItem('morbido_admin_password') || '01228495250';
  let designerPhone = localStorage.getItem('morbido_designer_phone') || '01069820990';
  let designerPassword = localStorage.getItem('morbido_designer_password') || '01069820990';

  if (isSupabaseConfigured) {
    try {
      const secData = await getStoreData('security_credentials');
      if (secData) {
        if (secData.adminPhone) {
          adminPhone = secData.adminPhone;
          localStorage.setItem('morbido_admin_phone', adminPhone);
        }
        if (secData.adminPassword) {
          adminPassword = secData.adminPassword;
          localStorage.setItem('morbido_admin_password', adminPassword);
        }
        if (secData.designerPhone) {
          designerPhone = secData.designerPhone;
          localStorage.setItem('morbido_designer_phone', designerPhone);
        }
        if (secData.designerPassword) {
          designerPassword = secData.designerPassword;
          localStorage.setItem('morbido_designer_password', designerPassword);
        }
      }
    } catch (e) {
      console.warn("Failed to fetch latest security credentials:", e);
    }
  }

  // Check Admin first
  if (cleanInput === adminPhone && password === adminPassword) {
    const adminUser: AppUser = {
      id: 'admin_user',
      email: 'admin@morbido.com',
      name: 'مسؤول النظام (الأدمن)',
      phone: adminPhone,
      createdAt: new Date().toISOString(),
      role: 'admin',
      isAdmin: true,
      permissions: {
        canManageProducts: true,
        canManageOrders: true,
        canManageLabels: true,
        canManageCoupons: true,
        canManageWarranty: true,
        canManageUsers: true,
        canManagePhrases: true,
        canManageExcel: true,
      },
    };
    localStorage.setItem('morbido_current_user', JSON.stringify(adminUser));
    await saveUserProfileToSupabase(adminUser);
    return { user: adminUser, error: null };
  }

  // Check Designer second
  if (cleanInput === designerPhone && password === designerPassword) {
    const designerUser: AppUser = {
      id: 'designer_user',
      email: 'designer@morbido.com',
      name: 'مصمم الموقع (Designer)',
      phone: designerPhone,
      createdAt: new Date().toISOString(),
      role: 'designer',
      isDesigner: true,
    };
    localStorage.setItem('morbido_current_user', JSON.stringify(designerUser));
    await saveUserProfileToSupabase(designerUser);
    return { user: designerUser, error: null };
  }

  const resolvedEmail = getEmailFromPhoneOrEmail(emailOrPhone);

  // 2. Search local users list
  let mockUsers: any[] = JSON.parse(localStorage.getItem('morbido_users') || '[]');
  let found = mockUsers.find((u: any) => 
    (u.email === resolvedEmail || u.phone === cleanInput) && u.password === password
  );

  // 3. If not found locally (e.g. user created from another computer/phone), immediately query Supabase store_data
  if (!found) {
    try {
      const dbUsersData = await getStoreData('users_list');
      if (dbUsersData && Array.isArray(dbUsersData.items) && dbUsersData.items.length > 0) {
        mockUsers = dbUsersData.items;
        localStorage.setItem('morbido_users', JSON.stringify(mockUsers));
        found = mockUsers.find((u: any) => 
          (u.email === resolvedEmail || u.phone === cleanInput) && u.password === password
        );
      }
    } catch (e) {
      console.warn("Failed to fetch live users list from store_data:", e);
    }
  }

  if (found) {
    const isUserAdmin = Boolean(found.isAdmin || found.role === 'admin');
    const isUserDesigner = Boolean(found.isDesigner || found.role === 'designer');
    const userRole = found.role || (isUserAdmin ? 'admin' : isUserDesigner ? 'designer' : 'customer');
    const userPermissions: StaffPermissions | undefined = found.permissions || (userRole === 'staff' ? {
      canManageProducts: true,
      canManageOrders: true,
      canManageLabels: true,
      canManageCoupons: true,
      canManageWarranty: true,
      canManageUsers: false,
      canManagePhrases: false,
      canManageExcel: true,
    } : undefined);

    const appUser: AppUser = {
      id: found.id,
      email: found.email,
      name: found.name,
      phone: found.phone,
      createdAt: found.createdAt,
      role: userRole,
      isAdmin: isUserAdmin,
      isDesigner: isUserDesigner,
      permissions: userPermissions,
    };
    localStorage.setItem('morbido_current_user', JSON.stringify(appUser));
    await saveUserProfileToSupabase(appUser);
    return { user: appUser, error: null };
  }

  // 4. Check Supabase `users` table directly
  if (isSupabaseConfigured) {
    try {
      const { data: dbUser } = await supabase
        .from('users')
        .select('*')
        .or(`email.eq.${resolvedEmail},phone.eq.${cleanInput}`)
        .maybeSingle();

      if (dbUser && (!dbUser.password || dbUser.password === password)) {
        const isUserAdmin = Boolean(dbUser.is_admin || dbUser.isAdmin || dbUser.role === 'admin');
        const isUserDesigner = Boolean(dbUser.is_designer || dbUser.isDesigner || dbUser.role === 'designer');
        const userRole = dbUser.role || (isUserAdmin ? 'admin' : isUserDesigner ? 'designer' : 'customer');
        const userPermissions: StaffPermissions | undefined = dbUser.permissions || (userRole === 'staff' ? {
          canManageProducts: true,
          canManageOrders: true,
          canManageLabels: true,
          canManageCoupons: true,
          canManageWarranty: true,
          canManageUsers: false,
          canManagePhrases: false,
          canManageExcel: true,
        } : undefined);

        const appUser: AppUser = {
          id: dbUser.id,
          email: dbUser.email,
          name: dbUser.name,
          phone: dbUser.phone,
          createdAt: dbUser.created_at || new Date().toISOString(),
          role: userRole,
          isAdmin: isUserAdmin,
          isDesigner: isUserDesigner,
          permissions: userPermissions,
        };
        localStorage.setItem('morbido_current_user', JSON.stringify(appUser));
        return { user: appUser, error: null };
      }
    } catch (err) {
      console.warn('Supabase sign in check error:', err);
    }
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
    
    // Ensure valid ISO date string for PostgreSQL timestamp with time zone column
    let validCreatedAt = new Date().toISOString();
    if (user.createdAt && typeof user.createdAt === 'string') {
      const d = new Date(user.createdAt);
      if (!isNaN(d.getTime())) {
        validCreatedAt = d.toISOString();
      }
    }

    const payload: any = {
      id: String(user.id),
      email: user.email,
      name: user.name,
      phone: user.phone,
      is_admin: Boolean(user.isAdmin || user.role === 'admin'),
      is_designer: Boolean(user.isDesigner || user.role === 'designer'),
      role: user.role || (user.isAdmin ? 'admin' : user.isDesigner ? 'designer' : 'customer'),
      permissions: user.permissions || null,
      created_at: validCreatedAt
    };

    if (user.password) {
      payload.password = user.password;
    }

    const { error } = await supabase.from('users').upsert(payload, { onConflict: 'id' });

    if (error) {
      // If table doesn't have password column, retry without password
      if (error.message && error.message.includes('password')) {
        delete payload.password;
        await supabase.from('users').upsert(payload, { onConflict: 'id' });
      } else {
        console.warn("Supabase save user profile warning:", error.message);
      }
    }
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

// 9. Synchronize Users List Real-time
export function subscribeToUsers(onUsersChange: (users: any[]) => void) {
  let cancelled = false;
  getStoreData('users_list').then(data => {
    if (!cancelled && data && Array.isArray(data.items)) onUsersChange(data.items);
  });

  const channelId = `sub_users_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.users_list' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.items) {
        onUsersChange((payload.new as any).data.items);
      }
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
}

export async function syncUsersToSupabase(users: any[]) {
  try {
    await setStoreData('users_list', { items: users });
  } catch (err: any) {
    console.warn("Supabase sync users info:", err.message);
  }
}

export async function fetchUsersFromSupabase(): Promise<any[] | null> {
  try {
    const data = await getStoreData('users_list');
    if (data && Array.isArray(data.items)) {
      return data.items;
    }
  } catch (err: any) {
    console.warn("Supabase fetch users info:", err.message);
  }
  return null;
}

export async function fetchSecurityCredentialsFromSupabase(): Promise<{ adminPhone?: string; adminPassword?: string; designerPhone?: string; designerPassword?: string; botPassword?: string } | null> {
  try {
    const data = await getStoreData('security_credentials');
    if (data && typeof data === 'object') {
      return data;
    }
  } catch (err: any) {
    console.warn("Supabase fetch security credentials info:", err.message);
  }
  return null;
}

export async function syncSecurityCredentialsToSupabase(creds: { adminPhone?: string; adminPassword?: string; designerPhone?: string; designerPassword?: string; botPassword?: string }) {
  try {
    await setStoreData('security_credentials', creds);
  } catch (err: any) {
    console.warn("Supabase sync security credentials info:", err.message);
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

  const fetchInitial = async () => {
    const data = await getStoreData('products');
    if (!cancelled && data && Array.isArray(data.items)) {
      onProductsChange(data.items);
    }
  };
  fetchInitial();

  const channelId = `sub_products_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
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
  let cancelled = false;
  let retryCount = 0;
  const fetchPhrases = async () => {
    try {
      const phrases = await fetchSitePhrasesFromSupabase();
      if (!cancelled && phrases && Object.keys(phrases).length > 0) {
        onPhrasesChange(phrases);
      }
    } catch (err: any) {
      retryCount++;
      if (retryCount < 3 && !cancelled) {
        setTimeout(fetchPhrases, 1500);
      }
    }
  };
  fetchPhrases();

  const channelId = `sub_phrases_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.phrases' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.phrases) {
        onPhrasesChange((payload.new as any).data.phrases);
      }
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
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
  let cancelled = false;
  getStoreData('shipping').then(data => {
    if (!cancelled && data && data.config) onShippingChange(data.config);
  });

  const channelId = `sub_shipping_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.shipping' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.config) {
        onShippingChange((payload.new as any).data.config);
      }
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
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
  let cancelled = false;
  supabase.from('orders').select('*').order('created_at', { ascending: false }).then(({ data }) => {
    if (!cancelled && data) onOrdersChange(data);
  });

  const channelId = `sub_orders_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, async () => {
      const { data } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
      if (!cancelled && data) onOrdersChange(data);
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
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
  let cancelled = false;
  supabase.from('warranties').select('*').order('created_at', { ascending: false }).then(({ data }) => {
    if (!cancelled && data) onWarrantiesChange(data);
  });

  const channelId = `sub_warranties_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'warranties' }, async () => {
      const { data } = await supabase.from('warranties').select('*').order('created_at', { ascending: false });
      if (!cancelled && data) onWarrantiesChange(data);
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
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
  let cancelled = false;
  supabase.from('notifications').select('*').order('timestamp', { ascending: false }).then(({ data }) => {
    if (!cancelled && data) onNotifsChange(data);
  });

  const channelId = `sub_notifs_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, async () => {
      const { data } = await supabase.from('notifications').select('*').order('timestamp', { ascending: false });
      if (!cancelled && data) onNotifsChange(data);
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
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
  let cancelled = false;
  getStoreData('coupons').then(data => {
    if (!cancelled && data && Array.isArray(data.items)) onCouponsChange(data.items);
  });

  const channelId = `sub_coupons_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.coupons' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.items) {
        onCouponsChange((payload.new as any).data.items);
      }
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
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
  let cancelled = false;
  getStoreData('categories').then(data => {
    if (!cancelled && data && Array.isArray(data.items)) onCategoriesChange(data.items);
  });

  const channelId = `sub_categories_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.categories' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.items) {
        onCategoriesChange((payload.new as any).data.items);
      }
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
}

export async function syncCategoriesToSupabase(categories: any[]) {
  try {
    await setStoreData('categories', { items: categories });
  } catch (err: any) {
    console.warn("Supabase sync categories info:", err.message);
  }
}
