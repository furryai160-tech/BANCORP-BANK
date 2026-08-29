/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js';
import { Order, WarrantyRequest, StaffPermissions, WebQRConfig, WebQRCashAccount } from '../types';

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

export async function fetchTelegramSettingsFromSupabase(): Promise<{ token?: string; chatId?: string; chatIds?: string[]; recipients?: any[] } | null> {
  try {
    const data = await getStoreData('telegram_settings');
    if (data && typeof data === 'object') {
      return data;
    }
  } catch (err: any) {
    console.warn("Supabase fetch telegram settings info:", err.message);
  }
  return null;
}

export async function syncTelegramSettingsToSupabase(settings: { token: string; chatId: string; chatIds?: string[]; recipients?: any[] }) {
  try {
    await setStoreData('telegram_settings', settings);
  } catch (err: any) {
    console.warn("Supabase sync telegram settings info:", err.message);
  }
}


/**
 * DATABASE CRUD HELPERS USING SUPABASE
 */

// --- Store Data generic helpers ---
export async function getStoreData(id: string, retries = 3): Promise<any | null> {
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

export async function setStoreData(id: string, payload: any): Promise<{ ok: boolean; error?: string }> {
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

export async function updateOrderStatusInSupabase(orderId: string, status: string, paymentStatus?: string) {
  try {
    const localOrders = JSON.parse(localStorage.getItem('morbido_orders') || '[]');
    const updatedLocal = localOrders.map((item: any) => {
      if (item.id === orderId) {
        return {
          ...item,
          status,
          ...(paymentStatus ? { paymentStatus, payment_status: paymentStatus } : {})
        };
      }
      return item;
    });
    localStorage.setItem('morbido_orders', JSON.stringify(updatedLocal));

    const updatePayload: any = { status };
    if (paymentStatus) {
      updatePayload.payment_status = paymentStatus;
    }

    const { error } = await supabase.from('orders').update(updatePayload).eq('id', orderId);

    if (error) {
      console.warn('Supabase order status update failed, local cache preserved:', error.message);
    }

    // Broadcast update across windows
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('morbido-orders-updated', { detail: { orderId, status, paymentStatus } }));
    }
  } catch (err) {
    console.error("Error updating order status in Supabase:", err);
  }
}

export async function updateOrderPaymentStatusInSupabase(orderId: string, paymentStatus: 'pending' | 'paid', orderStatus?: string) {
  try {
    const resolvedOrderStatus = orderStatus || (paymentStatus === 'paid' ? 'reviewing' : undefined);
    const localOrders = JSON.parse(localStorage.getItem('morbido_orders') || '[]');
    const updatedLocal = localOrders.map((item: any) => {
      if (item.id === orderId) {
        return {
          ...item,
          paymentStatus,
          payment_status: paymentStatus,
          ...(resolvedOrderStatus ? { status: resolvedOrderStatus } : {})
        };
      }
      return item;
    });
    localStorage.setItem('morbido_orders', JSON.stringify(updatedLocal));

    const updatePayload: any = { payment_status: paymentStatus };
    if (resolvedOrderStatus) {
      updatePayload.status = resolvedOrderStatus;
    }

    const { error } = await supabase.from('orders').update(updatePayload).eq('id', orderId);

    if (error) {
      console.warn('Supabase order payment status update failed, local cache preserved:', error.message);
    }

    // Dispatch broadcast event
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('morbido-orders-updated', { detail: { orderId, paymentStatus, orderStatus } }));
      try {
        const bc = new BroadcastChannel('morbido_orders_sync');
        bc.postMessage({ type: 'ORDER_PAYMENT_UPDATED', orderId, paymentStatus, orderStatus });
        bc.close();
      } catch (e) {}
    }
  } catch (err) {
    console.error("Error updating payment status in Supabase:", err);
  }
}

