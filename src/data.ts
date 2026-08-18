import { Product, ShippingConfig, CustomSizePricingConfig } from './types';

export const INITIAL_PRODUCTS: Product[] = [];

export const CATEGORIES = [
  { id: 'all', name: 'جميع الأقسام', icon: 'auto_awesome_mosaic' },
  { id: 'best-sellers', name: 'الأكثر مبيعاً', icon: 'trending_up' },
  { id: 'pillows', name: 'مخدات طبية', icon: 'bed' },
  { id: 'bedding', name: 'مفروشات فندقية', icon: 'auto_awesome_mosaic' },
  { id: 'mattresses', name: 'مراتب طبية', icon: 'bed' }
];

export const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'القليوبية', 'الشرقية', 'المنوفية',
  'الغربية', 'البحيرة', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'كفر الشيخ',
  'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان',
  'البحر الأحمر', 'الوادي الجديد', 'مطروح', 'شمال سيناء', 'جنوب سيناء'
];

export const DEFAULT_SHIPPING_CONFIG: ShippingConfig = {
  mode: 'unified',
  unifiedRate: 50,
  enableFreeShippingThreshold: true,
  freeShippingThreshold: 2000,
  rates: GOVERNORATES.reduce((acc, gov) => {
    acc[gov] = 50;
    return acc;
  }, {} as Record<string, number>),
};

export const DEFAULT_CUSTOM_SIZE_CONFIG: CustomSizePricingConfig = {
  enabled: true,
  pricingMethod: 'percentage_scale',
  customSurchargePercent: 10,
  mattressPricePerSqm: 1800,
  beddingPricePerSqm: 350,
  pillowCustomPrice: 450,
  minCustomPrice: 500,
  customSizeNotice: 'يتم احتساب سعر المقاس المخصص بناءً على الأبعاد ونوعية الخامات ويتم تأكيد كل التفاصيل بدقة معكم.',
};

