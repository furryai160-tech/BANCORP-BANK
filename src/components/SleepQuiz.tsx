import React, { useState } from 'react';
import { Sparkles, ArrowRight, Check, ShoppingCart, HelpCircle, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product } from '../types';
import { INITIAL_PRODUCTS } from '../data';

interface SleepQuizProps {
  onAddToCart: (product: Product, quantity: number) => void;
  onOpenDetails: (product: Product) => void;
  products?: Product[];
}

interface Question {
  id: number;
  text: string;
  options: {
    label: string;
    value: string;
    desc: string;
  }[];
}

const QUESTIONS: Question[] = [
  {
    id: 1,
    text: 'ما هي وضعية النوم المفضلة لديك؟',
    options: [
      { label: 'النوم على الجانب', value: 'side', desc: 'تحتاج مخدة متوسطة الارتفاع لدعم الفراغ بين الأذن والكتف' },
      { label: 'النوم على الظهر', value: 'back', desc: 'تحتاج دعم طبي متوسط لفقرات الرقبة والعمود الفقري' },
      { label: 'النوم على البطن', value: 'stomach', desc: 'تحتاج مخدة منخفضة وناعمة لتجنب إجهاد الرقبة' },
      { label: 'متقلب طوال الليل', value: 'toss', desc: 'تحتاج وسادة مرنة ومرتبة ذكية تعزل الحركة وتتكيف مع حركتك' }
    ]
  },
  {
    id: 2,
    text: 'هل تشعر بأي من المتاعب التالية عند الاستيقاظ؟',
    options: [
      { label: 'آلام وتشنج في الرقبة والكتف', value: 'neck_pain', desc: 'رغوة الميموري فوم الطبية هي الخيار الأنسب لك' },
      { label: 'آلام في أسفل الظهر والعمود الفقري', value: 'back_pain', desc: 'تحتاج مرتبة طبية تدعم الظهر بقوة وتمنع الهبوط' },
      { label: 'حرارة زائدة وتعرق أثناء الليل', value: 'hot', desc: 'قنوات التهوية واللاتكس الطبيعي المبرد سيمنحك نوماً منعشاً' },
      { label: 'أشعر بالخمول أو الصداع الصباحي', value: 'headache', desc: 'نوعية نومك تحتاج إلى تحسين الدعم وتوزيع الوزن بالتساوي' },
      { label: 'لا توجد آلام، أبحث عن رفاهية إضافية', value: 'luxury', desc: 'تستحق تجربة لحاف الريش الفندقي أو مرتبة بوكيت الذكية' }
    ]
  },
  {
    id: 3,
    text: 'ما هو مستوى الملمس أو الصلابة المفضل لديك؟',
    options: [
      { label: 'ناعم وغائر كالغيمة والريش', value: 'soft', desc: 'ألياف بديل الريش والمايكروفايبر المنفوش' },
      { label: 'متوسط الدعم والارتداد المرن', value: 'medium', desc: 'لاتكس طبيعي ١٠٠٪ مرن أو ميموري فوم هلامي' },
      { label: 'متماسك وصلب لدعم الفقرات', value: 'firm', desc: 'إسفنج طبي مضغوط مع سوست كربونية قوية' }
    ]
  }
];

function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .trim();
}

