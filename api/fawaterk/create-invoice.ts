import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const apiToken = process.env.VITE_FAWATERK_API_TOKEN;
    if (!apiToken) {
      return res.status(500).json({ error: 'Fawaterk API token is not configured.' });
    }

    const { customerFirstName, customerLastName, customerPhone, customerAddress, cartTotal, cartItems, orderId, redirectionUrls } = req.body;

    // Clean phone number (ensure Egyptian mobile format: 01xxxxxxxxx)
    const cleanPhone = (customerPhone || '01000000000').replace(/\D/g, '');
    const validPhone = cleanPhone.length === 11 ? cleanPhone : '01000000000';

    const totalNum = Math.round(Number(cartTotal) || 0);

    // Build cart items such that sum(price * quantity) EXACTLY equals cartTotal (prevents Fawaterk 422 error)
    const items = (cartItems && cartItems.length > 0)
      ? cartItems.map((item: any) => ({
          name: String(item.name || 'منتج موربيدو'),
          price: Number(item.price || totalNum),
          quantity: Number(item.quantity || 1)
        }))
      : [{ name: 'مشتريات موربيدو بد', price: totalNum, quantity: 1 }];

    // Ensure total sum matches cartTotal
    const itemsSum = items.reduce((acc: number, item: any) => acc + (item.price * item.quantity), 0);
    if (itemsSum !== totalNum) {
      // Use single cart item with exact total to prevent Fawaterk math mismatch 422 error
      items.length = 0;
      items.push({
        name: 'إجمالي طلب مشتريات موربيدو',
        price: totalNum,
        quantity: 1
      });
    }

    let originHost = 'https://morbido.com';
    try {
      if (req.headers.referer) {
        originHost = new URL(req.headers.referer).origin;
      } else if (req.headers.origin) {
        originHost = req.headers.origin;
      }
    } catch (e) {}

    const orderIdStr = orderId || '';
    const safeRedirectionUrls = redirectionUrls || {
      successUrl: `${originHost}/?payment_success=true&order_id=${encodeURIComponent(orderIdStr)}`,
      failUrl: `${originHost}/?payment_failed=true&order_id=${encodeURIComponent(orderIdStr)}`,
      pendingUrl: `${originHost}/?payment_pending=true&order_id=${encodeURIComponent(orderIdStr)}`
    };

    const payload = {
      cartTotal: totalNum,
      currency: 'EGP',
      customer: {
        first_name: customerFirstName || 'عميل',
        last_name: customerLastName || 'موربيدو',
        email: 'customer@morbido.com',
        phone: validPhone,
        address: customerAddress || 'القاهرة'
      },
      redirectionUrls: safeRedirectionUrls,
      cartItems: items
    };

    // Try invoiceInitPay first (generates direct payment URL)
    let response = await fetch('https://app.fawaterk.com/api/v2/invoiceInitPay', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiToken}`
      },
      body: JSON.stringify(payload)
    });

    let result = await response.json();
    console.log('Fawaterk invoiceInitPay response:', JSON.stringify(result));

    // Fallback to createInvoiceLink if invoiceInitPay fails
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
      console.log('Fawaterk createInvoiceLink response:', JSON.stringify(result));
    }

    const paymentUrl = 
      result.data?.payment_data?.redirectTo || 
      result.data?.url || 
      result.data?.invoice_url || 
      result.url || 
      (result.data?.invoiceKey ? `https://app.fawaterk.com/in/${result.data.invoiceKey}` : null) ||
      (result.data?.invoice_key ? `https://app.fawaterk.com/in/${result.data.invoice_key}` : null);

    if (paymentUrl) {
      return res.json({ paymentUrl });
    }

    return res.status(400).json({ error: 'فشل في إنشاء رابط الدفع', details: result });
  } catch (error: any) {
    console.error('Fawaterk Proxy Error:', error.message);
    return res.status(500).json({ error: 'خطأ في الاتصال ببوابة فواتيرك' });
  }
}