export const INITIAL_REVIEWS = [
  {
    id: '1',
    name: 'م. أحمد الشناوي',
    location: 'القاهرة - التجمع الخامس',
    productName: 'مرتبة رويال بوكت سوست فندقية',
    rating: 5,
    date: 'منذ يومين',
    comment: 'ما شاء الله تبارك الله، تجربة نوم استثنائية! المرتبة مريحة جداً وتدعم الظهر بشكل ممتاز، والتوصيل كان سريع واستلمت وعاينت وجربت قبل الدفع. شكراً موربيدو.',
    verified: true
  },
  {
    id: '2',
    name: 'د. منى عبد العزيز',
    location: 'الإسكندرية - سموحة',
    productName: 'مخدة طبية ميموري فوم مبردة',
    rating: 5,
    date: 'منذ 4 أيام',
    comment: 'كنت أعاني من آلام مستمرة في الرقبة والصداع، المخدة الطبية من موربيدو فرقت معايا ١٨٠ درجة من أول ليلة. خامات فاخرة وتستحق كل جنيه.',
    verified: true
  },
  {
    id: '3',
    name: 'أ/ طارق عثمان',
    location: 'الجيزة - الشيخ زايد',
    productName: 'باقة العروسة الملكية الشاملة',
    rating: 5,
    date: 'منذ أسبوع',
    comment: 'اشتريت عرض باقة العروسة لجهاز بنتي، المنتجات كلها ممتازة وفندقية وخياطة محترمة جداً، وشهادة الضمان ١٠ سنوات معتمدة وموثقة. خدمة محترمة جداً.',
    verified: true
  },
  {
    id: '4',
    name: 'د. ياسمين الشافعي',
    location: 'المنصورة - الدقهلية',
    productName: 'مرتبة أورثوبيديك الطبية للعمود الفقري',
    rating: 5,
    date: 'منذ 10 أيام',
    comment: 'أفضل استثمار لصحة العمود الفقري. المرتبة طبية وتوزيع الضغط فيها ممتاز، ومندوب التوصيل كان في قمة الذوق والاحترافية.',
    verified: true
  },
  {
    id: '5',
    name: 'أ/ كريم الهواري',
    location: 'طنطا - الغربية',
    productName: 'لحاف فندقي مايكروفايبر فاخر',
    rating: 5,
    date: 'منذ أسبوعين',
    comment: 'اللحاف خفيف ودافي جداً وملمسه ناعم زي فنادق الـ 5 نجوم. طلبت مقاس كينج وجالي مظبوط تماماً والتغليف فاخر ومحكم.',
    verified: true
  },
  {
    id: '6',
    name: 'أ/ مروة عبد الرحمن',
    location: 'بورسعيد',
    productName: 'ملايات قطن مصري 100% استيك',
    rating: 5,
    date: 'منذ أسبوعين',
    comment: 'القطن ناعم جداً ومش بيكش في الغسيل، والتقفيل عالي الجودة وثابتة تماماً على المرتبة. شكراً لفريق العمل وخدمة العملاء المحترمين.',
    verified: true
  },
  {
    id: '7',
    name: 'د. وائل القاضي',
    location: 'القاهرة - المعادي',
    productName: 'مرتبة رويال بوكت سوست منفصلة',
    rating: 5,
    date: 'منذ 3 أسابيع',
    comment: 'السوست المنفصلة فيها عزل حركة رهيب، لو حد قام أو اتحرك التاني مبيحسش بيه نهائياً. ارتفاع ٢٧ سم فندقي وخامات فوق الممتازة.',
    verified: true
  },
  {
    id: '8',
    name: 'أ/ ريهام السعدني',
    location: 'الإسكندرية - لوران',
    productName: 'طقم مخدات ميكروجيل فندقي (قطعتين)',
    rating: 5,
    date: 'منذ 3 أسابيع',
    comment: 'حشو الميكروجيل هابريل فائق النعومة وبيرجع لشكله الطبيعي ومبيهبطش. بجد تجربة ممتازة وطلبت طقم تاني لوالدتي.',
    verified: true
  },
  {
    id: '9',
    name: 'م. حسام النجار',
    location: 'دمياط',
    productName: 'مرتبة طبية مقاس خاص تفصيل',
    rating: 5,
    date: 'منذ شهر',
    comment: 'طلبت مقاس تفصيل غير موجود بالقائمة (١٧٠×٢٠٠ سم)، الإدارة تواصلت معايا على الواتساب وخلصوا المرتبة وجهزت واستلمتها خلال ٤٨ ساعة بالمقاس بالمللي!',
    verified: true
  },
  {
    id: '10',
    name: 'أ/ نورا الصاوي',
    location: 'الزقازيق - الشرقية',
    productName: 'واقي مرتبة ضد السوائل والمياه ميلتون',
    rating: 5,
    date: 'منذ شهر',
    comment: 'الواقي قطن ناعم ومبيعملش أي صوت خشخشة ومقاوم للماء بنسبة ١٠٠٪. بيحمي المرتبة بشكل ممتاز وأنصح به أي حد عنده أطفال.',
    verified: true
  },
  {
    id: '11',
    name: 'أ/ مصطفى بيومي',
    location: 'السويس',
    productName: 'مرتبة كومفورت بلس الطبية',
    rating: 5,
    date: 'منذ شهر',
    comment: 'خدمة التوصيل المجاني والدفع بعد المعاينة ادتني ثقة كبيرة في الشركة، والمرتبة وصلت بتغليف سميك مع كارت الضمان المعتمد.',
    verified: true
  },
  {
    id: '12',
    name: 'أ/ إيمان الجندي',
    location: 'أسيوط',
    productName: 'مخدة كونتور الطبية للرقبة والفقرات',
    rating: 5,
    date: 'منذ شهر ونصف',
    comment: 'المخدة الكونتور بتريح فقرات الرقبة تماماً أثناء النوم على الظهر أو الجنب. خامات عالية وتغليف فندقي محترم.',
    verified: true
  }
];


export function calculateShippingCost(
  config: ShippingConfig | undefined,
  city: string,
  subtotal: number

): number {
  if (subtotal === 0) return 0;

  const activeConfig = config || DEFAULT_SHIPPING_CONFIG;

  if (activeConfig.enableFreeShippingThreshold && subtotal >= activeConfig.freeShippingThreshold) {
    return 0;
  }

  if (activeConfig.mode === 'unified') {
    return activeConfig.unifiedRate ?? 50;
  }

  // Custom rate per governorate
  const customRate = activeConfig.rates?.[city];
  if (typeof customRate === 'number') {
    return customRate;
  }

  return activeConfig.unifiedRate ?? 50;
}

