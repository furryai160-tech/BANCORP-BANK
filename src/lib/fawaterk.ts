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
