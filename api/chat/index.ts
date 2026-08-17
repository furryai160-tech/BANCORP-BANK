import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI } from '@google/genai';

// Simulation mode for when APIs are unavailable
function simulateBotResponse(messages: any[], products: any[] = []): string {
  const lastMessage = (messages?.[messages.length - 1]?.content || "").toLowerCase();

  if (products && products.length > 0) {
    // Check if user is asking about specific category or products
    const matchedProducts = products.filter(p => {
      const pName = (p.name || '').toLowerCase();
      const pDesc = (p.description || '').toLowerCase();
      const pCat = (p.category || '').toLowerCase();
      const pTag = (p.tag || '').toLowerCase();
      return (
        (lastMessage.includes('مرتب') && (pCat.includes('mattress') || pName.includes('مرتب'))) ||
        (lastMessage.includes('مخد') && (pCat.includes('pillow') || pName.includes('مخد') || pName.includes('وساد'))) ||
        ((lastMessage.includes('لحاف') || lastMessage.includes('ملاي') || lastMessage.includes('مفرش')) && (pCat.includes('bedding') || pName.includes('لحاف') || pName.includes('ملاي'))) ||
        (lastMessage.includes('طبي') && (pName.includes('طبي') || pDesc.includes('طبي') || pTag.includes('طبي'))) ||
        (lastMessage.includes('ميموري') && (pName.includes('ميموري') || pDesc.includes('ميموري'))) ||
        (lastMessage.includes('لاتكس') && (pName.includes('لاتكس') || pDesc.includes('لاتكس'))) ||
        (lastMessage.includes('بوكيت') && (pName.includes('بوكيت') || pDesc.includes('بوكيت'))) ||
        (lastMessage.includes('ظهر') || lastMessage.includes('ضهر') && (pName.includes('اورثوبيدك') || pDesc.includes('ظهر')))
      );
    });

    if (matchedProducts.length > 0) {
      const listStr = matchedProducts.slice(0, 4).map((p, i) => {
        const sizesStr = p.sizes && Array.isArray(p.sizes) && p.sizes.length > 0 ? ` (متوفر بمقاسات متعددة)` : '';
        return `${i + 1}. **${p.name}**: بسعر ${p.price.toLocaleString('ar-EG')} ج.م ${p.oldPrice ? `(بدلاً من ${p.oldPrice.toLocaleString('ar-EG')} ج.م)` : ''}${sizesStr}\n${p.description || ''}`;
      }).join('\n\n');

      return `أهلاً بك يا فندم في موربيدو بد! ❤️ بناءً على استفسارك، إليك أفضل الخيارات المتاحة لدينا في المتجر حالياً:\n\n${listStr}\n\n✨ يمكنك اختيار مقاسك المفضل وإضافة المنتج مباشرة إلى سلة المشتريات والاستفادة من الشحن السريع والضمان المعتمد!`;
    }
  }

  let simulatedReply = "أهلاً بك يا فندم في موربيدو بد! ❤️ نسعد جداً بخدمتك. متجرنا يوفر مخدات ميموري فوم ولاتكس الطبية، ومراتب أورثوبيدك وبوكيت لدعم الظهر، ولحاف ومفروشات الفنادق الفاخرة. كيف يمكننا مساعدتك اليوم؟";

  if (lastMessage.includes("سعر") || lastMessage.includes("بكام") || lastMessage.includes("مرتبة") || lastMessage.includes("مخدة")) {
    simulatedReply = "أهلاً بك يا فندم! نوفر تشكيلة واسعة من المراتب والمخدات والمفروشات الطبية الفاخرة بأسعار تنافسية وضمان حقيقي يصل إلى 10 سنوات مع شحن وتوصيل لكافة المحافظات والدفع عند الاستلام. يمكنك تصفح المنتجات وإضافتها للسلة للطلب فوراً!";
  } else if (lastMessage.includes("شحن") || lastMessage.includes("توصيل")) {
    simulatedReply = "نوفر شحناً سريعاً لجميع محافظات مصر! ويصلك في خلال 48 ساعة عمل مع إمكانية الدفع عند الاستلام والمعاينة قبل الاستلام.";
  } else if (lastMessage.includes("ضمان") || lastMessage.includes("استرجاع")) {
    simulatedReply = "نوفر لك كفالة ضمان معتمدة ومسجلة رسمياً على المراتب تصل إلى 10 سنوات ضد عيوب الصناعة والهبوط، بالإضافة إلى ضمان استبدال واسترجاع في حال وجود أي ملاحظة صناعية!";
  }

  return simulatedReply;
}