// 5. Synchronize Warranty Requests Real-time
export function normalizeWarranty(w: any): WarrantyRequest {
  if (!w || typeof w !== 'object') {
    return {
      id: 'FBW-' + Math.floor(100000 + Math.random() * 900000),
      customerName: '',
      phone: '',
      productType: 'مرتبة طبية',
      productName: '',
      serialNumber: '',
      invoiceNumber: '',
      purchaseDate: new Date().toISOString().split('T')[0],
      notes: '',
      status: 'approved',
      createdAt: new Date().toLocaleDateString('ar-EG'),
    };
  }

  let formattedDate = '';
  if (w.createdAt) {
    formattedDate = String(w.createdAt);
  } else if (w.created_at) {
    try {
      formattedDate = new Date(w.created_at).toLocaleDateString('ar-EG');
    } catch {
      formattedDate = String(w.created_at);
    }
  } else {
    formattedDate = new Date().toLocaleDateString('ar-EG');
  }

  return {
    id: String(w.id || 'FBW-' + Math.floor(100000 + Math.random() * 900000)),
    customerName: String(w.customerName || w.customer_name || '').trim(),
    phone: String(w.phone || '').trim(),
    productType: String(w.productType || w.product_type || 'مرتبة طبية').trim(),
    productName: String(w.productName || w.product_name || '').trim(),
    serialNumber: String(w.serialNumber || w.serial_number || '').trim(),
    invoiceNumber: String(w.invoiceNumber || w.invoice_number || '').trim(),
    purchaseDate: String(w.purchaseDate || w.purchase_date || '').trim(),
    notes: String(w.notes || '').trim(),
    status: (w.status as any) || 'approved',
    createdAt: formattedDate,
  };
}

