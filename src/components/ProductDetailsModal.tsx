import { useState, useMemo, useEffect } from 'react';
import { 
  X, ShoppingCart, Plus, Minus, Star, CheckCircle, Shield, Share2, 
  Link, Check, Ruler, Layers, Sparkles, CheckCircle2, Sliders, Send,
  Phone, User, MessageSquare, AlertCircle, Sparkle
} from 'lucide-react';
import { Product, CustomSizePricingConfig, CustomSizeRequest } from '../types';
import { getProductAvailableSizes, calculateCustomSizePrice, DEFAULT_CUSTOM_SIZE_CONFIG } from '../data';
import { sendTelegramCustomSizeNotification } from '../lib/telegram';
import { saveCustomSizeRequestToSupabase } from '../lib/supabase';

interface ProductDetailsModalProps {
  product: Product;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number, selectedSize?: string, customPrice?: number) => void;
  onAddMultipleToCart?: (items: { product: Product; quantity: number; selectedSize?: string; customPrice?: number }[]) => void;
  initialSize?: string;
  customSizeConfig?: CustomSizePricingConfig;
  currentUser?: any;
}

export default function ProductDetailsModal({
  product,
  onClose,
  onAddToCart,
  onAddMultipleToCart,
  initialSize,
  customSizeConfig,
  currentUser,
}: ProductDetailsModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [copied, setCopied] = useState(false);

  const activeCustomConfig = customSizeConfig || DEFAULT_CUSTOM_SIZE_CONFIG;

  // Compute available sizes
  const availableSizes = useMemo(() => getProductAvailableSizes(product), [product]);

  // Mode: 'single' (اختيار مقاس محدد) or 'multi' (طلب عدة مقاسات معاً)
  const [selectionMode, setSelectionMode] = useState<'single' | 'multi'>('single');

  // Single size selection
  const [selectedSize, setSelectedSize] = useState<string | undefined>(() => {
    if (initialSize) return initialSize;
    return availableSizes.length > 0 ? availableSizes[0].size : undefined;
  });

  // Custom size states
  const [isCustomSize, setIsCustomSize] = useState<boolean>(false);
  const [customWidth, setCustomWidth] = useState<string>('160');
  const [customLength, setCustomLength] = useState<string>('195');
  const [customHeight, setCustomHeight] = useState<string>('27');

  // Custom size customer details for sending to Admin Bot
  const [customCustName, setCustomCustName] = useState<string>(() => currentUser?.name || '');
  const [customCustPhone, setCustomCustPhone] = useState<string>(() => currentUser?.phone || '');
  const [customNotes, setCustomNotes] = useState<string>('');
  const [isSendingToAdmin, setIsSendingToAdmin] = useState<boolean>(false);
  const [customSendSuccess, setCustomSendSuccess] = useState<string | null>(null);
  const [customSendError, setCustomSendError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      if (!customCustName && currentUser.name) setCustomCustName(currentUser.name);
      if (!customCustPhone && currentUser.phone) setCustomCustPhone(currentUser.phone);
    }
  }, [currentUser]);

  // Multi-size quantities dictionary: { [sizeName]: quantity }
  const [multiQuantities, setMultiQuantities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    availableSizes.forEach(s => {
      initial[s.size] = 0;
    });
    // Pre-fill initialSize if provided
    if (initialSize && initial[initialSize] !== undefined) {
      initial[initialSize] = 1;
    } else if (availableSizes.length > 0) {
      initial[availableSizes[0].size] = 1;
    }
    return initial;
  });

  // Custom size in multi-mode
  const [includeCustomInMulti, setIncludeCustomInMulti] = useState<boolean>(false);
  const [multiCustomQty, setMultiCustomQty] = useState<number>(1);

  // Custom size dimension string
  const customSizeString = `تفصيل خاص: ${customWidth}×${customLength} سم (ارتفاع ${customHeight} سم)`;

  // Dynamic calculated price for custom size based on Admin custom pricing rules
  const customEstimatedPrice = useMemo(() => {
    const w = parseFloat(customWidth) || 160;
    const l = parseFloat(customLength) || 195;
    const h = parseFloat(customHeight) || 27;
    return calculateCustomSizePrice(product, w, l, h, activeCustomConfig);
  }, [product, customWidth, customLength, customHeight, activeCustomConfig]);

  // Active prices for single mode
  const activePrice = isCustomSize
    ? customEstimatedPrice
    : (selectedSize && availableSizes.length > 0)
      ? (availableSizes.find(s => s.size === selectedSize)?.price ?? product.price)
      : product.price;

  const activeOldPrice = isCustomSize
    ? undefined
    : (selectedSize && availableSizes.length > 0)
      ? (availableSizes.find(s => s.size === selectedSize)?.oldPrice ?? product.oldPrice)
      : product.oldPrice;

  // Multi-mode calculations
  const multiTotalQty = useMemo(() => {
    let total = Object.values(multiQuantities).reduce<number>((a, b) => a + Number(b), 0);
    if (includeCustomInMulti && multiCustomQty > 0) {
      total += multiCustomQty;
    }
    return total;
  }, [multiQuantities, includeCustomInMulti, multiCustomQty]);

  const multiTotalPrice = useMemo(() => {
    let total = 0;
    availableSizes.forEach(s => {
      const q = multiQuantities[s.size] || 0;
      if (q > 0) {
        total += s.price * q;
      }
    });
    if (includeCustomInMulti && multiCustomQty > 0) {
      total += customEstimatedPrice * multiCustomQty;
    }
    return total;
  }, [availableSizes, multiQuantities, includeCustomInMulti, multiCustomQty, customEstimatedPrice]);

  const incrementMulti = (sizeName: string) => {
    setMultiQuantities(prev => ({
      ...prev,
      [sizeName]: (prev[sizeName] || 0) + 1,
    }));
  };

  const decrementMulti = (sizeName: string) => {
    setMultiQuantities(prev => ({
      ...prev,
      [sizeName]: Math.max(0, (prev[sizeName] || 0) - 1),
    }));
  };

  const handleCopyLink = () => {
    const shareUrl = window.location.href;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Submit Single Size to Cart
  const handleAddSingle = () => {
    const finalSize = isCustomSize ? customSizeString : selectedSize;
    const finalPrice = isCustomSize ? customEstimatedPrice : undefined;
    onAddToCart(product, quantity, finalSize, finalPrice);
    onClose();
  };

  // Submit Multi Sizes to Cart
  const handleAddMulti = () => {
    const itemsToAdd: { product: Product; quantity: number; selectedSize?: string; customPrice?: number }[] = [];

    availableSizes.forEach(s => {
      const q = multiQuantities[s.size] || 0;
      if (q > 0) {
        itemsToAdd.push({
          product,
          quantity: q,
          selectedSize: s.size,
          customPrice: s.price,
        });
      }
    });

    if (includeCustomInMulti && multiCustomQty > 0) {
      itemsToAdd.push({
        product,
        quantity: multiCustomQty,
        selectedSize: customSizeString,
        customPrice: customEstimatedPrice,
      });
    }

    if (itemsToAdd.length === 0) return;

    if (onAddMultipleToCart) {
      onAddMultipleToCart(itemsToAdd);
    } else {
      itemsToAdd.forEach(it => onAddToCart(it.product, it.quantity, it.selectedSize, it.customPrice));
    }
    onClose();
  };

  // Send Custom Size Request Directly to Admin Telegram Bot
  const handleSendCustomRequestToAdmin = async () => {
    setCustomSendError(null);
    setCustomSendSuccess(null);

    if (!customCustName.trim()) {
      setCustomSendError('يرجى إدخال اسمك لتسجيل طلب المقاس الخاص.');
      return;
    }

    const cleanPhone = customCustPhone.trim().replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      setCustomSendError('يرجى إدخال رقم موبايل فعال (مثال: 01012345678) لنتواصل معك.');
      return;
    }

    const w = parseFloat(customWidth) || 160;
    const l = parseFloat(customLength) || 195;
    const h = parseFloat(customHeight) || 27;

    const requestObj: CustomSizeRequest = {
      id: 'CUST-' + Math.floor(100000 + Math.random() * 900000),
      customerName: customCustName.trim(),
      phone: cleanPhone,
      productName: product.name,
      productId: product.id,
      category: product.category,
      widthCm: w,
      lengthCm: l,
      heightCm: h,
      estimatedPrice: customEstimatedPrice,
      notes: customNotes.trim(),
      createdAt: new Date().toISOString(),
    };

    setIsSendingToAdmin(true);

    try {
      // 1. Save to Supabase / Local storage
      await saveCustomSizeRequestToSupabase(requestObj);

      // 2. Send Telegram Bot alert to admin
      const res = await sendTelegramCustomSizeNotification(requestObj);
      
      setCustomSendSuccess(`تم إرسال طلب المقاس المخصص (${w}×${l} سم) بنجاح إلى إدارة موربيدو! رقم طلبك: ${requestObj.id}. سيتواصل معك أحد مسؤولينا هاتفياً وواتساب فوراً.`);
    } catch (err: any) {
      setCustomSendError('حدث خطأ أثناء إرسال الطلب، يمكنك التواصل معنا مباشرة عبر واتساب.');
    } finally {
      setIsSendingToAdmin(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Modal Container */}
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden relative animate-in fade-in zoom-in duration-300 max-h-[92vh] flex flex-col my-auto">
        
        {/* Header Bar */}
        <div className="p-4 border-b border-border-light flex justify-between items-center bg-gray-50 flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
            <h2 className="text-base sm:text-lg font-bold text-charcoal text-right">تفاصيل المنتج ومقاساته</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-200 text-muted-gray hover:text-charcoal transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto p-4 sm:p-6 md:p-8 flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 text-right">
            
            {/* Right Side: Product Image Display & Specs */}
            <div className="space-y-4">
              <div className="relative aspect-square bg-gray-100 rounded-2xl overflow-hidden border border-border-light shadow-inner">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                
                {product.tag && (
                  <span className="absolute top-4 right-4 bg-primary text-white text-xs px-3 py-1 rounded-full font-bold shadow">
                    {product.tag}
                  </span>
                )}

                {availableSizes.length > 0 && (
                  <span className="absolute bottom-4 right-4 bg-charcoal/85 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 shadow">
                    <Ruler className="w-3.5 h-3.5 text-amber-400" />
                    <span>متوفر بعدة مقاسات ({availableSizes.length})</span>
                  </span>
                )}
              </div>
              
              {/* Core reassurance badges */}
              <div className="grid grid-cols-2 gap-3 bg-[#fbfbfb] p-3 rounded-xl border border-border-light">
                <div className="flex items-center gap-2 justify-end text-xs text-muted-gray">
                  <span>صنع في مصر بأعلى معايير الجودة</span>
                  <CheckCircle className="w-4 h-4 text-primary shrink-0" />
                </div>
                {product.category === 'mattresses' || (product.name || '').includes('مرتبة') || (product.name || '').includes('مرتبه') ? (
                  <div className="flex items-center gap-2 justify-end text-xs text-[#004D95] font-bold">
                    <span>ضمان ١٠ سنوات معتمد ومختوم</span>
                    <Shield className="w-4 h-4 text-[#004D95] shrink-0" />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 justify-end text-xs text-muted-gray font-medium">
                    <span>خامات قطنية وطبية فاخرة</span>
                    <Shield className="w-4 h-4 text-primary shrink-0" />
                  </div>
                )}
              </div>

              {/* Description Snippet on Left/Right */}
              <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-200/80">
                <h4 className="text-xs font-black text-primary mb-1.5 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>وصف وخامات المنتج:</span>
                </h4>
                <p className="text-charcoal leading-relaxed text-xs sm:text-sm font-medium whitespace-pre-line">
                  {product.description}
                </p>
              </div>

              {/* Detailed technical specs table */}
              {product.specs && Object.keys(product.specs).length > 0 && (
                <div className="border border-border-light rounded-xl overflow-hidden bg-[#fbfbfb]">
                  <div className="bg-gray-100 px-4 py-2 font-bold text-xs text-charcoal border-b border-border-light">
                    المواصفات الفنية والقياسات
                  </div>
                  <div className="divide-y divide-border-light text-xs">
                    {Object.entries(product.specs).map(([key, value]) => (
                      <div key={key} className="grid grid-cols-3 p-2.5">
                        <span className="font-bold text-charcoal col-span-1 border-l border-border-light pl-2">
                          {key}
                        </span>
                        <span className="text-muted-gray col-span-2 pr-2">
                          {value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Left Side: Sizes Selection, Custom Sizes & Multi-Size Mode */}
            <div className="flex flex-col justify-between space-y-5">
              <div>
                {/* Rating */}
                <div className="flex items-center gap-1.5 mb-2 text-amber-400 justify-start">
                  <Star className="w-4 h-4 fill-current text-amber-400" />
                  <span className="text-sm font-bold text-[#1a1c1c]">{product.rating || '4.5'}</span>
                  <span className="text-xs text-muted-gray">(شراء مؤكد من قبل عملائنا)</span>
                </div>

                {/* Product Name */}
                <h1 className="text-xl md:text-2xl font-black text-charcoal mb-2 leading-snug">
                  {product.name}
                </h1>

                {/* Price block for Single mode */}
                {selectionMode === 'single' && (
                  <div className="flex items-baseline gap-3 mb-4 justify-start">
                    <span className="text-2xl sm:text-3xl font-extrabold text-primary">
                      {activePrice.toLocaleString('ar-EG')} جنيه
                    </span>
                    {Boolean(activeOldPrice && activeOldPrice > activePrice) && (
                      <span className="text-gray-400 text-sm line-through decoration-status-discount">
                        {activeOldPrice.toLocaleString('ar-EG')} جنيه
                      </span>
                    )}
                    {isCustomSize && (
                      <span className="bg-amber-100 text-amber-900 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Sparkle className="w-3 h-3 text-amber-700" />
                        سعر التفصيل الخاص المحسوب
                      </span>
                    )}
                  </div>
                )}

                {/* Selection Mode Switcher (Single Size vs Multi-Size Ordering) */}
                {availableSizes.length > 0 && (
                  <div className="mb-4 bg-gray-100 p-1 rounded-xl flex items-center gap-1 border border-gray-200">
                    <button
                      type="button"
                      onClick={() => setSelectionMode('single')}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        selectionMode === 'single'
                          ? 'bg-white text-primary shadow-sm ring-1 ring-black/5'
                          : 'text-muted-gray hover:text-charcoal'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>اختيار مقاس محدد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectionMode('multi')}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        selectionMode === 'multi'
                          ? 'bg-primary text-white shadow-sm'
                          : 'text-muted-gray hover:text-charcoal hover:bg-gray-200/50'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>طلب عدة مقاسات معاً ✨</span>
                    </button>
                  </div>
                )}

                {/* ================= MODE 1: SINGLE SIZE SELECTOR ================= */}
                {selectionMode === 'single' && (
                  <div className="space-y-4">
                    {availableSizes.length > 0 && (
                      <div className="bg-gray-50/80 p-3.5 rounded-2xl border border-gray-200 space-y-3">
                        <div className="flex justify-between items-center">
                          <label className="text-xs font-black text-charcoal flex items-center gap-1.5">
                            <Ruler className="w-4 h-4 text-primary" />
                            <span>المقاسات القياسية المتوفرة:</span>
                          </label>
                          <span className="text-[11px] text-muted-gray">
                            اختر المقاس المناسب
                          </span>
                        </div>

                        {/* Grid of sizes */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {availableSizes.map((szObj) => {
                            const isSel = !isCustomSize && selectedSize === szObj.size;
                            const discountPercent = szObj.oldPrice && szObj.oldPrice > szObj.price
                              ? Math.round(((szObj.oldPrice - szObj.price) / szObj.oldPrice) * 100)
                              : 0;

                            return (
                              <button
                                key={szObj.size}
                                type="button"
                                onClick={() => {
                                  setIsCustomSize(false);
                                  setSelectedSize(szObj.size);
                                }}
                                className={`relative p-2.5 text-right rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                                  isSel
                                    ? 'bg-primary/5 border-primary text-primary ring-2 ring-primary/20 shadow-sm'
                                    : 'bg-white border-gray-200 text-charcoal hover:border-primary/40 hover:bg-gray-50/50'
                                }`}
                              >
                                {discountPercent > 0 && (
                                  <span className="absolute top-1.5 left-1.5 bg-status-discount text-white text-[9px] font-bold px-1.5 py-0.2 rounded-md">
                                    -{discountPercent}%
                                  </span>
                                )}
                                <div className="font-extrabold text-xs text-charcoal mb-1 flex items-center justify-between">
                                  <span>{szObj.size}</span>
                                  {isSel && <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />}
                                </div>
                                <div className="flex items-baseline gap-1 mt-auto">
                                  <span className="text-xs font-black text-primary">
                                    {szObj.price.toLocaleString('ar-EG')} ج.م
                                  </span>
                                  {Boolean(szObj.oldPrice && szObj.oldPrice > szObj.price) && (
                                    <span className="text-[10px] text-gray-400 line-through">
                                      {szObj.oldPrice.toLocaleString('ar-EG')}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Custom Size Accordion Box (طلب تفصيل مقاس خاص / غير متوفر) */}
                        <div className="pt-2 border-t border-gray-200">
                          <button
                            type="button"
                            onClick={() => setIsCustomSize(prev => !prev)}
                            className={`w-full p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                              isCustomSize
                                ? 'bg-amber-50 border-amber-400 text-amber-900 ring-2 ring-amber-400/20'
                                : 'bg-white border-dashed border-gray-300 text-charcoal hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <Sliders className="w-4 h-4 text-amber-600 shrink-0" />
                              <div className="text-right">
                                <span className="font-extrabold text-amber-950">📐 مقاس تفصيل خاص / مقاس غير موجود في القائمة</span>
                                <span className="block text-[10px] text-muted-gray font-normal">
                                  اكتب مقاسك بالميلي أو السنتيمتر لمعرفة السعر الفوري وإرساله للإدارة
                                </span>
                              </div>
                            </div>
                            <span className={`text-[10px] px-2 py-0.5 rounded-md font-black ${isCustomSize ? 'bg-amber-200 text-amber-950' : 'bg-gray-100 text-charcoal'}`}>
                              {isCustomSize ? 'مفعل' : 'تحديد أبعاد'}
                            </span>
                          </button>

                          {/* Custom Size Detailed Section */}
                          {isCustomSize && (
                            <div className="mt-2.5 p-3.5 bg-amber-50/70 rounded-2xl border border-amber-300 space-y-3 animate-in fade-in duration-200 text-right">
                              <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                                <span className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                                  <Ruler className="w-4 h-4 text-amber-700" />
                                  <span>حدد أبعاد المقاس المطلوب بدقة (بالسنتيمتر):</span>
                                </span>
                                <span className="text-[10px] bg-amber-200/80 text-amber-950 px-2 py-0.5 rounded-full font-bold">
                                  تفصيل مصنع
                                </span>
                              </div>

                              {/* Dimension inputs */}
                              <div className="grid grid-cols-3 gap-2">
                                <div>
                                  <label className="text-[10px] font-bold text-amber-900 block mb-1">العرض (سم):</label>
                                  <input
                                    type="number"
                                    min="40"
                                    max="260"
                                    value={customWidth}
                                    onChange={(e) => setCustomWidth(e.target.value)}
                                    placeholder="160"
                                    className="w-full bg-white border border-amber-300 rounded-lg p-2 text-xs text-center font-black focus:outline-none focus:ring-2 focus:ring-amber-500"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-bold text-amber-900 block mb-1">الطول (سم):</label>
                                  <input
                                    type="number"
                                    min="100"
                                    max="260"
                                    value={customLength}
                                    onChange={(e) => setCustomLength(e.target.value)}
                                    placeholder="195"
                                    className="w-full bg-white border border-amber-300 rounded-lg p-2 text-xs text-center font-black focus:outline-none focus:ring-2 focus:ring-amber-500"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-bold text-amber-900 block mb-1">الارتفاع/السماكة (سم):</label>
                                  <input
                                    type="number"
                                    min="10"
                                    max="45"
                                    value={customHeight}
                                    onChange={(e) => setCustomHeight(e.target.value)}
                                    placeholder="27"
                                    className="w-full bg-white border border-amber-300 rounded-lg p-2 text-xs text-center font-black focus:outline-none focus:ring-2 focus:ring-amber-500"
                                  />
                                </div>
                              </div>

                              {/* Live Price Tag & Notice */}
                              <div className="bg-white p-3 rounded-xl border border-amber-200 flex flex-col sm:flex-row justify-between items-center gap-2">
                                <div>
                                  <span className="text-[10px] text-muted-gray block">السعر التقديري للمقاس الخاص:</span>
                                  <span className="text-base font-black text-primary">{customEstimatedPrice.toLocaleString('ar-EG')} جنيه</span>
                                </div>
                                <div className="text-[10px] text-amber-800 bg-amber-50 px-2 py-1 rounded-lg border border-amber-200">
                                  {activeCustomConfig.customSizeNotice}
                                </div>
                              </div>

                              {/* Telegram & Direct Request Section */}
                              <div className="pt-2 border-t border-amber-200/80 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-black text-charcoal flex items-center gap-1.5">
                                    <Send className="w-3.5 h-3.5 text-primary" />
                                    <span>طلب تسعير خاص وإرساله لإدارة موربيدو:</span>
                                  </span>
                                  <span className="text-[10px] text-muted-gray">إشعار فوري للأدمن</span>
                                </div>

                                {customSendSuccess && (
                                  <div className="bg-green-50 border border-green-200 text-green-800 p-3 rounded-xl text-xs font-bold flex items-start gap-2 animate-in fade-in">
                                    <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                                    <div>
                                      <p>{customSendSuccess}</p>
                                      <a
                                        href={`https://wa.me/201034462884?text=${encodeURIComponent(
                                          `مرحباً موربيدو، أود الاستفسار عن مقاس تفصيل خاص لمنتج "${product.name}" بأبعاد (${customWidth}×${customLength} سم - ارتفاع ${customHeight} سم)`
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 mt-2 bg-[#25D366] text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm hover:shadow"
                                      >
                                        <MessageSquare className="w-3.5 h-3.5" />
                                        <span>تواصل معنا عبر واتساب للمتابعة الفورية</span>
                                      </a>
                                    </div>
                                  </div>
                                )}

                                {customSendError && (
                                  <div className="bg-red-50 border border-red-200 text-red-700 p-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{customSendError}</span>
                                  </div>
                                )}

                                {!customSendSuccess && (
                                  <div className="space-y-2">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      <div className="relative">
                                        <input
                                          type="text"
                                          value={customCustName}
                                          onChange={(e) => setCustomCustName(e.target.value)}
                                          placeholder="اسم العميل *"
                                          className="w-full bg-white border border-gray-200 rounded-lg pr-8 pl-2 py-1.5 text-xs text-right focus:outline-none focus:ring-1 focus:ring-primary"
                                        />
                                        <User className="w-3.5 h-3.5 text-muted-gray absolute right-2.5 top-1/2 -translate-y-1/2" />
                                      </div>
                                      <div className="relative">
                                        <input
                                          type="tel"
                                          value={customCustPhone}
                                          onChange={(e) => setCustomCustPhone(e.target.value)}
                                          placeholder="رقم الموبايل / واتساب *"
                                          className="w-full bg-white border border-gray-200 rounded-lg pr-8 pl-2 py-1.5 text-xs text-right focus:outline-none focus:ring-1 focus:ring-primary"
                                        />
                                        <Phone className="w-3.5 h-3.5 text-muted-gray absolute right-2.5 top-1/2 -translate-y-1/2" />
                                      </div>
                                    </div>
                                    <input
                                      type="text"
                                      value={customNotes}
                                      onChange={(e) => setCustomNotes(e.target.value)}
                                      placeholder="ملاحظات إضافية (اختياري، مثلاً: نوع القماش أو فتحات زوايا...)"
                                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-right focus:outline-none focus:ring-1 focus:ring-primary"
                                    />
                                    <button
                                      type="button"
                                      onClick={handleSendCustomRequestToAdmin}
                                      disabled={isSendingToAdmin}
                                      className="w-full bg-[#004D95] hover:bg-[#00386c] text-white py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                                    >
                                      <Send className="w-3.5 h-3.5" />
                                      <span>{isSendingToAdmin ? 'جاري إرسال الطلب للبوت...' : 'إرسال طلب المقاس الخاص للإدارة على بوت التيليجرام'}</span>
                                    </button>
                                  </div>
                                )}

                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ================= MODE 2: MULTI-SIZE SELECTOR (لو عميل كذا مقاس) ================= */}
                {selectionMode === 'multi' && (
                  <div className="space-y-3 bg-gray-50/90 p-3.5 rounded-2xl border border-primary/20 animate-in fade-in duration-200">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-black text-charcoal flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-primary" />
                        <span>حدد الكمية المطلوبة من كل مقاس:</span>
                      </label>
                      <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full">
                        طلب متعدد
                      </span>
                    </div>

                    <div className="divide-y divide-gray-200 max-h-56 overflow-y-auto space-y-1.5 pr-1">
                      {availableSizes.map((szObj) => {
                        const qty = multiQuantities[szObj.size] || 0;
                        return (
                          <div
                            key={szObj.size}
                            className={`pt-2 flex items-center justify-between p-2 rounded-xl transition-all ${
                              qty > 0 ? 'bg-primary/5 border border-primary/20' : 'hover:bg-white'
                            }`}
                          >
                            <div className="text-right">
                              <div className="font-extrabold text-xs text-charcoal">
                                {szObj.size}
                              </div>
                              <div className="text-[11px] text-primary font-bold">
                                {szObj.price.toLocaleString('ar-EG')} ج.م / للقطعة
                              </div>
                            </div>

                            {/* Stepper */}
                            <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg p-1 shadow-sm">
                              <button
                                type="button"
                                onClick={() => decrementMulti(szObj.size)}
                                className={`w-6 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                                  qty > 0 ? 'bg-gray-100 hover:bg-gray-200 text-charcoal' : 'text-gray-300'
                                }`}
                                disabled={qty === 0}
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className={`w-6 text-center text-xs font-black ${qty > 0 ? 'text-primary' : 'text-gray-400'}`}>
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => incrementMulti(szObj.size)}
                                className="w-6 h-6 rounded bg-primary hover:bg-primary-hover text-white flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {/* Custom Size in Multi-mode */}
                      <div className="pt-2">
                        <div className={`p-2 rounded-xl border transition-all ${includeCustomInMulti ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-dashed border-gray-200'}`}>
                          <div className="flex items-center justify-between">
                            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-charcoal">
                              <input
                                type="checkbox"
                                checked={includeCustomInMulti}
                                onChange={(e) => setIncludeCustomInMulti(e.target.checked)}
                                className="accent-primary w-4 h-4 rounded cursor-pointer"
                              />
                              <span>إضافة مقاس تفصيل خاص أيضاً</span>
                            </label>
                            {includeCustomInMulti && (
                              <div className="flex items-center gap-1.5 bg-white border border-amber-300 rounded-lg p-1">
                                <button
                                  type="button"
                                  onClick={() => setMultiCustomQty(prev => Math.max(1, prev - 1))}
                                  className="w-5 h-5 rounded bg-gray-100 hover:bg-gray-200 text-charcoal flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-5 text-center text-xs font-black text-amber-950">{multiCustomQty}</span>
                                <button
                                  type="button"
                                  onClick={() => setMultiCustomQty(prev => prev + 1)}
                                  className="w-5 h-5 rounded bg-amber-600 hover:bg-amber-700 text-white flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>

                          {includeCustomInMulti && (
                            <div className="grid grid-cols-3 gap-1.5 mt-2 pt-2 border-t border-amber-200/60">
                              <div>
                                <span className="text-[9px] text-amber-900 block">عرض:</span>
                                <input
                                  type="number"
                                  value={customWidth}
                                  onChange={(e) => setCustomWidth(e.target.value)}
                                  className="w-full bg-white border border-amber-300 rounded p-1 text-[11px] text-center font-bold"
                                />
                              </div>
                              <div>
                                <span className="text-[9px] text-amber-900 block">طول:</span>
                                <input
                                  type="number"
                                  value={customLength}
                                  onChange={(e) => setCustomLength(e.target.value)}
                                  className="w-full bg-white border border-amber-300 rounded p-1 text-[11px] text-center font-bold"
                                />
                              </div>
                              <div>
                                <span className="text-[9px] text-amber-900 block">سعر:</span>
                                <span className="text-[11px] font-black text-primary block mt-1">{customEstimatedPrice.toLocaleString('ar-EG')} ج.م</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Multi Selection Summary pill */}
                    <div className="bg-white p-3 rounded-xl border border-gray-200 flex justify-between items-center text-xs">
                      <div>
                        <span className="text-muted-gray block text-[10px]">إجمالي المقاسات المختارة:</span>
                        <span className="font-extrabold text-charcoal">{multiTotalQty} قطع</span>
                      </div>
                      <div className="text-left">
                        <span className="text-muted-gray block text-[10px]">المبلغ الإجمالي:</span>
                        <span className="font-black text-primary text-base">{multiTotalPrice.toLocaleString('ar-EG')} ج.م</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick Share Section */}
                <div className="bg-gray-50/70 border border-gray-100 rounded-xl p-3 my-4 text-right space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-muted-gray font-light">شارك هذا المنتج مع من تحب</span>
                    <h4 className="font-extrabold text-charcoal text-xs flex items-center gap-1.5 justify-end">
                      <Share2 className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>مشاركة:</span>
                    </h4>
                  </div>
                  <div className="flex flex-wrap gap-2 justify-end">
                    {/* Copy Link Button */}
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="bg-gray-200/80 hover:bg-gray-300/80 text-charcoal px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                      title="نسخ رابط المنتج"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-green-600" />
                          <span className="text-green-700 font-extrabold">تم النسخ!</span>
                        </>
                      ) : (
                        <>
                          <Link className="w-3.5 h-3.5 text-charcoal" />
                          <span>نسخ الرابط</span>
                        </>
                      )}
                    </button>

                    {/* WhatsApp Button */}
                    <a
                      href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                        `يا هلا! شوف منتج موربيدو الرائع ده: *${product.name}* بسعر ملوكي ${activePrice.toLocaleString('ar-EG')} ج.م فقط! 🛏️✨\nرابط المتجر: ${window.location.href}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-[#25D366] hover:bg-[#20ba5a] text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm hover:shadow cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.458 5.705 1.459h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                      </svg>
                      <span>واتساب</span>
                    </a>
                  </div>
                </div>

              </div>

              {/* Interaction Action Panel */}
              <div className="border-t border-border-light pt-4 mt-4">
                {selectionMode === 'single' ? (
                  <div className="flex flex-col sm:flex-row gap-3 items-stretch">
                    {/* Quantity modifier */}
                    <div className="flex items-center justify-between border border-border-light rounded-xl bg-gray-50 p-2 sm:w-1/3">
                      <button 
                        onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                        className="p-1.5 rounded-lg bg-white hover:bg-gray-200 border border-border-light transition-all active:scale-90 cursor-pointer"
                        title="تقليل الكمية"
                      >
                        <Minus className="w-4 h-4 text-charcoal" />
                      </button>
                      <span className="font-extrabold text-charcoal text-base">
                        {quantity}
                      </span>
                      <button 
                        onClick={() => setQuantity(prev => prev + 1)}
                        className="p-1.5 rounded-lg bg-white hover:bg-gray-200 border border-border-light transition-all active:scale-90 cursor-pointer"
                        title="زيادة الكمية"
                      >
                        <Plus className="w-4 h-4 text-charcoal" />
                      </button>
                    </div>

                    {/* Add to Cart Button */}
                    <button
                      onClick={handleAddSingle}
                      className="flex-1 bg-primary hover:bg-primary-hover text-white py-3.5 px-6 rounded-xl font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2 shadow-md hover:shadow-lg active:scale-95 cursor-pointer"
                    >
                      <ShoppingCart className="w-5 h-5" />
                      <span>إضافة للسلة ({quantity} قطع) - {(activePrice * quantity).toLocaleString('ar-EG')} ج.م</span>
                    </button>
                  </div>
                ) : (
                  /* Multi-Mode Add to Cart Button */
                  <div>
                    <button
                      onClick={handleAddMulti}
                      disabled={multiTotalQty === 0}
                      className="w-full bg-primary hover:bg-primary-hover text-white py-4 px-6 rounded-xl font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2 shadow-md hover:shadow-lg active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ShoppingCart className="w-5 h-5" />
                      <span>
                        {multiTotalQty > 0
                          ? `إضافة جميع المقاسات المختارة (${multiTotalQty} قطع) - ${multiTotalPrice.toLocaleString('ar-EG')} ج.م`
                          : 'يرجى تحديد كمية مقاس واحد على الأقل'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
