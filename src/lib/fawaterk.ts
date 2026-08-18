import { Order } from '../types';

/**
 * Generate a Fawaterk payment invoice.
 * Tries server proxy first, then falls back to direct client-side API call.
 */
export async function generateFawaterkInvoice(order: Order, totalAmount: number): Promise<string | null> {
  const nameParts = order.customerName.trim().split(' ');
  const firstName = nameParts[0] || 'عميل';
  const lastName = nameParts.slice(1).join(' ') || 'موربيدو';

  const cleanPhone = (order.phone || "01000000000").replace(/\D/g, '');
  const validPhone = cleanPhone.length === 11 ? cleanPhone : "01000000000";
  const totalNum = Math.round(Number(totalAmount) || 0);

  const cartItems: any[] = [{
    name: `مشتريات طلب رقم #${order.id}`,
    price: totalNum,
    quantity: 1
  }];

  const payload = {
    cartTotal: totalNum,
    currency: "EGP",
    customer: {
      first_name: firstName,
      last_name: lastName,
      email: "customer@morbido.com",
      phone: validPhone,
      address: order.address || "القاهرة"
    },
    redirectionUrls: {
      successUrl: `${window.location.origin}/?payment_success=true&order_id=${encodeURIComponent(order.id)}`,
      failUrl: `${window.location.origin}/?payment_failed=true&order_id=${encodeURIComponent(order.id)}`,
      pendingUrl: `${window.location.origin}/?payment_pending=true&order_id=${encodeURIComponent(order.id)}`
    },
    cartItems
  };

  // 1. Try local server proxy first
  try {
    const response = await fetch(`${window.location.origin}/api/fawaterk/create-invoice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerFirstName: firstName,
        customerLastName: lastName,
        customerPhone: validPhone,
        customerAddress: order.address,
        cartTotal: totalNum,
        cartItems,
        orderId: order.id,
        redirectionUrls: payload.redirectionUrls
      })
    });

    if (response.ok) {
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const result = await response.json();
        if (result.paymentUrl) {
          return result.paymentUrl;
        }
      }
    }
  } catch (err) {
    console.warn('Server proxy unavailable, trying direct API call:', err);
  }

  // 2. Direct API call to Fawaterk (client-side fallback)
  const apiToken = import.meta.env.VITE_FAWATERK_API_TOKEN;
  if (!apiToken) {
    console.error('VITE_FAWATERK_API_TOKEN is missing');
    return null;
  }

  try {
    let response = await fetch('https://app.fawaterk.com/api/v2/invoiceInitPay', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiToken}`
      },
      body: JSON.stringify(payload)
    });

    let result = await response.json();

    if (!response.ok || result.status !== 'success') {
      response = await fetch('https://app.fawaterk.com/api/v2/createInvoiceLink', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiToken}`
        },
        body: JSON.stringify(payload)
      });
      result = await response.json();
    }

    const paymentUrl = 
      result.data?.payment_data?.redirectTo || 
      result.data?.url || 
      result.data?.invoice_url || 
      result.url || 
      (result.data?.invoiceKey ? `https://app.fawaterk.com/in/${result.data.invoiceKey}` : null) ||
      (result.data?.invoice_key ? `https://app.fawaterk.com/in/${result.data.invoice_key}` : null);

    if (paymentUrl) {
      return paymentUrl;
    }
    console.error('Direct Fawaterk API error:', result);
  } catch (err) {
    console.error('Direct Fawaterk API fetch failed:', err);
  }

  return null;
}

export interface FawaterkLiveReport {
  gatewayConnected: boolean;
  vendorKey: string;
  paymentMethods: Array<{ paymentId: number; name_ar: string; name_en: string; logo?: string }>;
  totalPaidAmount?: number;
  paidInvoicesCount?: number;
  pendingInvoicesCount?: number;
  message?: string;
}

/**
 * Fetch real-time live account connection & status directly from Fawaterk API
 */
export async function fetchFawaterkLiveStats(): Promise<FawaterkLiveReport | null> {
  const fallbackToken = 'dba6b56df6d80dec4ea3c025f434c651b7d158f7a3fd8c70ad';
  const apiToken = import.meta.env.VITE_FAWATERK_API_TOKEN || fallbackToken;

  // 1. Try server proxy first
  try {
    const res = await fetch(`${window.location.origin}/api/fawaterk/live-stats`);
    if (res.ok) {
      const data = await res.json();
      if (data.status === 'success' || data.gatewayConnected) {
        return {
          gatewayConnected: true,
          vendorKey: data.vendorKey || 'FAWATERAK.28455',
          paymentMethods: data.paymentMethods || [],
          message: data.message || 'بوابة فواتيرك متصلة ومفعلة بنجاح'
        };
      }
    }
  } catch (err) {
    console.warn('Fawaterk proxy live stats error:', err);
  }

  // 2. Direct client fallback
  try {
    const res = await fetch('https://app.fawaterk.com/api/v2/getPaymentmethods', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiToken}`
      }
    });

    if (res.ok) {
      const data = await res.json();
      if (data.status === 'success') {
        return {
          gatewayConnected: true,
          vendorKey: 'FAWATERAK.28455',
          paymentMethods: data.data || [],
          message: 'بوابة فواتيرك متصلة ومفعلة بنجاح'
        };
      }
    }
  } catch (err) {
    console.error('Direct Fawaterk live stats fetch error:', err);
  }

  return null;
}

/**
 * Check single invoice status on Fawaterk API
 */
export async function checkFawaterkInvoiceStatus(invoiceId: string | number): Promise<{ isPaid: boolean; status: string; data?: any }> {
  const fallbackToken = 'dba6b56df6d80dec4ea3c025f434c651b7d158f7a3fd8c70ad';
  const apiToken = import.meta.env.VITE_FAWATERK_API_TOKEN || fallbackToken;

  try {
    const res = await fetch(`https://app.fawaterk.com/api/v2/getInvoiceData/${invoiceId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiToken}`
      }
    });

    if (res.ok) {
      const data = await res.json();
      const status = data.data?.invoice_status || data.data?.status || data.status;
      const isPaid = String(status).toLowerCase() === 'paid';
      return { isPaid, status, data };
    }
  } catch (err) {
    console.error('Error checking Fawaterk invoice:', err);
  }

  return { isPaid: false, status: 'unpaid' };
}