export function subscribeToWarranties(onWarrantiesChange: (warranties: WarrantyRequest[]) => void) {
  let cancelled = false;

  const refreshWarranties = async () => {
    if (cancelled) return;
    const list = await getWarrantiesFromDatabase();
    if (!cancelled && list) {
      onWarrantiesChange(list);
    }
  };

  // Initial fetch
  refreshWarranties();

  // Listen to Postgres changes on 'warranties' table and 'store_data' table
  const channelId = `sub_warranties_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'warranties' }, () => {
      refreshWarranties();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.warranties' }, () => {
      refreshWarranties();
    })
    .subscribe();

  // Cross-tab BroadcastChannel listener
  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel('morbido_warranties_channel');
      bc.onmessage = () => {
        refreshWarranties();
      };
    } catch (e) {
      // ignore
    }
  }

  // Window event listener
  const handleLocalUpdate = () => {
    refreshWarranties();
  };
  window.addEventListener('morbido-warranty-updated', handleLocalUpdate);
  window.addEventListener('storage', (e) => {
    if (e.key === 'morbido_warranties') {
      refreshWarranties();
    }
  });

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
    if (bc) bc.close();
    window.removeEventListener('morbido-warranty-updated', handleLocalUpdate);
  };
}

export async function saveWarrantyToDatabase(warranty: WarrantyRequest): Promise<void> {
  const norm = normalizeWarranty(warranty);

  // 1. Update localStorage immediately for instantaneous response
  try {
    const local = JSON.parse(localStorage.getItem('morbido_warranties') || '[]');
    const filtered = local.filter((item: any) => item.id !== norm.id);
    filtered.unshift(norm);
    localStorage.setItem('morbido_warranties', JSON.stringify(filtered));
  } catch (err) {
    console.error('Error updating local warranties:', err);
  }

  // 2. Broadcast immediately to any open tabs/windows
  try {
    window.dispatchEvent(new CustomEvent('morbido-warranty-updated', { detail: norm }));
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('morbido_warranties_channel');
      bc.postMessage({ type: 'NEW_WARRANTY', warranty: norm });
      setTimeout(() => bc.close(), 1000);
    }
  } catch (e) {
    // ignore
  }

  // 3. Upsert to Supabase 'warranties' table
  try {
    const wData = {
      id: norm.id,
      customer_name: norm.customerName,
      phone: norm.phone,
      product_type: norm.productType,
      product_name: norm.productName,
      serial_number: norm.serialNumber,
      invoice_number: norm.invoiceNumber,
      purchase_date: norm.purchaseDate,
      notes: norm.notes,
      status: norm.status || 'approved',
    };
    await supabase.from('warranties').upsert(wData, { onConflict: 'id' });
  } catch (err: any) {
    console.warn("Supabase save warranty to table info:", err.message);
  }

  // 4. Also sync to store_data('warranties') as a cloud JSON backup
  try {
    const currentStore = await getStoreData('warranties');
    const items: any[] = Array.isArray(currentStore?.items) ? currentStore.items : [];
    const filtered = items.filter((item: any) => item.id !== norm.id);
    filtered.unshift(norm);
    await setStoreData('warranties', { items: filtered.slice(0, 500) });
  } catch (err: any) {
    console.warn("Supabase backup sync warranty to store_data info:", err.message);
  }
}

export async function getWarrantiesFromDatabase(): Promise<WarrantyRequest[]> {
  const warrantiesMap = new Map<string, WarrantyRequest>();

  // 1. Try fetching from Supabase 'warranties' table
  try {
    const { data, error } = await supabase.from('warranties').select('*').order('created_at', { ascending: false });
    if (!error && data && data.length > 0) {
      data.forEach(item => {
        const norm = normalizeWarranty(item);
        if (norm.id) warrantiesMap.set(norm.id, norm);
      });
    }
  } catch (err: any) {
    console.warn("Supabase fetch warranties table info:", err.message);
  }

  // 2. Try fetching from multiple store_data cloud backup keys
  const storeKeys = ['warranties', 'warranty_requests', 'warranty'];
  for (const sk of storeKeys) {
    try {
      const storeData = await getStoreData(sk);
      if (storeData && Array.isArray(storeData.items)) {
        storeData.items.forEach((item: any) => {
          const norm = normalizeWarranty(item);
          if (norm.id && !warrantiesMap.has(norm.id)) {
            warrantiesMap.set(norm.id, norm);
          }
        });
      } else if (Array.isArray(storeData)) {
        storeData.forEach((item: any) => {
          const norm = normalizeWarranty(item);
          if (norm.id && !warrantiesMap.has(norm.id)) {
            warrantiesMap.set(norm.id, norm);
          }
        });
      }
    } catch (err: any) {
      // ignore
    }
  }

  // 3. Fallback / Merge with multiple localStorage keys
  const storageKeys = ['morbido_warranties', 'warranties', 'morbido_warranty', 'warranty_requests', 'morbido_warranty_requests'];
  for (const k of storageKeys) {
    try {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.items) ? parsed.items : []);
        list.forEach((item: any) => {
          const norm = normalizeWarranty(item);
          if (norm.id && !warrantiesMap.has(norm.id)) {
            warrantiesMap.set(norm.id, norm);
          }
        });
      }
    } catch (e) {
      // ignore
    }
  }

  return Array.from(warrantiesMap.values());
}

export async function syncWarrantiesFromOrders(orders: any[]): Promise<number> {
  const existingWarranties = await getWarrantiesFromDatabase();
  const existingInvoiceSet = new Set(existingWarranties.map(w => String(w.invoiceNumber).replace(/^INV-/, '')));
  let addedCount = 0;

  for (const order of orders) {
    const rawInv = String(order.id).replace(/^INV-/, '');
    if (existingInvoiceSet.has(rawInv)) continue;

    const items = order.items || [];
    if (items.length === 0) continue;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const prodName = item.product?.name || item.name || 'مرتبة طبية موربيدو';
      const sizeStr = item.selectedSize ? ` - مقاس ${item.selectedSize}` : '';
      const serialStr = item.product?.serialNumber || `MRB-${order.id}-${i + 1}`;
      
      const newW: WarrantyRequest = {
        id: 'FBW-' + Math.floor(100000 + Math.random() * 900000),
        customerName: order.customerName || order.customer_name || 'عميل موربيدو',
        phone: order.phone || '',
        productType: 'مرتبة طبية',
        productName: `${prodName}${sizeStr}`,
        serialNumber: serialStr,
        invoiceNumber: `INV-${order.id}`,
        purchaseDate: order.createdAt || (order.created_at ? new Date(order.created_at).toLocaleDateString('ar-EG') : new Date().toLocaleDateString('ar-EG')),
        notes: `تم التوليد تلقائياً من الطلب #${order.id}`,
        status: 'approved',
        createdAt: order.createdAt || new Date().toLocaleDateString('ar-EG'),
      };

      await saveWarrantyToDatabase(newW);
      addedCount++;
    }
  }

  return addedCount;
}

export async function deleteWarrantyFromDatabase(warrantyId: string): Promise<void> {
  // 1. Update localStorage
  try {
    const local = JSON.parse(localStorage.getItem('morbido_warranties') || '[]');
    const filtered = local.filter((item: any) => item.id !== warrantyId);
    localStorage.setItem('morbido_warranties', JSON.stringify(filtered));
  } catch (err) {
    console.error('Error updating local warranties:', err);
  }

  // 2. Delete from Supabase table
  try {
    await supabase.from('warranties').delete().eq('id', warrantyId);
  } catch (err: any) {
    console.warn("Supabase delete warranty table info:", err.message);
  }

  // 3. Delete from store_data('warranties')
  try {
    const currentStore = await getStoreData('warranties');
    if (currentStore && Array.isArray(currentStore.items)) {
      const filtered = currentStore.items.filter((item: any) => item.id !== warrantyId);
      await setStoreData('warranties', { items: filtered });
    }
  } catch (err: any) {
    console.warn("Supabase store_data delete warranty info:", err.message);
  }

  // 4. Notify all listeners
  window.dispatchEvent(new CustomEvent('morbido-warranty-updated'));
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel('morbido_warranties_channel');
      bc.postMessage({ type: 'DELETE_WARRANTY', warrantyId });
      setTimeout(() => bc.close(), 1000);
    } catch (e) {}
  }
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

