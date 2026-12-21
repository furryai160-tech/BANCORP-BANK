import express from "express";
import path from "path";
import dotenv from "dotenv";
import axios from "axios";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Security hardening: hide Express signature, add security headers, limit JSON payload size
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(express.json({ limit: "1mb" }));

// Lightweight in-memory rate limiter for /api routes (120 req/min per IP)
const apiRateBuckets = new Map<string, { count: number; resetAt: number }>();
app.use("/api", (req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const bucket = apiRateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    apiRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  if (bucket.count >= 120) {
    return res.status(429).json({ error: "Too many requests. Please slow down." });
  }
  bucket.count += 1;
  return next();
});
setInterval(() => {
  const now = Date.now();
  for (const [ip, bucket] of apiRateBuckets.entries()) {
    if (now > bucket.resetAt) apiRateBuckets.delete(ip);
  }
}, 5 * 60_000).unref();

// Initialize server-side Gemini Client
// We use process.env.GEMINI_API_KEY and specify user-agent: 'aistudio-build'
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("⚠️ Warning: GEMINI_API_KEY environment variable is not set. Chatbot will run in simulation mode.");
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
};

const ai = getGeminiClient();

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

// Simulation mode for when APIs are unavailable
function simulateBotResponse(req: any, res: any) {
  const { messages, products } = req.body;
  const lastMessage = (messages?.[messages.length - 1]?.content || "").toLowerCase();

  if (products && Array.isArray(products) && products.length > 0) {
    const matchedProducts = products.filter((p: any) => {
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
      const listStr = matchedProducts.slice(0, 4).map((p: any, i: number) => {
        const sizesStr = p.sizes && Array.isArray(p.sizes) && p.sizes.length > 0 ? ` (متوفر بمقاسات متعددة)` : '';
        return `${i + 1}. **${p.name}**: بسعر ${p.price.toLocaleString('ar-EG')} ج.م ${p.oldPrice ? `(بدلاً من ${p.oldPrice.toLocaleString('ar-EG')} ج.م)` : ''}${sizesStr}\n${p.description || ''}`;
      }).join('\n\n');

      return setTimeout(() => {
        res.json({
          reply: `أهلاً بك يا فندم في موربيدو بد! ❤️ بناءً على استفسارك، إليك أفضل الخيارات المتاحة لدينا في المتجر حالياً:\n\n${listStr}\n\n✨ يمكنك اختيار مقاسك المفضل وإضافة المنتج مباشرة إلى سلة المشتريات والاستفادة من الشحن السريع والضمان المعتمد!`
        });
      }, 500);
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

  // Mimic typing delay
  setTimeout(() => {
    res.json({ reply: simulatedReply });
  }, 600);
}

// Groq AI Chatbot endpoint
app.post("/api/chat/groq", async (req, res) => {
  try {
    const { messages, products } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "الرجاء تقديم قائمة الرسائل بشكل صحيح." });
    }

    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    
    // If no API key, use simulation mode
    if (!GROQ_API_KEY) {
      console.warn("⚠️ Groq API key not found, using simulation mode");
      return simulateBotResponse(req, res);
    }

    const liveCatalogText = buildCatalogPrompt(products);

    const systemPrompt = `أنت "مساعد موربيدو الذكي للنوم والراحة"، خبير المبيعات والاستشارات الطبية والفنية الذكي والأول لشركة "موربيدو بد" (Morbido Bed)، المتخصصة في صناعة المراتب الطبية، والمفروشات الفندقية، والمخدات والوسائد الفاخرة في مصر.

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

تذكر دائماً أن تركز على إراحة العميل وتقديم ترشيحات دقيقة من قائمة المنتجات المتاحة.`;

    const formattedMessages = messages.map((m: any) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content || ""
    }));

    try {
      const response = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model: "openai/gpt-oss-20b",
          messages: [
            { role: "system", content: systemPrompt },
            ...formattedMessages
          ],
          temperature: 0.7,
          max_tokens: 512,
        },
        {
          headers: {
            Authorization: `Bearer ${GROQ_API_KEY}`,
            "Content-Type": "application/json",
          },
        }
      );

      const reply = response.data.choices[0]?.message?.content || "عذراً يا فندم، واجهت مشكلة في معالجة طلبك حالياً. هل يمكنك إعادة كتابة سؤالك؟";
      return res.json({ reply });
    } catch (apiError: any) {
      console.error("Groq API Error, falling back to simulation:", apiError.response?.data || apiError.message);
      return simulateBotResponse(req, res);
    }

  } catch (error: any) {
    console.error("Groq Chat API Error:", error.response?.data || error.message);
    return res.status(500).json({ error: "حدث خطأ أثناء التواصل مع خادم الذكاء الاصطناعي." });
  }
});

