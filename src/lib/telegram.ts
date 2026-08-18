import { Order, WarrantyRequest, CustomSizeRequest } from '../types';
import { supabase } from './supabase';

export interface TelegramRecipient {
  id: string;
  name: string;
  chatId: string;
  phone?: string;
  active?: boolean;
}

export interface TelegramSettings {
  token: string;
  chatId: string; // primary / legacy
  chatIds?: string[];
  recipients?: TelegramRecipient[];
}

export const DEFAULT_TELEGRAM_TOKEN = '7870674705:AAGQo-TSaBH2ritEEVixW6bjSMYS8hzqzbs';

export async function getTelegramCredentials(): Promise<{ token: string; chatIds: string[]; recipients: TelegramRecipient[] }> {
  let token = localStorage.getItem('morbido_telegram_token') || DEFAULT_TELEGRAM_TOKEN;
  let chatId = localStorage.getItem('morbido_telegram_chat_id') || '';
  let recipients: TelegramRecipient[] = [];

  try {
    const rawRecipients = localStorage.getItem('morbido_telegram_recipients');
    if (rawRecipients) {
      recipients = JSON.parse(rawRecipients);
    }
  } catch (e) {
    recipients = [];
  }

  // If local storage is empty or needs refresh, fetch from cloud
  if (!chatId.trim() && recipients.length === 0) {
    try {
      const { data } = await supabase.from('store_data').select('data').eq('id', 'telegram_settings').maybeSingle();
      if (data?.data) {
        if (data.data.token) {
          token = data.data.token;
          localStorage.setItem('morbido_telegram_token', token);
        }
        if (data.data.chatId) {
          chatId = data.data.chatId;
          localStorage.setItem('morbido_telegram_chat_id', chatId);
        }
        if (Array.isArray(data.data.recipients)) {
          recipients = data.data.recipients;
          localStorage.setItem('morbido_telegram_recipients', JSON.stringify(recipients));
        }
      }
    } catch (e) {
      // ignore
    }
  }

  if (!token.trim()) {
    token = DEFAULT_TELEGRAM_TOKEN;
  }

  // Collect all unique active chat IDs
  const allIdsSet = new Set<string>();

  // Add primary chatId (support comma/newline separation if user typed multiple in the main box)
  if (chatId && chatId.trim()) {
    chatId.split(/[,\n\s]+/).forEach(id => {
      const trimmed = id.trim();
      if (trimmed) allIdsSet.add(trimmed);
    });
  }

  // Add all active recipients
  recipients.forEach(r => {
    if (r.active !== false && r.chatId && r.chatId.trim()) {
      r.chatId.split(/[,\n\s]+/).forEach(id => {
        const trimmed = id.trim();
        if (trimmed) allIdsSet.add(trimmed);
      });
    }
  });

  return { 
    token: token.trim(), 
    chatIds: Array.from(allIdsSet),
    recipients 
  };
}

/**
 * Dispatches a detailed markdown message to all configured Telegram recipients
 */