// 9. Synchronize Custom Size Pricing Configuration
export function subscribeToCustomSizeConfig(onConfigChange: (config: any) => void) {
  let cancelled = false;
  getStoreData('custom_size_config').then(data => {
    if (!cancelled && data && data.config) onConfigChange(data.config);
  });

  const channelId = `sub_custom_size_cfg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.custom_size_config' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.config) {
        onConfigChange((payload.new as any).data.config);
      }
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
}

export async function syncCustomSizeConfigToSupabase(config: any) {
  try {
    localStorage.setItem('morbido_custom_size_config', JSON.stringify(config));
    await setStoreData('custom_size_config', { config });
  } catch (err: any) {
    console.warn("Supabase sync custom size config info:", err.message);
  }
}

export async function fetchCustomSizeConfigFromSupabase(): Promise<any | null> {
  try {
    const data = await getStoreData('custom_size_config');
    if (data && data.config) {
      return data.config;
    }
  } catch (err: any) {
    console.warn("Supabase fetch custom size config info:", err.message);
  }
  return null;
}

// 10. Save and Fetch Custom Size Inquiries / Requests
export async function saveCustomSizeRequestToSupabase(request: any): Promise<boolean> {
  try {
    // Save to local storage list first
    const existing = JSON.parse(localStorage.getItem('morbido_custom_size_requests') || '[]');
    const updated = [request, ...existing.filter((r: any) => r.id !== request.id)];
    localStorage.setItem('morbido_custom_size_requests', JSON.stringify(updated));

    if (isSupabaseConfigured) {
      await setStoreData('custom_size_requests', { items: updated });
    }
    return true;
  } catch (err: any) {
    console.warn("Supabase save custom size request error:", err.message);
    return false;
  }
}

export async function fetchCustomSizeRequestsFromSupabase(): Promise<any[]> {
  try {
    const local = JSON.parse(localStorage.getItem('morbido_custom_size_requests') || '[]');
    if (isSupabaseConfigured) {
      const data = await getStoreData('custom_size_requests');
      if (data && Array.isArray(data.items)) {
        return data.items;
      }
    }
    return local;
  } catch (err: any) {
    console.warn("Supabase fetch custom size requests error:", err.message);
    return [];
  }
}

// 11. Synchronize Customer Reviews (آراء وتجارب العملاء)
export function subscribeToReviews(onReviewsChange: (reviews: any[]) => void) {
  let cancelled = false;
  getStoreData('reviews').then(data => {
    if (!cancelled && data && Array.isArray(data.items)) onReviewsChange(data.items);
  });

  const channelId = `sub_reviews_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.reviews' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.items) {
        onReviewsChange((payload.new as any).data.items);
      }
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
}

export async function syncReviewsToSupabase(reviews: any[]) {
  try {
    localStorage.setItem('morbido_reviews', JSON.stringify(reviews));
    await setStoreData('reviews', { items: reviews });
  } catch (err: any) {
    console.warn("Supabase sync reviews info:", err.message);
  }
}