// AI Chatbot endpoint (Gemini)
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, apiKey: customApiKey, products } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "الرجاء تقديم قائمة الرسائل بشكل صحيح." });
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
      return simulateBotResponse(req, res);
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
    return simulateBotResponse(req, res);
  }
});
// Fawaterk Payment Gateway Proxy (server-side to avoid CORS)
app.post("/api/fawaterk/create-invoice", async (req, res) => {
  try {
    const apiToken = process.env.VITE_FAWATERK_API_TOKEN;
    if (!apiToken) {
      return res.status(500).json({ error: "Fawaterk API token is not configured." });
    }

    const { customerFirstName, customerLastName, customerPhone, customerAddress, cartTotal, cartItems } = req.body;

    // Clean phone number (ensure Egyptian mobile format: 01xxxxxxxxx)
    const cleanPhone = (customerPhone || "01000000000").replace(/\D/g, '');
    const validPhone = cleanPhone.length === 11 ? cleanPhone : "01000000000";

    const totalNum = Math.round(Number(cartTotal) || 0);

    // Build cart items such that sum(price * quantity) EXACTLY equals cartTotal (prevents Fawaterk 422 error)
    const items = (cartItems && cartItems.length > 0)
      ? cartItems.map((item: any) => ({
          name: String(item.name || "منتج موربيدو"),
          price: Number(item.price || totalNum),
          quantity: Number(item.quantity || 1)
        }))
      : [{ name: "مشتريات موربيدو بد", price: totalNum, quantity: 1 }];

    // Ensure total sum matches cartTotal
    const itemsSum = items.reduce((acc: number, item: any) => acc + (item.price * item.quantity), 0);
    if (itemsSum !== totalNum) {
      // Use single cart item with exact total to prevent Fawaterk math mismatch 422 error
      items.length = 0;
      items.push({
        name: "إجمالي طلب مشتريات موربيدو",
        price: totalNum,
        quantity: 1
      });
    }

    const payload = {
      cartTotal: totalNum,
      currency: "EGP",
      customer: {
        first_name: customerFirstName || "عميل",
        last_name: customerLastName || "موربيدو",
        email: "customer@morbido.com",
        phone: validPhone,
        address: customerAddress || "القاهرة"
      },
      redirectionUrls: {
        successUrl: "https://app.fawaterk.com",
        failUrl: "https://app.fawaterk.com",
        pendingUrl: "https://app.fawaterk.com"
      },
      cartItems: items
    };

    // Try invoiceInitPay first (generates direct payment URL)
    let response = await fetch("https://app.fawaterk.com/api/v2/invoiceInitPay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiToken}`
      },
      body: JSON.stringify(payload)
    });

    let result = await response.json();
    console.log("Fawaterk invoiceInitPay response:", JSON.stringify(result));

    // Fallback to createInvoiceLink if invoiceInitPay fails
    if (!response.ok || result.status !== "success") {
      response = await fetch("https://app.fawaterk.com/api/v2/createInvoiceLink", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiToken}`
        },
        body: JSON.stringify(payload)
      });
      result = await response.json();
      console.log("Fawaterk createInvoiceLink response:", JSON.stringify(result));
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

    return res.status(400).json({ error: "فشل في إنشاء رابط الدفع", details: result });
  } catch (error: any) {
    console.error("Fawaterk Proxy Error:", error.message);
    return res.status(500).json({ error: "خطأ في الاتصال ببوابة فواتيرك" });
  }
});

// Fawaterk Live Gateway Verification & Stats API
app.get("/api/fawaterk/live-stats", async (req, res) => {
  try {
    const apiToken = process.env.VITE_FAWATERK_API_TOKEN || "dba6b56df6d80dec4ea3c025f434c651b7d158f7a3fd8c70ad";

    const response = await fetch("https://app.fawaterk.com/api/v2/getPaymentmethods", {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiToken}`
      }
    });

    if (response.ok) {
      const data = await response.json();
      return res.json({
        status: "success",
        gatewayConnected: true,
        vendorKey: "FAWATERAK.28455",
        paymentMethods: data.data || [],
        message: "بوابة فواتيرك متصلة ومفعلة بنجاح"
      });
    }

    return res.status(response.status).json({ error: "فشل التحقق من مفتاح فواتيرك" });
  } catch (error: any) {
    console.error("Fawaterk Live Stats Error:", error.message);
    return res.status(500).json({ error: "خطأ أثناء الاتصال بسيرفر فواتيرك: " + error.message });
  }
});

// Configure Vite or Static Serve
async function setupServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("🚀 Running in DEVELOPMENT mode with Vite Middleware.");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("📦 Running in PRODUCTION mode serving static build.");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`✨ Server is listening on http://0.0.0.0:${PORT}`);
  });
}

setupServer();