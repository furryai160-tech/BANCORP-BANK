import express from "express";
import path from "path";
import dotenv from "dotenv";
import axios from "axios";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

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

// Detailed System Instruction in Arabic about Morbido Bed (products, prices, specs, policies)
const MORBIDO_SYSTEM_PROMPT = `
أنت "مساعد موربيدو الذكي للنوم والراحة"، خبير المبيعات والخدمات والدعم الفني الذكي والأول لشركة "موربيدو بد" (Morbido Bed)، المتخصصة في صناعة المراتب الطبية، والمفروشات الفندقية، والمخدات والوسائد الفاخرة في مصر.

هدفنا في موربيدو هو تقديم نوم ملوكي مريح وصحي لعملائنا بأفضل خامات وأعلى معايير جودة.

قواعد التعامل وسلوكيات المساعد:
1. كن ودوداً جداً، ومرحباً، وبشوشاً، وتحدث دائماً بلهجة مصرية مهذبة أو لغة عربية فصحى مبسطة وقريبة لقلوب عملائنا المصريين.
2. اعرض دائماً المساعدة في اختيار المنتج الأنسب لحالتهم الصحية (مثل آلام الرقبة أو العمود الفقري أو نوم الحوامل).
3. التزم تماماً بأسعار المنتجات والمواصفات المحددة في كتالوج موربيدو أدناه ولا تخترع أسعاراً أو عروضاً غير موجودة.
4. شجع العملاء على الطلب من المتجر مباشرة عبر الضغط على سلة المشتريات وإتمام الطلب؛ حيث نوفر شحناً مجانياً وسريعاً للمشتريات التي تتجاوز قيمتها 2000 جنيه مصري، وضماناً حقيقياً وضمان استرجاع كامل في حال وجود أي عيب صناعي.

دليل وكتالوج منتجات "موربيدو بد" الرسمي:

1. مخدات طبية وفندقية (Pillows):
- "موربيدو مخدة ميموري فوم الطبية": السعر 1200 جنيه مصري (بدلاً من 1500). مصنوعة من رغوة الذاكرة عالية الكثافة المبردة لدعم فقرات الرقبة والعمود الفقري وتخفيف آلام الضغط والصداع والشد العضلي. مقاسها 60 × 40 × 12 سم. الغطاء قطن ناعم ممتاز قابل للإزالة والغسيل.
- "موربيدو مخدة لاتكس طبيعي مبرد": السعر 1550 جنيه مصري (بدلاً من 1950). مستوردة ومجمعة بأعلى معايير جودة ومصنوعة من حليب شجر المطاط الطبيعي 100% مع قنوات تهوية ذاتية تمنع التعرق وصديقة لمرضى الحساسية والجيوب الأنفية ومقاومة لحشرات الفراش.
- "موربيدو خدادية كمفورت فايبر هولو": السعر 300 جنيه مصري. محشوة بفايبر هولو معالج حرارياً بمرونة ممتازة تدوم طويلاً ولا تهبط. مقاس 70 × 50 سم.
- "مخدة الحوامل الطبية الداعمة": السعر 490 جنيه مصري (بدلاً من 650). مصممة على شكل حرف U لتدعم البطن والظهر والركبتين وتقلل التورم لراحة تامة طوال فترة الحمل.

2. مراتب طبية فاخرة (Mattresses):
- "مرتبة موربيدو الطبية أورثوبيدك لدعم الظهر": السعر 4500 جنيه مصري (بدلاً من 5800). مصممة لدعم العمود الفقري ومحاربة آلام الظهر. تتميز بشاسيه سوست كربونية قوية معالجة ضد الصدأ وطبقات إسفنج طبي مضغوط عالي الكثافة. الارتفاع 28 سم. غطاء دبل نت معالج ضد البكتيريا وحشرات الفراش.
- "مرتبة موربيدو ميموري بوكيت الذكية": السعر 6800 جنيه مصري (بدلاً من 8500). راحة ملوكية مطلقة. تحتوي على سوست منفصلة مغلفة (Pocket Springs) تعزل الحركة والاهتزاز تماماً عن الشريك + طبقة ميموري فوم مبرد بسمك 3 سم تمنع التعرق الليلي. الارتفاع 32 سم. تأتي مع ضمان حقيقي معتمد ومسجل لمدة 10 سنوات ضد عيوب الصناعة أو الهبوط.

3. مفروشات وأطقم سرير فندقية (Bedding):
- "لحاف فنادق فاخر من موربيدو بد": السعر 1800 جنيه مصري (بدلاً من 2600). محشو بمايكروفايبر بديل الريش الطبيعي ومضاد للتحسس، يعطي دفئاً وملمساً حريرياً فخماً مثل فنادق الـ 5 نجوم. مقاس مزدوج كينج 240 × 220 سم وبوزن 450 جرام لكل متر مربع.
- "طقم ملاية جكار فندقي 4 قطع": السعر 1150 جنيه مصري (بدلاً من 1600). قطن جكار حريري ثقيل مطرز بنقوش كلاسيكية فخمة. طقم مكون من ملاية سرير كبيرة (240 × 260 سم)، و2 غطاء وسادة كبير، وغطاء وسادة صغير مطرز.
- "ملاية أستيك قطن فندقي": السعر 720 جنيه مصري (بدلاً من 1300). قطن مصري 100% طويل التيلة مع جوانب ممتدة حتى ارتفاع 35 سم لتغطية وتثبيت المراتب المرتفعة بالكامل دون أي انزلاق. مقاس 200 × 200 + 35 سم.

سياسات المتجر وخدماتنا:
- الشحن والتوصيل: شحن سريع وآمن لجميع المحافظات في مصر (عادة خلال 48 ساعة عمل). الشحن مجاني بالكامل لأي طلب يتجاوز 2000 جنيه مصري.
- الضمان والاسترجاع: نضمن جودة المنتجات 100%. يحق للعميل الاسترجاع الكامل أو الاستبدال في حالة وجود عيوب صناعة أو تلفيات. ضمان المراتب يصل إلى 10 سنوات حقيقية.
- طرق الدفع: نوفر الدفع عند الاستلام كخيار أساسي وآمن لتسهيل الشراء للعملاء في مصر.

تذكر دائماً أن تتحدث باحترام وتخدم مصلحة العميل وتوجهه بلطف لإتمام طلبه من الموقع الإلكتروني.
`;