// 12. WEB QR Landing Page Configuration & Real-Time Synchronization
export const DEFAULT_WEB_QR_CONFIG: WebQRConfig = {
  brandName: 'موربيدو',
  brandSub: 'لصناعة المراتب والمفروشات',
  brandTagline: 'كل ما تحتاجه لنوم وراحة أفضل',
  sectionLabel: 'تواصل معنا',
  logoUrl: 'morbido-logo.png',
  pageUrl: 'https://www.morbido-bed.com',
  
  phone: {
    number: '+201034462884',
    displayNumber: '010 3446 2884',
    subText: '010 3446 2884 · متاحون طوال اليوم',
    enabled: true,
  },
  
  whatsapp: {
    number: '201034462884',
    subText: '010 3446 2884 · رد سريع وفوري',
    enabled: true,
  },
  
  vodafoneCash: {
    enabled: true,
    cardTitle: 'تحويل إلكتروني',
    cardBrand: 'فودافون كاش',
    accounts: [
      {
        id: 'voda_1',
        name: 'سهام محمود محمد احمد يونس الحلاج',
        numberOrQr: '01034462884',
        directUrl: 'http://vf.eg/vfcash?id=mt&qrId=JOZa9x',
        type: 'vodafone',
        enabled: true,
        notes: 'حساب فودافون كاش رئيسي',
      },
      {
        id: 'voda_2',
        name: 'رضا عبد الرحمن حسن جبريل',
        numberOrQr: '01034462884',
        directUrl: 'http://vf.eg/vfcash?id=mt&qrId=jdmd34',
        type: 'vodafone',
        enabled: true,
        notes: 'حساب فودافون كاش فرعي',
      }
    ],
  },
  
  instapay: {
    enabled: true,
    username: 'pbhek201004065363@instapay',
    directUrl: 'https://ipn.eg/S/pbhek201004065363/instapay/1suv4B',
    buttonText: 'اضغط للتحويل عبر إنستاباي',
  },
  
  customWallets: [],
  
  socialLinks: {
    facebook: {
      url: 'https://www.facebook.com/morbido2022/',
      subText: 'facebook.com/morbido2022',
      enabled: true,
    },
    instagram: {
      url: 'https://www.instagram.com/morbido15/',
      subText: 'instagram.com/morbido15',
      enabled: true,
    },
    tiktok: {
      url: 'https://www.tiktok.com/@morbido653',
      subText: 'tiktok.com/@morbido653',
      enabled: true,
    },
    website: {
      url: 'https://www.morbido-bed.com',
      subText: 'morbido-bed.com',
      enabled: true,
    },
    maps: {
      url: 'https://www.google.com/maps/place/%D9%85%D8%B5%D9%86%D8%B9+%D9%85%D9%88%D8%B1%D8%A8%D9%8A%D8%AF%D9%88+%D9%84%D9%84%D9%85%D8%B1%D8%A7%D8%AA%D8%A8+%D9%88%D8%A7%D9%84%D9%85%D9%81%D8%B1%D9%88%D8%B4%D8%A7%D8%AA/',
      subText: 'مصنع موربيدو · احصل على الاتجاهات',
      enabled: true,
    },
  },
  
  footer: {
    brandText: 'موربيدو · Morbido Mattress',
    copyrightText: '© 2026 Morbido · لصناعة المراتب والمفروشات · جميع الحقوق محفوظة',
  }
};

export async function fetchWebQRConfigFromSupabase(): Promise<WebQRConfig> {
  try {
    const local = localStorage.getItem('morbido_web_qr_config');
    let localParsed: WebQRConfig | null = null;
    if (local) {
      try {
        localParsed = JSON.parse(local);
      } catch (e) { }
    }

    if (isSupabaseConfigured) {
      const data = await getStoreData('web_qr_config');
      if (data && data.config) {
        localStorage.setItem('morbido_web_qr_config', JSON.stringify(data.config));
        return { ...DEFAULT_WEB_QR_CONFIG, ...data.config };
      }
    }
    return localParsed ? { ...DEFAULT_WEB_QR_CONFIG, ...localParsed } : DEFAULT_WEB_QR_CONFIG;
  } catch (err: any) {
    console.warn("Supabase fetch web_qr_config error:", err.message);
    return DEFAULT_WEB_QR_CONFIG;
  }
}

export async function syncWebQRConfigToSupabase(config: WebQRConfig): Promise<boolean> {
  try {
    localStorage.setItem('morbido_web_qr_config', JSON.stringify(config));
    if (isSupabaseConfigured) {
      await setStoreData('web_qr_config', { config, updatedAt: new Date().toISOString() });
    }

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel('morbido_web_qr_sync');
        bc.postMessage({ type: 'WEB_QR_CONFIG_UPDATED', config });
        bc.close();
      } catch (_) { }
    }
    return true;
  } catch (err: any) {
    console.warn("Supabase sync web_qr_config error:", err.message);
    return false;
  }
}

export function subscribeToWebQRConfig(onConfigChange: (config: WebQRConfig) => void) {
  let cancelled = false;
  getStoreData('web_qr_config').then(data => {
    if (!cancelled && data && data.config) onConfigChange({ ...DEFAULT_WEB_QR_CONFIG, ...data.config });
  });

  const channelId = `sub_web_qr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase.channel(channelId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.web_qr_config' }, payload => {
      if (!cancelled && payload.new && (payload.new as any).data?.config) {
        onConfigChange({ ...DEFAULT_WEB_QR_CONFIG, ...(payload.new as any).data.config });
      }
    })
    .subscribe();

  return () => { 
    cancelled = true;
    supabase.removeChannel(channel); 
  };
}