function buildCatalogPrompt(products: any[] = []): string {
  if (!products || !Array.isArray(products) || products.length === 0) {
    return `دليل وكتالوج منتجات "موربيدو بد" الافتراضي:
- مخدات ميموري فوم ولاتكس طبيعي مبرد وخداديات كمفورت فايبر ومخدة الحوامل.
- مراتب طبية أورثوبيدك لدعم الظهر ومراتب ميموري بوكيت الذكية بسوست منفصلة.
- مفروشات وأطقم سرير فندقية فاخرة ولحف مايكروفايبر بديل الريش وملايات أستيك وجكار.`;
  }

  const items = products.map((p, idx) => {
    const specsStr = p.specs && typeof p.specs === 'object' ? Object.entries(p.specs).map(([k, v]) => `${k}: ${v}`).join(' | ') : '';
    const sizesStr = p.sizes && Array.isArray(p.sizes) ? p.sizes.join('، ') : '';
    return `${idx + 1}. **${p.name}** (${p.category || 'عام'}):
- السعر الأساسي: ${p.price} جنيه مصري ${p.oldPrice ? `(قبل الخصم: ${p.oldPrice} جنيه)` : ''}
- الوصف والمميزات: ${p.description || ''}
${specsStr ? `- المواصفات الفنية: ${specsStr}` : ''}
${sizesStr ? `- المقاسات والأسعار المتاحة: ${sizesStr}` : ''}
${p.tag ? `- العلامة / البادج: ${p.tag}` : ''}
${p.warrantyYears ? `- الضمان: ${p.warrantyYears} سنوات معتمدة` : ''}`;
  }).join('\n\n');

  return `دليل وكتالوج منتجات "موربيدو بد" الفعلي والمباشر من المتجر (${products.length} منتج نشط):\n\n${items}`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { messages, apiKey: customApiKey, products } = req.body || {};

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'الرجاء تقديم قائمة الرسائل بشكل صحيح.' });
    }

    const liveCatalogText = buildCatalogPrompt(products);

    // Determine active Gemini Client (custom key from admin settings takes priority over process.env.GEMINI_API_KEY)
    const effectiveApiKey = (customApiKey && typeof customApiKey === 'string' && customApiKey.trim().length > 10)
      ? customApiKey.trim()
      : process.env.GEMINI_API_KEY;

    let activeAiClient: GoogleGenAI | null = null;
    if (effectiveApiKey) {
      activeAiClient = new GoogleGenAI({
        apiKey: effectiveApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }

    // Format messages for the @google/genai SDK (it expects user/model roles and parts)
    const formattedContents = messages.map((m: any) => ({
      role: m.role === "assistant" ? "model" : m.role,
      parts: [{ text: m.content || "" }]
    }));

    if (!activeAiClient) {
      // Simulation mode fallback if no API key is present
      return res.json({ reply: simulateBotResponse(messages, products) });
    }

    // Query Gemini
    const response = await activeAiClient.models.generateContent({
      model: "gemini-2.5-flash",
      contents: formattedContents,
      config: {
        systemInstruction: `أنت "مساعد موربيدو الذكي للنوم والراحة"، خبير المبيعات والاستشارات الطبية والفنية الذكي والأول لشركة "موربيدو بد" (Morbido Bed)، المتخصصة في صناعة المراتب الطبية، والمفروشات الفندقية، والمخدات والوسائد الفاخرة في مصر.

هدفنا في موربيدو هو تقديم نوم ملوكي مريح وصحي لعملائنا بأفضل خامات وأعلى معايير جودة.

قواعد وسلوكيات التعامل:
1. كن ودوداً جداً، وبشوشاً، وتحدث دائماً بلهجة مصرية مهذبة ومريحة أو لغة عربية فصحى مبسطة وقريبة لقلوب عملائنا.
2. إذا سألك العميل عن حالة صحية (مثل آلام الرقبة أو العمود الفقري أو نوم الحوامل أو كثرة التعرق أو الحساسية أو تقلب النوم)، اشرح له السبب ورشح له المنتج المخصص لذلك من الكتالوج الفعلي أدناه.
3. التزم تماماً بأسعار ومواصفات ومقاسات المنتجات الموجودة في الكتالوج المباشر المرفق أدناه ولا تخترع أسعاراً غير موجودة.
4. شجع العملاء على الطلب من المتجر مباشرة عبر الضغط على سلة المشتريات وإتمام الطلب؛ حيث نوفر شحناً سريعاً وتوصيلاً لكافة المحافظات مع إمكانية المعاينة والدفع عند الاستلام وضماناً حقيقياً يصل إلى 10 سنوات.

${liveCatalogText}

سياسات المتجر وخدماتنا:
- الشحن والتوصيل: شحن سريع وآمن لجميع المحافظات في مصر (عادة خلال 48 ساعة عمل) والدفع عند الاستلام.
- الضمان والاسترجاع: نضمن جودة المنتجات 100%، مع كفالة ضمان رسمية معتمدة على المراتب تصل إلى 10 سنوات ضد عيوب الصناعة أو الهبوط.
- خدمة العملاء: فريق دعم متاح دائماً لخدمتكم والإجابة عن أي استفسار.

تذكر دائماً أن تركز على إراحة العميل وتقديم ترشيحات دقيقة من قائمة المنتجات المتاحة.`,
        temperature: 0.7,
      },
    });

    const reply = response.text || "عذراً يا فندم، واجهت مشكلة في معالجة طلبك حالياً. هل يمكنك إعادة كتابة سؤالك؟";
    return res.json({ reply });

  } catch (error: any) {
    console.error("Gemini Chat API Error:", error);
    // Fallback to simulation mode on API errors
    const { messages, products } = req.body || {};
    return res.json({ reply: simulateBotResponse(messages || [], products) });
  }
}