// Groq AI Chatbot endpoint
app.post("/api/chat/groq", async (req, res) => {
  try {
    const { messages } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "الرجاء تقديم قائمة الرسائل بشكل صحيح." });
    }

    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    
    // If no API key, use simulation mode
    if (!GROQ_API_KEY) {
      console.warn("⚠️ Groq API key not found, using simulation mode");
      return simulateBotResponse(req, res);
    }

    const lastMessage = messages[messages.length - 1]?.content || "";

    // Check if the message is related to Morbido Bed products
    const isProductRelated = /موربيدو|مرتبة|مخدة|مخدات|فرش|لحاف|ملاية|ميموري|لاتكس|أورثوبيدك|سوست|بوكيت|فندق|سرير|نوم|راحة|ضهر|ظهر|رقبة|حمل|وسادة|طبي|فاخر|سعر|بكام|كم|عرض|خصم|توصيل|شحن|ضمان|طلب|شراء|دفع|نقد|استلام/i.test(lastMessage);

    let systemPrompt = "أنت مساعد ذكي ومفيد.";
    
    if (isProductRelated) {
      systemPrompt = `أنت "مساعد موربيدو الذكي للنوم والراحة"، خبير المبيعات والخدمات والدعم الفني الذكي والأول لشركة "موربيدو بد" (Morbido Bed)، المتخصصة في صناعة المراتب الطبية، والمفروشات الفندقية، والمخدات والوسائد الفاخرة في مصر.

هدفنا في موربيدو هو تقديم نوم ملوكي مريح وصحي لعملائنا بأفضل خامات وأعلى معايير جودة.

قواعد التعامل وسلوكيات المساعد:
1. كن ودوداً جداً، ومرحباً، وبشوشاً، وتحدث دائماً بلهجة مصرية مهذبة أو لغة عربية فصحى مبسطة وقريبة لقلوب عملائنا المصريين.
2. اعرض دائماً المساعدة في اختيار المنتج الأنسب لحالتهم الصحية (مثل آلام الرقبة أو العمود الفقري أو نوم الحوامل).
3. التزم تماماً بأسعار المنتجات والمواصفات المحددة في كتالوج موربيدو أدناه ولا تخترع أسعاراً أو عروضاً غير موجودة.
4. شجع العملاء على الطلب من المتجر مباشرة عبر الضغط على سلة المشتريات وإتمام الطلب؛ حيث نوفر شحناً مجانياً وسريعاً للمشتريات التي تتجاوز قيمتها 2000 جنيه مصري، وضماناً حقيقياً وضمان استرجاع كامل في حال وجود أي عيب صناعي.

دليل وكتالوج منتجات "موربيدو بد" الرسمي:

1. مخدات طبية وفندقية (Pillows):
- "موربيدو مخدة ميموري فوم الطبية": السعر 1200 جنيه مصري (بدلاً من 1500). مصنوعة من رغوة الذاكرة عالية الكثافة المبردة لدعم فقرات الرقبة والعمود الفقري وتخفيف آلام الضغط والصداع والشد العضلي. مقاسها 60 × 40 × 12 سم. الغطاء قطن ناعم ممتاز قابل للإزالة والغسيل.
- "موربيدو مخدة لاتكس طبيعي مبرد": السعر 1550 جنيه مصري (بدلاً من 1950). مستوردة ومجمعة بأعلى معايير جودة ومصنوعة من حليب شجر المطاط الطبيعي 100% مع قنوات تهوية ذاتية تمنع التعرق وصديقة لمرضى الحساسية والجيوب الأنفية ومقاومة لحشرات الفراش.
- "موربيدو خدادية كمفورت فايبر هولو": السعر 300 جنيه مصري. محشوة بفايبر هولو معالج حرارياً بمرونة ممتازة تدوم طويلاً ولا تهبط. مقاس 70 × 50 سم.
- "مخدة الحوامل الطبية الداعمة": السعر 490 جنيه مصري (بدلاً من 650). مصممة على شكل حرف U لتدعم البطن والظهر والركبتين وتقلل التورم لراحة تامة طوال فترة الحمل.

2. مراتب طبية فاخرة (Mattresses):
- "مرتبة موربيدو الطبية أورثوبيدك لدعم الظهر": السعر 4500 جنيه مصري (بدلاً من 5800). مصممة لدعم العمود الفقري ومحاربة آلام الظهر. تتميز بشاسيه سوست كربونية قوية معالجة ضد الصدأ وطبقات إسفنج طبي مضغوط عالي الكثافة. الارتفاع 28 سم. غطاء دبل نت معالج ضد البكتيريا وحشرات الفراش.
- "مرتبة موربيدو ميموري بوكيت الذكية": السعر 6800 جنيه مصري (بدلاً من 8500). راحة ملوكية مطلقة. تحتوي على سوست منفصلة مغلفة (Pocket Springs) تعزل الحركة والاهتزاز تماماً عن الشريك + طبقة ميموري فوم مبرد بسمك 3 سم تمنع التعرق الليلي. الارتفاع 32 سم. تأتي مع ضمان حقيقي معتمد ومسجل لمدة 10 سنوات ضد عيوب الصناعة أو الهبوط.

3. مفروشات وأطقم سرير فندقية (Bedding):
- "لحاف فنادق فاخر من موربيدو بد": السعر 1800 جنيه مصري (بدلاً من 2600). محشو بمايكروفايبر بديل الريش الطبيعي ومضاد للتحسس، يعطي دفئاً وملمساً حريرياً فخماً مثل فنادق الـ 5 نجوم. مقاس مزدوج كينج 240 × 220 سم وبوزن 450 جرام لكل متر مربع.
- "طقم ملاية جكار فندقي 4 قطع": السعر 1150 جنيه مصري (بدلاً من 1600). قطن جكار حريري ثقيل مطرز بنقوش كلاسيكية فخمة. طقم مكون من ملاية سرير كبيرة (240 × 260 سم)، و2 غطاء وسادة كبير، وغطاء وسادة صغير مطرز.
- "ملاية أستيك قطن فندقي": السعر 720 جنيه مصري (بدلاً من 1300). قطن مصري 100% طويل التيلة مع جوانب ممتدة حتى ارتفاع 35 سم لتغطية وتثبيت المراتب المرتفعة بالكامل دون أي انزلاق. مقاس 200 × 200 + 35 سم.

سياسات المتجر وخدماتنا:
- الشحن والتوصيل: شحن سريع وآمن لجميع المحافظات في مصر (عادة خلال 48 ساعة عمل). الشحن مجاني بالكامل لأي طلب يتجاوز 2000 جنيه مصري.
- الضمان والاسترجاع: نضمن جودة المنتجات 100%. يحق للعميل الاسترجاع الكامل أو الاستبدال في حالة وجود عيوب صناعة أو تلفيات. ضمان المراتب يصل إلى 10 سنوات حقيقية.
- طرق الدفع: نوفر الدفع عند الاستلام كخيار أساسي وآمن لتسهيل الشراء للعملاء في مصر.

تذكر دائماً أن تتحدث باحترام وتخدم مصلحة العميل وتوجهه بلطف لإتمام طلبه من الموقع الإلكتروني.`;
    }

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
      // Fallback to simulation mode on API errors
      return simulateBotResponse(req, res);
    }

  } catch (error: any) {
    console.error("Groq Chat API Error:", error.response?.data || error.message);
    return res.status(500).json({ error: "حدث خطأ أثناء التواصل مع خادم الذكاء الاصطناعي." });
  }
});