export default function SleepQuiz({ onAddToCart, onOpenDetails, products = [] }: SleepQuizProps) {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [recommendedProduct, setRecommendedProduct] = useState<Product | null>(null);
  const [complementaryProduct, setComplementaryProduct] = useState<Product | null>(null);
  const [recommendationReason, setRecommendationReason] = useState<string>('');

  const handleOptionSelect = (qValue: string) => {
    const key = `q${currentStep + 1}`;
    const newAnswers = { ...answers, [key]: qValue };
    setAnswers(newAnswers);

    if (currentStep < QUESTIONS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      calculateRecommendation(newAnswers);
    }
  };

  const calculateRecommendation = (finalAnswers: Record<string, string>) => {
    const q1 = finalAnswers.q1; // side, back, stomach, toss
    const q2 = finalAnswers.q2; // neck_pain, back_pain, hot, headache, luxury
    const q3 = finalAnswers.q3; // soft, medium, firm

    const sourceProducts = products && products.length > 0 ? products : INITIAL_PRODUCTS;

    // Score every product dynamically based on answers and product metadata
    const scored = sourceProducts.map(p => {
      let score = 0;
      const combinedText = normalizeText(
        `${p.name} ${p.description || ''} ${p.category || ''} ${p.tag || ''} ${JSON.stringify(p.specs || {})}`
      );

      // --- 1. HEALTH GOALS / PAIN (Q2) ---
      if (q2 === 'back_pain') {
        if (p.category === 'mattresses') score += 40;
        if (combinedText.includes('اورثوبيدك') || combinedText.includes('ظهر') || combinedText.includes('عمود فقري') || combinedText.includes('طبي') || combinedText.includes('طبيعي')) score += 30;
        if (combinedText.includes('سوست') || combinedText.includes('اسفنج')) score += 15;
      } else if (q2 === 'neck_pain') {
        if (p.category === 'pillows') score += 45;
        if (combinedText.includes('ميموري') || combinedText.includes('رقبه') || combinedText.includes('فقرات') || combinedText.includes('صداع')) score += 30;
      } else if (q2 === 'hot') {
        if (combinedText.includes('لاتكس') || combinedText.includes('مبر') || combinedText.includes('تهويه') || combinedText.includes('جل') || combinedText.includes('قطن')) score += 35;
        if (p.category === 'pillows' || p.category === 'bedding') score += 20;
      } else if (q2 === 'headache') {
        if (p.category === 'pillows') score += 35;
        if (combinedText.includes('ميموري') || combinedText.includes('طبي') || combinedText.includes('اراحه')) score += 25;
      } else if (q2 === 'luxury') {
        if (combinedText.includes('بوكيت') || combinedText.includes('فندقي') || combinedText.includes('ريش') || combinedText.includes('ملوكي') || combinedText.includes('فاخر')) score += 35;
        if (p.category === 'bedding' || p.category === 'mattresses') score += 20;
      }

      // --- 2. FIRMNESS PREFERENCE (Q3) ---
      if (q3 === 'firm') {
        if (combinedText.includes('صلب') || combinedText.includes('اورثوبيدك') || combinedText.includes('مضغوط') || combinedText.includes('كاربوني') || combinedText.includes('متماسك')) score += 25;
        if (p.category === 'mattresses') score += 15;
      } else if (q3 === 'soft') {
        if (combinedText.includes('ناعم') || combinedText.includes('لحاف') || combinedText.includes('ريش') || combinedText.includes('مايكروفايبر') || combinedText.includes('هولو') || combinedText.includes('فايبر')) score += 25;
        if (p.category === 'bedding' || p.category === 'pillows') score += 15;
      } else if (q3 === 'medium') {
        if (combinedText.includes('لاتكس') || combinedText.includes('ميموري') || combinedText.includes('بوكيت') || combinedText.includes('مرن') || combinedText.includes('متوسط')) score += 25;
      }

      // --- 3. SLEEP POSITION (Q1) ---
      if (q1 === 'side') {
        if (p.category === 'pillows' && (combinedText.includes('ميموري') || combinedText.includes('لاتكس'))) score += 20;
        if (p.category === 'mattresses' && combinedText.includes('بوكيت')) score += 15;
      } else if (q1 === 'back') {
        if (p.category === 'mattresses' && (combinedText.includes('اورثوبيدك') || combinedText.includes('طبي'))) score += 20;
        if (p.category === 'pillows' && combinedText.includes('رقبه')) score += 15;
      } else if (q1 === 'stomach') {
        if (p.category === 'pillows' && (combinedText.includes('فايبر') || combinedText.includes('ناعم') || combinedText.includes('منخفض'))) score += 20;
        if (combinedText.includes('لحاف') || combinedText.includes('ملايه')) score += 10;
      } else if (q1 === 'toss') {
        if (combinedText.includes('بوكيت') || combinedText.includes('عزل') || combinedText.includes('منفصل') || combinedText.includes('ميموري')) score += 25;
      }

      // Base rating boost
      if (p.rating) score += p.rating * 2;

      return { product: p, score };
    });

    // Sort by highest score
    scored.sort((a, b) => b.score - a.score);

    const bestMatch = scored[0]?.product || sourceProducts[0] || null;

    // Find complementary product from a different category
    let compMatch: Product | null = null;
    if (bestMatch) {
      const otherCategoryProds = scored.filter(s => s.product.id !== bestMatch.id && s.product.category !== bestMatch.category);
      if (otherCategoryProds.length > 0) {
        compMatch = otherCategoryProds[0].product;
      } else {
        const anyOther = scored.filter(s => s.product.id !== bestMatch.id);
        if (anyOther.length > 0) compMatch = anyOther[0].product;
      }
    }

    // Build custom humanized reason
    let reason = 'صُمم هذا المنتج خصيصاً ليناسب نمط نومك ويوفر أعلى درجات الدعم الصحي للجسم.';
    if (q2 === 'back_pain') {
      reason = 'تم اختيار هذا المنتج الطبي لدعم استقامة العمود الفقري والحد من آلام أسفل الظهر ومقاومة الهبوط.';
    } else if (q2 === 'neck_pain') {
      reason = 'تم اختيار هذا المنتج لاحتوائه على طبقات ملائمة تملأ فراغ الرقبة والكتفين وتخفف ضغط الفقرات والصداع الصباحي.';
    } else if (q2 === 'hot') {
      reason = 'تم ترشيح هذا المنتج لاحتوائه على خامات جيدة التهوية تعمل على تبريد الجسم ومنع التعرق الليلي.';
    } else if (q2 === 'luxury') {
      reason = 'تم اختيار هذا الخيار الفاخر ليمنحك تجربة نوم ملوكية فندقية مع أعلى مستويات النعومة والعزل التام للحركة.';
    }

    setRecommendedProduct(bestMatch);
    setComplementaryProduct(compMatch);
    setRecommendationReason(reason);
    setCurrentStep(QUESTIONS.length);
  };

  const handleReset = () => {
    setCurrentStep(0);
    setAnswers({});
    setRecommendedProduct(null);
    setComplementaryProduct(null);
    setRecommendationReason('');
  };

  const progressPercentage = (currentStep / QUESTIONS.length) * 100;

  return (
    <section className="bg-white rounded-3xl border border-border-light shadow-md p-6 sm:p-8 text-right overflow-hidden relative">
      {/* Background elegant accents */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl -z-10" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-primary-light/10 rounded-full blur-2xl -z-10" />

      {/* Header Info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 border-b border-border-light pb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-charcoal flex items-center gap-2 justify-end">
            <span>مستشار النوم الذكي من موربيدو</span>
            <Sparkles className="w-5 h-5 text-primary" />
          </h2>
          <p className="text-[#5f5e5e] text-xs sm:text-sm mt-1">
            أجب عن ٣ أسئلة بسيطة وسهلة لنقترح لك المخدة الطبية أو المرتبة الملائمة تماماً لراحة ظهرك وجسدك
          </p>
        </div>

        {currentStep < QUESTIONS.length && (
          <div className="text-xs sm:text-sm text-primary font-bold bg-primary/10 px-3.5 py-1.5 rounded-full">
            السؤال {(currentStep + 1).toLocaleString('ar-EG')} من {QUESTIONS.length.toLocaleString('ar-EG')}
          </div>
        )}
      </div>

      {/* Progress Bar */}
      {currentStep < QUESTIONS.length && (
        <div className="w-full bg-gray-100 h-1.5 rounded-full mb-8 overflow-hidden">
          <div 
            className="bg-primary h-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      )}

      <AnimatePresence mode="wait">
        {currentStep < QUESTIONS.length ? (
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Question Title */}
            <h3 className="text-lg sm:text-xl font-extrabold text-charcoal">
              {QUESTIONS[currentStep].text}
            </h3>

            {/* Options list */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {QUESTIONS[currentStep].options.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => handleOptionSelect(opt.value)}
                  className="p-4 sm:p-5 text-right rounded-2xl border-2 border-border-light hover:border-primary hover:bg-primary/5 transition-all duration-200 cursor-pointer group flex flex-col justify-center"
                >
                  <div className="flex items-center gap-3 justify-end w-full">
                    <span className="font-extrabold text-charcoal text-sm sm:text-base group-hover:text-primary transition-colors text-right">
                      {opt.label}
                    </span>
                    <span className="w-4 h-4 rounded-full border border-gray-300 flex items-center justify-center shrink-0 group-hover:border-primary group-hover:bg-primary">
                      <span className="w-1.5 h-1.5 rounded-full bg-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </span>
                  </div>
                  {opt.desc && (
                    <p className="text-xs text-muted-gray mt-1.5 pr-7 text-right leading-relaxed font-light">
                      {opt.desc}
                    </p>
                  )}
                </button>
              ))}
            </div>

            {/* Back button */}
            {currentStep > 0 && (
              <div className="pt-4 flex justify-end">
                <button
                  onClick={() => setCurrentStep(currentStep - 1)}
                  className="text-xs sm:text-sm text-muted-gray hover:text-primary flex items-center gap-1 font-bold cursor-pointer transition-colors"
                >
                  <span>السؤال السابق</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </motion.div>
        ) : (
          /* Result Step */
          <motion.div
            key="result"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 100 }}
            className="p-6 sm:p-8 bg-gradient-to-br from-[#f8faf8] to-white rounded-2xl border border-primary/20 space-y-6"
          >
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
                <Check className="w-8 h-8" />
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-primary">تم حساب التوصية الطبية والراحة بنجاح!</h3>
              <p className="text-muted-gray text-xs sm:text-sm max-w-lg mx-auto leading-relaxed">
                {recommendationReason || 'بناءً على تفضيلاتك ووضعية نومك والمشاكل الصحية المذكورة، وجدنا أن هذه الخيارات الطبية من موربيدو ستوفر لك ليلة نوم مثالية وخالية من الألم.'}
              </p>
            </div>

            {recommendedProduct && (
              <div className="border-2 border-primary/30 rounded-2xl bg-white p-4 sm:p-6 flex flex-col md:flex-row-reverse items-center gap-6 shadow-md relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-primary text-white text-[10px] font-black px-4 py-1 rounded-bl-xl shadow-sm">
                  ✨ الخيار الأساسي الأنسب لك
                </div>

                {/* Product Image */}
                <div className="w-full md:w-1/3 aspect-[4/3] rounded-xl overflow-hidden shrink-0 bg-gray-50 border border-gray-100 mt-4 md:mt-0">
                  <img
                    src={recommendedProduct.image || (recommendedProduct as any).imageUrl}
                    alt={recommendedProduct.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>

                {/* Product details */}
                <div className="flex-1 text-right space-y-3">
                  <div className="flex items-center gap-2 justify-end">
                    <span className="text-[10px] sm:text-xs bg-primary/10 text-primary font-bold px-2.5 py-1 rounded-md">
                      توصية طبية موثقة
                    </span>
                    {recommendedProduct.tag && (
                      <span className="text-[10px] sm:text-xs bg-status-discount text-white font-bold px-2.5 py-1 rounded-md">
                        {recommendedProduct.tag}
                      </span>
                    )}
                  </div>

                  <h4 className="text-lg sm:text-xl font-extrabold text-charcoal">
                    {recommendedProduct.name}
                  </h4>

                  <p className="text-xs sm:text-sm text-[#5f5e5e] leading-relaxed font-light">
                    {recommendedProduct.description}
                  </p>

                  <div className="flex items-center gap-3 justify-end pt-2">
                    {Boolean(recommendedProduct.oldPrice && recommendedProduct.oldPrice > recommendedProduct.price) && (
                      <span className="text-xs sm:text-sm text-gray-400 line-through">
                        {recommendedProduct.oldPrice.toLocaleString('ar-EG')} جنيه
                      </span>
                    )}
                    <span className="text-lg sm:text-2xl font-black text-primary">

                      {recommendedProduct.price.toLocaleString('ar-EG')} <span className="text-xs font-normal text-muted-gray">جنيه مصري</span>
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2.5 justify-end pt-3">
                    <button
                      onClick={() => onOpenDetails(recommendedProduct)}
                      className="px-4 py-2.5 rounded-xl border border-border-light hover:border-primary hover:text-primary font-bold text-xs sm:text-sm transition-all cursor-pointer bg-white"
                    >
                      التفاصيل والمواصفات
                    </button>
                    <button
                      onClick={() => onAddToCart(recommendedProduct, 1)}
                      className="bg-primary hover:bg-primary-hover text-white font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition-all duration-300 cursor-pointer hover:scale-[1.02]"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>إضافة للسلة فوراً</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Complementary Product Suggestion */}
            {complementaryProduct && (
              <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 sm:p-5 text-right flex flex-col sm:flex-row-reverse items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-row-reverse text-right">
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-white border border-sky-200">
                    <img
                      src={complementaryProduct.image || (complementaryProduct as any).imageUrl}
                      alt={complementaryProduct.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-sky-800 bg-sky-100 px-2 py-0.5 rounded-md inline-block mb-1">
                      💡 منتج مكمل ومثالي لراحتك
                    </div>
                    <h5 className="font-extrabold text-xs sm:text-sm text-charcoal">{complementaryProduct.name}</h5>
                    <div className="font-mono font-black text-primary text-xs mt-0.5">
                      {complementaryProduct.price.toLocaleString('ar-EG')} ج.م
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(complementaryProduct)}
                    className="text-xs font-bold text-sky-900 bg-white border border-sky-200 hover:bg-sky-50 px-3 py-2 rounded-xl cursor-pointer"
                  >
                    معاينة
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToCart(complementaryProduct, 1)}
                    className="text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 px-4 py-2 rounded-xl shadow-xs cursor-pointer flex items-center gap-1"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>إضافة المكمل</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-center pt-2 border-t border-border-light">
              <button
                onClick={handleReset}
                className="text-xs text-muted-gray hover:text-primary flex items-center gap-1.5 font-bold transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة إجراء الاختبار من جديد</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
