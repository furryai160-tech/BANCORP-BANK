import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const apiToken = process.env.VITE_FAWATERK_API_TOKEN || 'dba6b56df6d80dec4ea3c025f434c651b7d158f7a3fd8c70ad';

    const response = await fetch('https://app.fawaterk.com/api/v2/getPaymentmethods', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiToken}`
      }
    });

    if (response.ok) {
      const data = await response.json();
      return res.json({
        status: 'success',
        gatewayConnected: true,
        vendorKey: 'FAWATERAK.28455',
        paymentMethods: data.data || [],
        message: 'بوابة فواتيرك متصلة ومفعلة بنجاح'
      });
    }

    return res.status(response.status).json({ error: 'فشل التحقق من مفتاح فواتيرك' });
  } catch (error: any) {
    console.error('Fawaterk Live Stats Serverless Error:', error.message);
    return res.status(500).json({ error: 'خطأ أثناء الاتصال بسيرفر فواتيرك: ' + error.message });
  }
}