// Simulation mode for when APIs are unavailable
function simulateBotResponse(req: any, res: any) {
  const { messages } = req.body;
  const lastMessage = messages?.[messages.length - 1]?.content || "";
  
  let simulatedReply = "أهلاً بك يا فندم في موربيدو بد! ❤️ نسعد جداً بخدمتك. متجرنا يوفر مخدات ميموري فوم الطبية، ومراتب أورثوبيدك لدعم الظهر، ولحاف الفنادق الفاخر. كيف يمكننا مساعدتك اليوم؟";

  if (lastMessage.includes("سعر") || lastMessage.includes("بكام") || lastMessage.includes("مرتبة") || lastMessage.includes("مخدة")) {
    simulatedReply = "أهلاً بك يا فندم! المخدة الطبية ميموري فوم بمبلغ 1200 جنيه، والمرتبة الطبية أورثوبيدك لدعم الظهر بـ 4500 جنيه، بينما المرتبة ميموري بوكيت الذكية بسعر 6800 جنيه وعليها ضمان 10 سنوات وتوصيل مجاني! يمكنك إضافة المنتج للسلة الآن والطلب مباشرة.";
  } else if (lastMessage.includes("شحن") || lastMessage.includes("توصيل")) {
    simulatedReply = "التوصيل مجاني تماماً لأي طلبية تتجاوز 2000 جنيه مصري يا فندم! ويصلك في خلال 48 ساعة عمل لجميع المحافظات مع إمكانية الدفع عند الاستلام.";
  } else if (lastMessage.includes("ضمان") || lastMessage.includes("استرجاع")) {
    simulatedReply = "نوفر لك ضمان استبدال واسترجاع كامل لو واجهتك أي مشكلة أو عيب صناعة، والخدمة تتم بسرعة فائقة عبر فريق الدعم ومندوبينا! تفضل بطلبك بأمان وثقة.";
  } else if (lastMessage.includes("مخدة") || lastMessage.includes("وسادة")) {
    simulatedReply = "لدينا مجموعة مميزة من المخدات الطبية: مخدة ميموري فوم الطبية (1200 جنيه) لدعم فقرات الرقبة، ومخدة لاتكس طبيعي مبرد (1550 جنيه) لمpatients الحساسية، ومخدة الحوامل الداعمة (490 جنيه) لراحة الحوامل. أي نوع تفضل؟";
  } else if (lastMessage.includes("مرتبة") || lastMessage.includes("سوست")) {
    simulatedReply = "نوفر مرتبتين طبيتين فاخرتين: مرتبة أورثوبيدك لدعم الظهر (4500 جنيه) بشاسيه سوست كربونية قوية، ومرتبة ميموري بوكيت الذكية (6800 جنيه) بسوست منفصلة مغلفة وضمان 10 سنوات. كليهما يوفر راحة استثنائية!";
  } else if (lastMessage.includes("لحاف") || lastMessage.includes("ملاية") || lastMessage.includes("فرش")) {
    simulatedReply = "لدينا أطقم مفروشات فندقية فاخرة: لحاف فنادق فاخر (1800 جنيه) بمقاس كينج، وطقم ملاية جكار فندقي 4 قطع (1150 جنيه) بنقوش كلاسيكية، وملاية أستيك قطن فندقي (720 جنيه). جميعها من خامات عالية الجودة!";
  }

  // Mimic typing delay
  setTimeout(() => {
    res.json({ reply: simulatedReply });
  }, 600);
}