export function getProductAvailableSizes(product: Product): { size: string; price: number; oldPrice?: number }[] {
  if (product.sizes && product.sizes.length > 0) {
    return product.sizes.map(s => ({
      ...s,
      oldPrice: (s.oldPrice && s.oldPrice > s.price) ? s.oldPrice : undefined
    }));
  }

  const cat = product.category;
  const name = (product.name || '').toLowerCase();
  const hasDiscount = Boolean(product.oldPrice && product.oldPrice > product.price);
  const baseOld = hasDiscount ? (product.oldPrice as number) : undefined;

  if (cat === 'mattresses' || name.includes('مرتبة') || name.includes('مرتبه')) {
    return [
      { size: '100×195 سم', price: product.price, oldPrice: baseOld },
      { size: '120×195 سم', price: Math.round(product.price * 1.10), oldPrice: baseOld ? Math.round(baseOld * 1.10) : undefined },
      { size: '140×195 سم', price: Math.round(product.price * 1.18), oldPrice: baseOld ? Math.round(baseOld * 1.18) : undefined },
      { size: '160×195 سم', price: Math.round(product.price * 1.25), oldPrice: baseOld ? Math.round(baseOld * 1.25) : undefined },
      { size: '180×195 سم', price: Math.round(product.price * 1.35), oldPrice: baseOld ? Math.round(baseOld * 1.35) : undefined },
      { size: '200×200 سم', price: Math.round(product.price * 1.45), oldPrice: baseOld ? Math.round(baseOld * 1.45) : undefined },
    ];
  }

  if (cat === 'bedding' || name.includes('ملاية') || name.includes('ملايه') || name.includes('لحاف') || name.includes('طقم')) {
    return [
      { size: 'مقاس سرير فردي (120×200 سم)', price: product.price, oldPrice: baseOld },
      { size: 'مقاس سرير كوين (160×200 سم)', price: Math.round(product.price * 1.15), oldPrice: baseOld ? Math.round(baseOld * 1.15) : undefined },
      { size: 'مقاس سرير كينج (180×200 سم)', price: Math.round(product.price * 1.25), oldPrice: baseOld ? Math.round(baseOld * 1.25) : undefined },
      { size: 'مقاس سوبر كينج (200×220 سم)', price: Math.round(product.price * 1.35), oldPrice: baseOld ? Math.round(baseOld * 1.35) : undefined },
    ];
  }

  if (cat === 'pillows' || name.includes('مخدة') || name.includes('مخده') || name.includes('وسادة') || name.includes('وساده') || name.includes('خدادية')) {
    return [
      { size: 'مقاس قياسي (50×70 سم)', price: product.price, oldPrice: baseOld },
      { size: 'مقاس فندقي كينج (50×90 سم)', price: Math.round(product.price * 1.20), oldPrice: baseOld ? Math.round(baseOld * 1.20) : undefined },
    ];
  }

  return [];
}


export function calculateCustomSizePrice(
  product: Product,
  widthCm: number,
  lengthCm: number,
  heightCm: number = 27,
  config?: CustomSizePricingConfig
): number {
  const activeCfg = config || DEFAULT_CUSTOM_SIZE_CONFIG;
  const w = widthCm > 0 ? widthCm : 160;
  const l = lengthCm > 0 ? lengthCm : 195;
  const h = heightCm > 0 ? heightCm : 27;
  const areaSqm = (w * l) / 10000; // in m^2

  const availSizes = getProductAvailableSizes(product);
  const baseProductPrice = availSizes.length > 0 ? availSizes[0].price : product.price;

  if (activeCfg.pricingMethod === 'sqm_rate') {
    let rate = activeCfg.mattressPricePerSqm || 1800;
    if (product.category === 'bedding') rate = activeCfg.beddingPricePerSqm || 350;
    if (product.category === 'pillows') return activeCfg.pillowCustomPrice || baseProductPrice;

    const heightFactor = h > 27 ? 1 + ((h - 27) * 0.015) : 1;
    const calc = Math.round((areaSqm * rate * heightFactor) / 50) * 50;
    return Math.max(activeCfg.minCustomPrice || 500, calc);
  }

  // percentage_scale
  const standardArea = 1.6 * 1.95; // 3.12 sqm for standard 160x195
  const areaRatio = areaSqm / standardArea;
  const surchargeFactor = 1 + ((activeCfg.customSurchargePercent || 10) / 100);
  const heightFactor = h > 27 ? 1 + ((h - 27) * 0.015) : 1;

  const calculated = Math.round((baseProductPrice * areaRatio * surchargeFactor * heightFactor) / 50) * 50;
  return Math.max(activeCfg.minCustomPrice || 500, calculated);
}