export async function sendTelegramOrderNotification(
  order: Order, 
  paymentMethod: 'cod' | 'fawaiterk', 
  isPaid: boolean
): Promise<{ success: boolean; message: string; count?: number }> {
  const { token, chatIds } = await getTelegramCredentials();

  if (!token || chatIds.length === 0) {
    return { 
      success: false, 
      message: 'لم يتم إرسال إشعار تلجرام لأن الإعدادات أو أرقام المستلمين غير مكتملة في لوحة تحكم الأدمن.' 
    };
  }

  const paymentMethodText = paymentMethod === 'cod' ? 'الدفع عند الاستلام (COD)' : 'دفع إلكتروني (فواتيرك)';
  const paymentStatusText = isPaid ? '✅ تم الدفع بنجاح' : '⏳ بانتظار التحصيل / الدفع عند الاستلام';

  const itemsDetails = order.items.map((item, idx) => {
    let sizeLine = '';
    if (item.selectedSize) {
      if (item.selectedSize.includes('تفصيل') || item.selectedSize.includes('خاص')) {
        sizeLine = `\n   📐 *مقاس تفصيل خاص:* \`${item.selectedSize}\``;
      } else {
        sizeLine = `\n   📏 *المقاس المطلوب:* \`${item.selectedSize}\``;
      }
    } else {
      sizeLine = `\n   📏 *المقاس:* \`قياسي / موحد\``;
    }
    return `${idx + 1}. *${item.product.name}*${sizeLine}\n   الكمية: ${item.quantity} | السعر: ${item.product.price.toLocaleString('ar-EG')} ج.م`;
  }).join('\n\n');

  // Markdown message format for beautiful Telegram message layout
  const text = `🔔 *طلب شراء جديد من موربيدو Morbido!* 🔔\n\n` +
               `*رقم الطلب:* \`${order.id}\`\n` +
               `*العميل الفاضل:* ${order.customerName}\n` +
               `*رقم الموبايل:* ${order.phone}\n` +
               `*المحافظة:* ${order.city}\n` +
               `*العنوان بالكامل:* ${order.address}\n\n` +
               `📦 *المنتجات المطلوبة:*\n${itemsDetails}\n\n` +
               `💵 *طريقة الدفع:* ${paymentMethodText}\n` +
               `💳 *حالة الدفع:* ${paymentStatusText}\n\n` +
               `💰 *الإجمالي المستحق:* ${order.total.toLocaleString('ar-EG')} جنيه مصري\n\n` +
               `📅 _تاريخ الطلب: ${order.createdAt}_`;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  let sentCount = 0;
  let lastError = '';

  for (const cid of chatIds) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: cid,
          text: text,
          parse_mode: 'Markdown',
        }),
      });
      const result = await response.json();
      if (result.ok) {
        sentCount++;
      } else {
        lastError = result.description || 'خطأ من سيرفر تلجرام';
      }
    } catch (err: any) {
      lastError = err.message || 'فشل الاتصال بسيرفر تلجرام.';
    }
  }

  if (sentCount > 0) {
    return { success: true, message: `تم إرسال إشعار الطلب بنجاح إلى ${sentCount} من المسؤولين/المستلمين.`, count: sentCount };
  } else {
    return { success: false, message: lastError || 'فشل إرسال الإشعار لجميع المستلمين.' };
  }
}

/**
 * Dispatches a detailed markdown message when a customer activates product warranty
 */
export async function sendTelegramWarrantyNotification(
  warranty: WarrantyRequest
): Promise<{ success: boolean; message: string; count?: number }> {
  const { token, chatIds } = await getTelegramCredentials();

  if (!token || chatIds.length === 0) {
    return { 
      success: false, 
      message: 'لم يتم إرسال إشعار تلجرام لأن إعدادات البوت أو المستلمين غير مكتملة.' 
    };
  }

  const text = `🛡️ *تفعيل ضمان إلكتروني جديد من موربيدو Morbido!* 🛡️\n\n` +
               `*رقم شهادة الضمان:* \`${warranty.id}\`\n` +
               `*رقم الفاتورة:* \`${warranty.invoiceNumber}\`\n` +
               `*اسم العميل:* ${warranty.customerName}\n` +
               `*رقم الموبايل:* ${warranty.phone}\n` +
               `*المنتج:* ${warranty.productName} (${warranty.productType})\n` +
               `*الرقم التسلسلي (السيريال):* \`${warranty.serialNumber}\`\n` +
               `*تاريخ الشراء والبدء:* ${warranty.purchaseDate}\n` +
               `*مدة الضمان:* 10 سنوات كاملة (ضد عيوب التصنيع والهبوط)\n` +
               (warranty.notes ? `*ملاحظات العميل:* ${warranty.notes}\n` : '') +
               `\n⏰ _تاريخ التفعيل: ${new Date(warranty.createdAt).toLocaleString('ar-EG')}_`;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  let sentCount = 0;
  let lastError = '';

  for (const cid of chatIds) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: cid,
          text: text,
          parse_mode: 'Markdown',
        }),
      });
      const result = await response.json();
      if (result.ok) {
        sentCount++;
      } else {
        lastError = result.description || 'خطأ من سيرفر تلجرام';
      }
    } catch (err: any) {
      lastError = err.message || 'فشل الاتصال بسيرفر تلجرام.';
    }
  }

  if (sentCount > 0) {
    return { success: true, message: `تم إرسال إشعار الضمان بنجاح إلى ${sentCount} من المسؤولين.`, count: sentCount };
  } else {
    return { success: false, message: lastError || 'فشل الاتصال بسيرفر تلجرام.' };
  }
}

/**
 * Dispatches a detailed markdown message when a customer requests a custom/unlisted size
 */