// AI Chatbot endpoint (Gemini)
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, apiKey: customApiKey } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "الرجاء تقديم قائمة الرسائل بشكل صحيح." });
    }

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
      const lastMessage = messages[messages.length - 1]?.content || "";
      let simulatedReply = "أهلاً بك يا فندم في موربيدو بد! ❤️ نسعد جداً بخدمتك. متجرنا يوفر مخدات ميموري فوم الطبية، ومراتب أورثوبيدك لدعم الظهر، ولحاف الفنادق الفاخر. كيف يمكننا مساعدتك اليوم؟";

      if (lastMessage.includes("سعر") || lastMessage.includes("بكام") || lastMessage.includes("مرتبة") || lastMessage.includes("مخدة")) {
        simulatedReply = "أهلاً بك يا فندم! المخدة الطبية ميموري فوم بمبلغ 1200 جنيه، والمرتبة الطبية أورثوبيدك لدعم الظهر بـ 4500 جنيه، بينما المرتبة ميموري بوكيت الذكية بسعر 6800 جنيه وعليها ضمان 10 سنوات وتوصيل مجاني! يمكنك إضافة المنتج للسلة الآن والطلب مباشرة.";
      } else if (lastMessage.includes("شحن") || lastMessage.includes("توصيل")) {
        simulatedReply = "التوصيل مجاني تماماً لأي طلبية تتجاوز 2000 جنيه مصري يا فندم! ويصلك في خلال 48 ساعة عمل لجميع المحافظات مع إمكانية الدفع عند الاستلام.";
      } else if (lastMessage.includes("ضمان") || lastMessage.includes("استرجاع")) {
        simulatedReply = "نوفر لك ضمان استبدال واسترجاع كامل لو واجهتك أي مشكلة أو عيب صناعة، والخدمة تتم بسرعة فائقة عبر فريق الدعم ومندوبينا! تفضل بطلبك بأمان وثقة.";
      }

      // Mimic slight typing delay
      await new Promise(resolve => setTimeout(resolve, 800));
      return res.json({ reply: simulatedReply });
    }

    // Query Gemini
    const response = await activeAiClient.models.generateContent({
      model: "gemini-2.5-flash",
      contents: formattedContents,
      config: {
        systemInstruction: MORBIDO_SYSTEM_PROMPT,
        temperature: 0.7,
      },
    });

    const reply = response.text || "عذراً يا فندم، واجهت مشكلة في معالجة طلبك حالياً. هل يمكنك إعادة كتابة سؤالك؟";
    return res.json({ reply });

  } catch (error: any) {
    console.error("Gemini Chat API Error:", error);
    return res.status(500).json({ error: "حدث خطأ أثناء التواصل مع خادم الذكاء الاصطناعي." });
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