export async function sendTelegramCustomSizeNotification(
  req: CustomSizeRequest
): Promise<{ success: boolean; message: string; count?: number }> {
  const { token, chatIds } = await getTelegramCredentials();

  if (!token || chatIds.length === 0) {
    return { 
      success: false, 
      message: 'لم يتم إرسال إشعار تلجرام لأن إعدادات البوت أو المستلمين غير مكتملة.' 
    };
  }

  const cleanPhone = (req.phone || '').replace(/[^0-9]/g, '');
  const waLink = cleanPhone ? `https://wa.me/20${cleanPhone.startsWith('0') ? cleanPhone.substring(1) : cleanPhone}` : '';

  const text = `📐 *طلب تفصيل مقاس مخصص جديد من موربيدو Morbido!* 📐\n\n` +
               `*رقم الطلب:* \`${req.id}\`\n` +
               `*المنتج المطلوب:* ${req.productName}\n` +
               `*الأبعاد المطلوبة بدقة:*\n` +
               `   • العرض: \`${req.widthCm} سم\`\n` +
               `   • الطول: \`${req.lengthCm} سم\`\n` +
               `   • الارتفاع / السماكة: \`${req.heightCm} سم\`\n\n` +
               `💰 *السعر التقديري المحسوب:* ${req.estimatedPrice.toLocaleString('ar-EG')} جنيه مصري\n\n` +
               `👤 *بيانات العميل:*\n` +
               `   • الاسم: ${req.customerName}\n` +
               `   • الموبايل: \`${req.phone}\`\n` +
               (req.notes ? `   • ملاحظات إضافية: ${req.notes}\n` : '') +
               (waLink ? `\n📱 *واتساب العميل للرد الفوري:* ${waLink}\n` : '') +
               `\n⏰ _تاريخ الطلب: ${new Date(req.createdAt).toLocaleString('ar-EG')}_`;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  let sentCount = 0;
  let lastError = '';

  for (const cid of chatIds) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: cid,
          text: text,
          parse_mode: 'Markdown',
        }),
      });
      const result = await response.json();
      if (result.ok) {
        sentCount++;
      } else {
        lastError = result.description || 'خطأ من سيرفر تلجرام';
      }
    } catch (err: any) {
      lastError = err.message || 'فشل الاتصال بسيرفر تلجرام.';
    }
  }

  if (sentCount > 0) {
    return { success: true, message: `تم إرسال إشعار المقاس المخصص بنجاح إلى ${sentCount} من المسؤولين.`, count: sentCount };
  } else {
    return { success: false, message: lastError || 'فشل الاتصال بسيرفر تلجرام.' };
  }
}


/**
 * Sends a custom test message to verify Telegram bot setup to single or multiple chat IDs
 */
export async function sendTelegramTestMessage(
  token: string, 
  targetChatId: string | string[],
  recipientName?: string
): Promise<{ success: boolean; message: string; count?: number }> {
  const ids = Array.isArray(targetChatId) ? targetChatId : targetChatId.split(/[,\n\s]+/).filter(Boolean);
  
  if (ids.length === 0) {
    return { success: false, message: 'الرجاء إدخال معرف الشات (Chat ID) أولاً.' };
  }

  const greeting = recipientName ? `مرحباً بك يا ${recipientName}!` : `👋 *رسالة تجريبية من لوحة تحكم موربيدو!*`;
  const text = `${greeting}\n\n` +
               `مبروك! لقد تم ربط رقمك/حسابك بالبوت بنجاح وستصلك طلبات المتجر هنا لحظة بلحظة.\n` +
               `⏰ _الوقت: ${new Date().toLocaleTimeString('ar-EG')} - ${new Date().toLocaleDateString('ar-EG')}_`;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  let sentCount = 0;
  let lastError = '';

  for (const cid of ids) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: cid,
          text: text,
          parse_mode: 'Markdown',
        }),
      });
      const result = await response.json();
      if (result.ok) {
        sentCount++;
      } else {
        lastError = result.description || 'خطأ من سيرفر تلجرام';
      }
    } catch (err: any) {
      lastError = err.message || 'فشل الاتصال بسيرفر تلجرام.';
    }
  }

  if (sentCount > 0) {
    return { 
      success: true, 
      message: `تم إرسال الرسالة التجريبية بنجاح إلى ${sentCount} من المستلمين!`,
      count: sentCount 
    };
  } else {
    return { success: false, message: lastError || 'فشل إرسال الرسالة التجريبية.' };
  }
}
