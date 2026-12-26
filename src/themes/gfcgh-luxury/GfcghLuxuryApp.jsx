import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  ShoppingCart,
  User,
  Heart,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Star,
  ShieldCheck,
  Truck,
  Headphones,
  Award,
  Users,
  Gem,
  RotateCcw,
  CreditCard,
  Plus,
  Minus,
  Trash2,
  Eye,
  EyeOff,
  Check,
  CheckCircle2,
  X,
  Menu,
  Moon,
  Sun,
  Sparkles,
  Wind,
  Layers,
  Activity,
  Phone,
  Mail,
  MapPin,
  Clock,
  SlidersHorizontal,
  ZoomIn,
  MessageCircle,
  LogOut,
  Package,
  Home as HomeIcon,
  Globe,
  Info,
  RefreshCw,
} from 'lucide-react';
import {
  signInUser,
  signUpUser,
  signOutUser,
  saveOrderToDatabase,
  getOrdersFromDatabase,
  saveWarrantyToDatabase,
  getWarrantiesFromDatabase,
} from '../../lib/supabase';
import {
  mapStoreProductToGfcgh,
  mapStoreReviewToGfcgh,
  mapStoreOrderToGfcgh,
  computeLiveShipping,
} from './adapters';
import { generateFawaterkInvoice } from '../../lib/fawaterk';
import { triggerAppNotification } from '../../lib/notifications';

// ============================================================================
// BRAND ASSETS (Generated Cohesive High-Fidelity Photography)
// ============================================================================
const ASSETS = {
  heroBedroom: '/themes/gfcgh-luxury/images/hero_bedroom_mattress_1797793697926.jpg',
  mattressNavy: '/themes/gfcgh-luxury/images/mattress_navy_studio_1797793699651.jpg',
  mattressLatex: '/themes/gfcgh-luxury/images/mattress_latex_studio_1797793698771.jpg',
  mattressMacro: '/themes/gfcgh-luxury/images/mattress_quilted_macro_1797793699557.jpg',
  sleepBanner: '/themes/gfcgh-luxury/images/sleep_advisor_banner_1797793699544.jpg',
  pillowsBedding: '/themes/gfcgh-luxury/images/luxury_pillows_bedding_1797793701247.jpg',
};

// ============================================================================
// SAMPLE DATA (Clearly Labeled Demonstration Content)
// ============================================================================
const SIZE_OPTIONS = [
  { id: '120x200', label: '120×200', factor: 0.86 },
  { id: '140x200', label: '140×200', factor: 0.93 },
  { id: '160x200', label: '160×200', factor: 1.0 },
  { id: '180x200', label: '180×200', factor: 1.1 },
];

const CATEGORIES = [
  {
    id: 'medical',
    titleAr: 'مراتب طبية وفندقية',
    titleEn: 'Medical & Hotel Mattresses',
    subtitleAr: 'دعم متوازن للعمود الفقري',
    subtitleEn: 'Balanced spinal alignment',
    image: ASSETS.mattressNavy,
    imageClass: 'object-contain object-center p-2',
  },
  {
    id: 'latex',
    titleAr: 'مراتب اللاتكس',
    titleEn: 'Natural Latex Mattresses',
    subtitleAr: 'خامات طبيعية فائقة التهوية',
    subtitleEn: 'Breathable organic comfort',
    image: ASSETS.mattressLatex,
    imageClass: 'object-contain object-center p-2',
  },
  {
    id: 'bedding',
    titleAr: 'مستلزمات النوم',
    titleEn: 'Sleep Essentials',
    subtitleAr: 'ألحفة ومفارش قطنية فاخرة',
    subtitleEn: 'Luxury quilts & cotton sets',
    image: ASSETS.pillowsBedding,
    imageClass: 'object-cover object-right',
  },
  {
    id: 'pillows',
    titleAr: 'المخدات الفاخرة',
    titleEn: 'Luxury Pillows',
    subtitleAr: 'راحة فندقية مثالية للرقبة',
    subtitleEn: 'Hotel-grade neck support',
    image: ASSETS.pillowsBedding,
    imageClass: 'object-cover object-left',
  },
];

const DEMO_PRODUCTS = [
  {
    id: 'morbido-medical',
    sku: 'MRB-MED-01',
    nameAr: 'مرتبة موربيدو الطبية',
    nameEn: 'Morbido Medical Mattress',
    category: 'medical',
    categoryLabelAr: 'مراتب طبية',
    categoryLabelEn: 'Medical',
    price: 12000,
    oldPrice: 15000,
    rating: 4.8,
    reviewsCount: 1250,
    firmness: 'firm',
    firmnessLabelAr: 'متوسطة إلى صلبة',
    firmnessLabelEn: 'Medium-Firm',
    height: '28 سم',
    warranty: '10 سنوات',
    tagAr: 'الأكثر مبيعاً',
    tagEn: 'Best Seller',
    shortDescAr:
      'مرتبة طبية متطورة تمنحك دعماً مثالياً للعمود الفقري ومزيجاً فريداً من الراحة والصلابة لتخفيف نقاط الضغط.',
    shortDescEn:
      'Advanced orthopedic mattress engineered for ideal spinal alignment and balanced firm-yet-plush pressure relief.',
    fullDescAr:
      'تم تصميم مرتبة موربيدو الطبية باستخدام أحدث تقنيات طبقات الإسفنج الطبي عالي الكثافة لضمان نوم صحي ومريح. تتميز المرتبة بتوزيع مثالي للوزن ودعم كامل للظهر مع قماش خارجي مضاد للبكتيريا وناعم على البشرة يسمح بتدفق الهواء طوال الليل.',
    images: [ASSETS.heroBedroom, ASSETS.mattressMacro, ASSETS.mattressNavy, ASSETS.heroBedroom],
    isMattress: true,
    specs: [
      { labelAr: 'الارتفاع الإجمالي', labelEn: 'Total Height', valueAr: '28 سم', valueEn: '28 cm' },
      { labelAr: 'درجة الصلابة', labelEn: 'Firmness', valueAr: '7.5 / 10 (طبية متوازنة)', valueEn: '7.5 / 10 (Medium-Firm)' },
      { labelAr: 'النواة الداخلية', labelEn: 'Core System', valueAr: 'ريبوند طبي عالي الكثافة', valueEn: 'High-density medical rebond' },
      { labelAr: 'الغطاء الخارجي', labelEn: 'Cover Fabric', valueAr: 'قطن محبوك قابل للتهوية', valueEn: 'Breathable knit cotton' },
      { labelAr: 'عزل الحركة', labelEn: 'Motion Isolation', valueAr: 'مرتفع جداً', valueEn: 'Very High' },
      { labelAr: 'الضمان', labelEn: 'Warranty', valueAr: '10 سنوات (تجريبي)', valueEn: '10 Years (Sample)' },
    ],
  },
  {
    id: 'morbido-hotel',
    sku: 'MRB-HTL-02',
    nameAr: 'مرتبة موربيدو الفندقية',
    nameEn: 'Morbido Hotel Mattress',
    category: 'medical',
    categoryLabelAr: 'مراتب فندقية',
    categoryLabelEn: 'Hotel',
    price: 14500,
    oldPrice: 18000,
    rating: 4.9,
    reviewsCount: 842,
    firmness: 'medium',
    firmnessLabelAr: 'متوسطة ناعمة',
    firmnessLabelEn: 'Plush Medium',
    height: '32 سم',
    warranty: '10 سنوات',
    tagAr: 'تجربة 5 نجوم',
    tagEn: '5-Star Feel',
    shortDescAr:
      'إحساس أجنحة الفنادق الفاخرة في منزلك مع طبقة يوروتوب ناعمة وسوست منفصلة تعزل الحركة تماماً.',
    shortDescEn:
      'Five-star suite comfort featuring a plush euro-top pillow layer and individually wrapped pocket coils.',
    fullDescAr:
      'صُممت مرتبة موربيدو الفندقية لتجمع بين فخامة الفنادق العالمية والمتانة اليومية. تحتوي على طبقة علوية فائقة النعومة تحتضن الجسم بلطف وتدعمه بنظام السوست المنفصلة عالية المرونة.',
    images: [ASSETS.mattressNavy, ASSETS.heroBedroom, ASSETS.mattressMacro, ASSETS.mattressLatex],
    isMattress: true,
    specs: [
      { labelAr: 'الارتفاع الإجمالي', labelEn: 'Total Height', valueAr: '32 سم', valueEn: '32 cm' },
      { labelAr: 'درجة الصلابة', labelEn: 'Firmness', valueAr: '6 / 10 (متوسطة مريحة)', valueEn: '6 / 10 (Medium)' },
      { labelAr: 'النواة الداخلية', labelEn: 'Core System', valueAr: 'سوست بوكيت منفصلة', valueEn: 'Pocket spring core' },
      { labelAr: 'الطبقة العلوية', labelEn: 'Top Layer', valueAr: 'يوروتوب فندقي فاخر', valueEn: 'Euro-top plush quilt' },
      { labelAr: 'عزل الحركة', labelEn: 'Motion Isolation', valueAr: 'ممتاز', valueEn: 'Excellent' },
      { labelAr: 'الضمان', labelEn: 'Warranty', valueAr: '10 سنوات (تجريبي)', valueEn: '10 Years (Sample)' },
    ],
  },
  {
    id: 'morbido-latex',
    sku: 'MRB-LTX-03',
    nameAr: 'مرتبة موربيدو اللاتكس',
    nameEn: 'Morbido Natural Latex',
    category: 'latex',
    categoryLabelAr: 'مراتب اللاتكس',
    categoryLabelEn: 'Latex',
    price: 16000,
    oldPrice: 20000,
    rating: 4.9,
    reviewsCount: 615,
    firmness: 'medium',
    firmnessLabelAr: 'متوسطة مرنة',
    firmnessLabelEn: 'Responsive Medium',
    height: '29 سم',
    warranty: '10 سنوات',
    tagAr: 'خامات طبيعية',
    tagEn: 'Natural Latex',
    shortDescAr:
      'طبقة لاتكس طبيعي مثقبة للتهوية الفائقة والانتعاش طوال الليل مع استجابة فورية لحركة الجسم.',
    shortDescEn:
      'Perforated natural latex comfort engineered for cool airflow, hypoallergenic purity, and buoyant support.',
    fullDescAr:
      'تمنحك مرتبة موربيدو اللاتكس نوماً هادئاً خالياً من الحرارة بفضل القنوات الهوائية المدمجة في طبقة اللاتكس الطبيعي، وهي مقاومة للحساسية وعث الغبار مما يجعلها مثالية للاستخدام الصحي طويل الأمد.',
    images: [ASSETS.mattressLatex, ASSETS.mattressMacro, ASSETS.heroBedroom, ASSETS.mattressNavy],
    isMattress: true,
    specs: [
      { labelAr: 'الارتفاع الإجمالي', labelEn: 'Total Height', valueAr: '29 سم', valueEn: '29 cm' },
      { labelAr: 'درجة الصلابة', labelEn: 'Firmness', valueAr: '6.5 / 10 (مرنة طبيعية)', valueEn: '6.5 / 10 (Responsive)' },
      { labelAr: 'النواة الداخلية', labelEn: 'Core System', valueAr: 'لاتكس طبيعي مثقب', valueEn: 'Perforated natural latex' },
      { labelAr: 'مقاومة الحساسية', labelEn: 'Allergy Shield', valueAr: 'مضادة للعث والبكتيريا', valueEn: 'Hypoallergenic' },
      { labelAr: 'التهوية', labelEn: 'Airflow', valueAr: 'نظام تهوية 360°', valueEn: '360° airflow channels' },
      { labelAr: 'الضمان', labelEn: 'Warranty', valueAr: '10 سنوات (تجريبي)', valueEn: '10 Years (Sample)' },
    ],
  },
  {
    id: 'morbido-medical-luxury',
    sku: 'MRB-MLUX-04',
    nameAr: 'مرتبة موربيدو الطبية الفاخرة',
    nameEn: 'Morbido Luxury Medical',
    category: 'medical',
    categoryLabelAr: 'مراتب طبية',
    categoryLabelEn: 'Medical',
    price: 16500,
    oldPrice: 20625,
    rating: 4.9,
    reviewsCount: 530,
    firmness: 'firm',
    firmnessLabelAr: 'طبية فاخرة صلبة',
    firmnessLabelEn: 'Firm Orthopedic',
    height: '31 سم',
    warranty: '10 سنوات',
    tagAr: 'عناية فائقة بالظهر',
    tagEn: 'Back Care',
    shortDescAr:
      'نسخة مطورة من المرتبة الطبية بطبقات ميموري فوم داعم ومبرد لإراحة الفقرات والكتفين.',
    shortDescEn:
      'Enhanced medical luxury build layering cooling memory foam over orthopedic support cores for deep recovery.',
    fullDescAr:
      'تم تطوير مرتبة موربيدو الطبية الفاخرة خصيصاً لمن يبحثون عن دعم إضافي لأسفل الظهر دون التنازل عن النعومة السطحية، وذلك عبر دمج الإسفنج الطبي المضغوط مع طبقة ميموري فوم متكيفة.',
    images: [ASSETS.mattressNavy, ASSETS.mattressMacro, ASSETS.heroBedroom, ASSETS.mattressLatex],
    isMattress: true,
    specs: [
      { labelAr: 'الارتفاع الإجمالي', labelEn: 'Total Height', valueAr: '31 سم', valueEn: '31 cm' },
      { labelAr: 'درجة الصلابة', labelEn: 'Firmness', valueAr: '8 / 10 (دعم قوي للظهر)', valueEn: '8 / 10 (Firm Support)' },
      { labelAr: 'الطبقة التكيفية', labelEn: 'Adaptive Layer', valueAr: 'ميموري فوم بالجل المبرد', valueEn: 'Cooling gel memory foam' },
      { labelAr: 'الغطاء الخارجي', labelEn: 'Cover Fabric', valueAr: 'نسيج تنسل ناعم وبارد', valueEn: 'Soft cooling knit' },
      { labelAr: 'دعم الحواف', labelEn: 'Edge Support', valueAr: 'إطار فوم مقوى', valueEn: 'Reinforced foam border' },
      { labelAr: 'الضمان', labelEn: 'Warranty', valueAr: '10 سنوات (تجريبي)', valueEn: '10 Years (Sample)' },
    ],
  },
  {
    id: 'crown-cooling-pocket',
    sku: 'MRB-CRW-05',
    nameAr: 'مرتبة كراون كولينج بوكيت',
    nameEn: 'Crown Cooling Pocket',
    category: 'medical',
    categoryLabelAr: 'مراتب فندقية',
    categoryLabelEn: 'Hotel',
    price: 28587,
    oldPrice: 33630,
    rating: 5.0,
    reviewsCount: 318,
    firmness: 'medium',
    firmnessLabelAr: 'متوسطة مبردة',
    firmnessLabelEn: 'Cooling Medium',
    height: '35 سم',
    warranty: '10 سنوات',
    tagAr: 'تقنية التبريد',
    tagEn: 'Cooling Tech',
    shortDescAr:
      'قمة الفخامة مع سوست بوكيت متعددة المناطق ونسيج تبريد ذكي يحافظ على حرارة نوم مثالية.',
    shortDescEn:
      'Flagship multi-zone pocket spring architecture wrapped in advanced phase-cooling knit textiles.',
    fullDescAr:
      'مرتبة كراون كولينج بوكيت هي خيار النخبة لنوم عميق ومنعش. توفر سبع مناطق دعم ذكية للرأس والكتفين والظهر والحوض، مع سطح تبريد ملموس يقلل الاحتفاظ بالحرارة.',
    images: [ASSETS.heroBedroom, ASSETS.mattressNavy, ASSETS.mattressMacro, ASSETS.mattressLatex],
    isMattress: true,
    specs: [
      { labelAr: 'الارتفاع الإجمالي', labelEn: 'Total Height', valueAr: '35 سم', valueEn: '35 cm' },
      { labelAr: 'درجة الصلابة', labelEn: 'Firmness', valueAr: '6.5 / 10 (متوازنة)', valueEn: '6.5 / 10 (Balanced)' },
      { labelAr: 'مناطق الدعم', labelEn: 'Support Zones', valueAr: '7 مناطق سوست منفصلة', valueEn: '7-Zone Pocket Coils' },
      { labelAr: 'تقنية السطح', labelEn: 'Surface Tech', valueAr: 'نسيج تبريد متقدم', valueEn: 'Ice-touch cooling knit' },
      { labelAr: 'عزل الحركة', labelEn: 'Motion Isolation', valueAr: 'فائق 99%', valueEn: 'Ultra-high' },
      { labelAr: 'الضمان', labelEn: 'Warranty', valueAr: '10 سنوات (تجريبي)', valueEn: '10 Years (Sample)' },
    ],
  },
  {
    id: 'imperial-latex-pocket',
    sku: 'MRB-IMP-06',
    nameAr: 'مرتبة إمبريال لاتكس بوكيت',
    nameEn: 'Imperial Latex Pocket',
    category: 'latex',
    categoryLabelAr: 'مراتب اللاتكس',
    categoryLabelEn: 'Latex',
    price: 30288,
    oldPrice: 35630,
    rating: 5.0,
    reviewsCount: 274,
    firmness: 'soft',
    firmnessLabelAr: 'فاخرة ناعمة وداعمة',
    firmnessLabelEn: 'Plush Luxury',
    height: '36 سم',
    warranty: '10 سنوات',
    tagAr: 'إصدار ملكي',
    tagEn: 'Imperial Line',
    shortDescAr:
      'تحفة هندسية تجمع بين اللاتكس الطبيعي الفاخر والسوست المنفصلة المغلفة لنوم ملكي استثنائي.',
    shortDescEn:
      'Our pinnacle hybrid combining plush natural latex layers over precision pocketed coils for weightless rest.',
    fullDescAr:
      'تمثل مرتبة إمبريال لاتكس بوكيت ذروة الحرفية لدى موربيدو، حيث توفر استجابة انعدام الوزن مع نعومة غامرة للعضلات وتهوية طبيعية كاملة.',
    images: [ASSETS.mattressLatex, ASSETS.heroBedroom, ASSETS.mattressMacro, ASSETS.mattressNavy],
    isMattress: true,
    specs: [
      { labelAr: 'الارتفاع الإجمالي', labelEn: 'Total Height', valueAr: '36 سم', valueEn: '36 cm' },
      { labelAr: 'درجة الصلابة', labelEn: 'Firmness', valueAr: '5.5 / 10 (فائقة النعومة)', valueEn: '5.5 / 10 (Plush)' },
      { labelAr: 'النواة الهجينة', labelEn: 'Hybrid Core', valueAr: 'لاتكس طبيعي + بوكيت كويل', valueEn: 'Natural Latex + Pocket Coils' },
      { labelAr: 'الغطاء', labelEn: 'Cover Fabric', valueAr: 'قطن عضوي فاخر', valueEn: 'Organic luxury cotton' },
      { labelAr: 'ارتفاع الطبقة العلوية', labelEn: 'Topper Height', valueAr: '8 سم لاتكس نقي', valueEn: '8 cm pure latex' },
      { labelAr: 'الضمان', labelEn: 'Warranty', valueAr: '10 سنوات (تجريبي)', valueEn: '10 Years (Sample)' },
    ],
  },
  {
    id: 'morbido-hotel-pillow',
    sku: 'MRB-PLW-07',
    nameAr: 'مخدة موربيدو الفندقية الفاخرة',
    nameEn: 'Morbido Hotel Down Pillow',
    category: 'pillows',
    categoryLabelAr: 'المخدات الفاخرة',
    categoryLabelEn: 'Pillows',
    price: 1450,
    oldPrice: 1850,
    rating: 4.8,
    reviewsCount: 410,
    firmness: 'soft',
    firmnessLabelAr: 'ناعمة متكيفة',
    firmnessLabelEn: 'Adaptive Soft',
    height: 'مقاس 50×75 سم',
    warranty: 'عامان',
    tagAr: 'مجموعة الفنادق',
    tagEn: 'Hotel Series',
    shortDescAr:
      'حشوة مايكروفايبر فاخرة تشبه ريش الإوز الطبيعي مع غطاء قطن مصري ناعم بارد الملمس.',
    shortDescEn:
      'Cloud-soft goose-down alternative fill encased in crisp breathable Egyptian cotton percale.',
    fullDescAr:
      'صُممت مخدة موربيدو الفندقية لتوفير دعم متوازن للرقبة والرأس لمحبي النوم على الظهر أو الجنب، مع سهولة التنظيف ومقاومة التكتل.',
    images: [ASSETS.pillowsBedding, ASSETS.mattressMacro],
    isMattress: false,
    specs: [
      { labelAr: 'المقاس', labelEn: 'Size', valueAr: '50 × 75 سم', valueEn: '50 × 75 cm' },
      { labelAr: 'الحشوة', labelEn: 'Filling', valueAr: 'مايكروفايبر بديل الريش', valueEn: 'Down-alternative microfiber' },
      { labelAr: 'الغطاء', labelEn: 'Shell', valueAr: 'قطن مصري 100%', valueEn: '100% Egyptian cotton' },
      { labelAr: 'العناية', labelEn: 'Care', valueAr: 'قابلة للغسيل', valueEn: 'Machine washable' },
    ],
  },
  {
    id: 'morbido-duvet-set',
    sku: 'MRB-BED-08',
    nameAr: 'طقم لحاف موربيدو القطني الفاخر',
    nameEn: 'Morbido All-Season Duvet Set',
    category: 'bedding',
    categoryLabelAr: 'مستلزمات النوم',
    categoryLabelEn: 'Bedding',
    price: 3900,
    oldPrice: 4800,
    rating: 4.7,
    reviewsCount: 289,
    firmness: 'medium',
    firmnessLabelAr: 'خفيف لجميع الفصول',
    firmnessLabelEn: 'All-Season Weight',
    height: 'مقاس كينج',
    warranty: 'عامان',
    tagAr: 'جديد الموسم',
    tagEn: 'New Arrival',
    shortDescAr:
      'لحاف قطني فاخر بلون أزرق رمادي هادئ يمنحك دفئاً متوازناً ومظهراً أنيقاً لغرفة نومك.',
    shortDescEn:
      'Tailored slate-blue and heather duvet quilt crafted for balanced breathability across every season.',
    fullDescAr:
      'يضفي طقم لحاف موربيدو لمسة فندقية راقية على سريرك، مع خياطة مربعات دقيقة تمنع تحرك الحشوة وتضمن توزيعاً متساوياً للدفء والتهوية.',
    images: [ASSETS.pillowsBedding, ASSETS.heroBedroom],
    isMattress: false,
    specs: [
      { labelAr: 'المقاس', labelEn: 'Size', valueAr: '240 × 260 سم', valueEn: '240 × 260 cm' },
      { labelAr: 'الخامة', labelEn: 'Material', valueAr: 'قطن طبيعي ناعم', valueEn: 'Soft natural cotton' },
      { labelAr: 'الوزن', labelEn: 'Weight', valueAr: 'مناسب لجميع الفصول', valueEn: 'All-season breathable' },
      { labelAr: 'الألوان', labelEn: 'Colorway', valueAr: 'أزرق رمادي / رمادي فاتح', valueEn: 'Slate Blue / Heather' },
    ],
  },
];

const DEMO_REVIEWS = [
  {
    id: 'rev-1',
    nameAr: 'محمود خالد',
    nameEn: 'Mahmoud Khaled',
    initials: 'م خ',
    cityAr: 'القاهرة',
    productAr: 'مرتبة موربيدو الطبية',
    rating: 5,
    textAr: 'راحة لا توصف وجودة عالية.. آلام أسفل الظهر خفت بشكل واضح من أول أسبوع استخدام.',
    textEn: 'Indescribable comfort and remarkable quality. My lower back stiffness eased noticeably in the first week.',
    dateAr: 'نموذج تجريبي — يناير 2026',
  },
  {
    id: 'rev-2',
    nameAr: 'سارة علي',
    nameEn: 'Sara Ali',
    initials: 'س ع',
    cityAr: 'الإسكندرية',
    productAr: 'مرتبة موربيدو الفندقية',
    rating: 5,
    textAr: 'أفضل مرتبة جربتها في حياتي، خامات فاخرة وتغليف ممتاز وخدمة العملاء رائعة وسريعة.',
    textEn: 'The finest mattress I have tried. Premium materials, careful delivery, and attentive customer support.',
    dateAr: 'نموذج تجريبي — فبراير 2026',
  },
  {
    id: 'rev-3',
    nameAr: 'أحمد محمد',
    nameEn: 'Ahmed Mohamed',
    initials: 'أ م',
    cityAr: 'الجيزة',
    productAr: 'مرتبة موربيدو اللاتكس',
    rating: 5,
    textAr: 'جودة ممتازة ونوم مريح جداً مع تهوية رائعة في الصيف.. بجد شكراً موربيدو.',
    textEn: 'Superb craftsmanship and cool, restful sleep even on warm nights. Truly appreciate Morbido.',
    dateAr: 'نموذج تجريبي — مارس 2026',
  },
  {
    id: 'rev-4',
    nameAr: 'نوران حسن',
    nameEn: 'Nouran Hassan',
    initials: 'ن ح',
    cityAr: 'المنصورة',
    productAr: 'مرتبة كراون كولينج بوكيت',
    rating: 5,
    textAr: 'إحساس الفنادق الفاخرة حرفياً، وعزل الحركة ممتاز جداً لا نشعر بأي حركة أثناء النوم.',
    textEn: 'True luxury hotel feel with outstanding motion isolation throughout the night.',
    dateAr: 'نموذج تجريبي — أبريل 2026',
  },
];

const GOVERNORATES = [
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'القليوبية',
  'الشرقية',
  'الدقهلية',
  'الغربية',
  'البحيرة',
  'المنوفية',
  'بورسعيد',
  'الإسماعيلية',
  'السويس',
  'دمياط',
  'الفيوم',
  'أسيوط',
  'سوهاج',
  'الأقصر',
  'أسوان',
  'البحر الأحمر',
];

const formatPrice = (num, isEn = false) =>
  `${Math.round(num).toLocaleString('en-US')} ${isEn ? 'EGP' : 'ج.م'}`;

const getDiscountPct = (price, oldPrice) =>
  oldPrice && oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;

// ============================================================================
// REUSABLE BRAND & UI PRIMITIVES
// ============================================================================
function SmartImage({ src, alt, className = '', fallbackTitle = 'MORBIDO', style }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#DCEFFA] dark:from-[#0D2C4D] via-[#F7FAFD] dark:via-[#0B233D] to-[#C8E4F4] dark:to-[#0E2E50] text-[#073B65] dark:text-[#F0F7FC] ${className}`}
        style={style}
        aria-label={alt}
      >
        <Layers className="w-10 h-10 text-[#075A8D]/50 dark:text-[#65BFC6]/60 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-semibold text-[#073B65]/75 dark:text-[#DCEFFA]/80 tracking-wide px-3 text-center">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
      loading="lazy"
    />
  );
}

function MorbidoLogo({ onClick, light = false, compact = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 text-start group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#65BFC6] rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
      aria-label="MORBIDO MATTRESS Home"
    >
      {/* Iconic Circular Moon/Wave Emblem */}
      <svg
        viewBox="0 0 64 56"
        className={`${compact ? 'w-9 h-8' : 'w-12 h-10'} shrink-0 transition-transform duration-200 group-hover:scale-105`}
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 31C12 18.85 21.85 9 34 9C43.1 9 50.9 14.5 54.2 22.3C49.5 18.5 43.2 16.5 36.4 17.5C26.5 19 19.6 26.8 18.8 35.8C14.7 35 12 33.2 12 31Z"
          className={light ? 'fill-[#DCEFFA]' : 'fill-[#073B65] dark:fill-[#65BFC6]'}
        />
        <circle cx="29" cy="24" r="11" className={light ? 'fill-[#65BFC6]/30' : 'fill-[#4097C7]/30 dark:fill-[#DCEFFA]/25'} />
        <path
          d="M6 39.5C15.5 34 25.5 46 37 42C45 39.2 52 32.5 58 29.5"
          className={light ? 'stroke-[#65BFC6]' : 'stroke-[#075A8D] dark:stroke-[#65BFC6]'}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M11 46C21 40.5 31 50.5 44 45.5C50 43.2 54.5 39 58 35.5"
          stroke="#65BFC6"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>

      {/* Wordmark Lockup */}
      <span className="flex flex-col leading-none items-center">
        <span
          className={`font-['Playfair_Display',serif] italic font-bold tracking-tight ${
            compact ? 'text-xl' : 'text-[26px]'
          } ${light ? 'text-white' : 'text-[#073B65] dark:text-white'}`}
          dir="ltr"
        >
          morbido
        </span>
        <span
          className={`text-[8.5px] font-bold tracking-[0.28em] uppercase mt-0.5 ${
            light ? 'text-[#DCEFFA]' : 'text-[#65BFC6]'
          }`}
          dir="ltr"
        >
          MATTRESS
        </span>
        {!compact && (
          <span
            className={`text-[12px] font-bold mt-0.5 ${
              light ? 'text-white/90' : 'text-[#073B65] dark:text-[#DCEFFA]'
            }`}
          >
            موربيدو
          </span>
        )}
      </span>
    </button>
  );
}

function WarrantySeal({ isEn }) {
  return (
    <div className="relative flex flex-col items-center justify-center w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36 select-none drop-shadow-[0_12px_28px_rgba(7,59,101,0.28)]">
      <svg viewBox="0 0 140 140" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="sealGrad" x1="0" y1="0" x2="140" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#075A8D" />
            <stop offset="65%" stopColor="#073B65" />
            <stop offset="100%" stopColor="#052A4A" />
          </linearGradient>
        </defs>
        {/* Outer scalloped ring */}
        <circle cx="70" cy="68" r="56" fill="url(#sealGrad)" stroke="#65BFC6" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle cx="70" cy="68" r="46" fill="none" stroke="#DCEFFA" strokeOpacity="0.65" strokeWidth="1.5" />
        {/* Bottom ribbons */}
        <path d="M40 112L28 134L44 127L52 136L60 115" fill="#075A8D" />
        <path d="M100 112L112 134L96 127L88 136L80 115" fill="#075A8D" />
        {/* Top subtle accent stars */}
        <circle cx="56" cy="30" r="2.2" fill="#65BFC6" />
        <circle cx="70" cy="25" r="2.8" fill="#DCEFFA" />
        <circle cx="84" cy="30" r="2.2" fill="#65BFC6" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pb-2 text-white text-center">
        <span className="text-3xl sm:text-4xl font-extrabold leading-none tabular-nums tracking-tight">10</span>
        <span className="text-[9px] sm:text-[11px] font-bold tracking-widest mt-0.5 text-[#DCEFFA]">
          {isEn ? 'YEARS' : 'سنوات'}
        </span>
        <span className="text-[8px] sm:text-[9.5px] font-semibold tracking-wider text-[#65BFC6]">
          {isEn ? 'WARRANTY' : 'ضمان حقيقي'}
        </span>
      </div>
    </div>
  );
}

function IsoEmblem({ size = 'md' }) {
  const isLg = size === 'lg';
  return (
    <div className="flex items-center gap-3.5 shrink-0" dir="ltr">
      <div className={`relative ${isLg ? 'w-20 h-20' : 'w-16 h-16'} flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="27" className="stroke-[#073B65] dark:stroke-[#65BFC6]" strokeWidth="2.8" />
          <ellipse cx="32" cy="32" rx="13" ry="27" className="stroke-[#075A8D] dark:stroke-[#DCEFFA]/75" strokeWidth="2.2" />
          <line x1="5" y1="32" x2="59" y2="32" className="stroke-[#075A8D] dark:stroke-[#DCEFFA]/75" strokeWidth="2.2" />
          <line x1="9" y1="19" x2="55" y2="19" stroke="#65BFC6" strokeWidth="1.9" />
          <line x1="9" y1="45" x2="55" y2="45" stroke="#65BFC6" strokeWidth="1.9" />
        </svg>
        <span
          className={`absolute bg-white dark:bg-[#0B233D] px-1.5 py-0.5 ${
            isLg ? 'text-[18px]' : 'text-[15px]'
          } font-extrabold text-[#073B65] dark:text-[#F0F7FC] tracking-wider leading-none rounded-xs`}
        >
          ISO
        </span>
      </div>
      <div className="flex flex-col leading-tight text-left">
        <span className={`${isLg ? 'text-lg' : 'text-[15px]'} font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums`}>
          ISO 9001:2015
        </span>
        <span className={`${isLg ? 'text-[13px]' : 'text-xs'} font-medium text-[#4D6A88] dark:text-[#A4C3DC]`}>
          Certified Company
        </span>
      </div>
    </div>
  );
}

function RatingStars({ rating = 5, size = 'sm' }) {
  const cls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${cls} ${n <= Math.round(rating) ? 'text-[#075A8D] fill-[#075A8D] dark:text-[#65BFC6] dark:fill-[#65BFC6]' : 'text-[#DCEFFA] fill-[#DCEFFA] dark:text-[#1E4770] dark:fill-[#1E4770]'}`}
        />
      ))}
    </div>
  );
}

function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onOpenProduct,
  onQuickAdd,
  isEn,
}) {
  const discount = getDiscountPct(product.price, product.oldPrice);
  const title = isEn ? product.nameEn : product.nameAr;

  return (
    <article className="group bg-white dark:bg-[#0B233D] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_6px_24px_rgba(7,59,101,0.05)] hover:shadow-[0_14px_34px_rgba(7,59,101,0.1)] hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col">
      {/* Image area */}
      <div className="relative bg-[#F7FAFD] dark:bg-[#EAF2F8] aspect-[4/3] overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenProduct(product.id)}
          className="w-full h-full block cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#075A8D]"
          aria-label={title}
        >
          <SmartImage
            src={product.images[0]}
            alt={title}
            fallbackTitle={title}
            className={`w-full h-full transition-transform duration-300 group-hover:scale-105 ${
              product.images[0] === ASSETS.heroBedroom
                ? 'object-cover'
                : 'object-contain p-3'
            }`}
          />
        </button>

        {discount > 0 && (
          <span className="absolute top-3 start-3 bg-[#073B65] dark:bg-[#146091] text-white text-xs font-bold px-2.5 py-1 rounded-lg tabular-nums">
            {isEn ? `-${discount}%` : `خصم ${discount}%`}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          className={`absolute top-3 end-3 w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer border ${
            isWishlisted
              ? 'bg-[#075A8D] dark:bg-[#1D74AB] border-[#075A8D] dark:border-[#65BFC6] text-white shadow-sm'
              : 'bg-white/95 dark:bg-[#0B233D]/95 border-[#DCEFFA] dark:border-[#1E4770] text-[#073B65] dark:text-[#F0F7FC] hover:bg-[#DCEFFA] dark:hover:bg-[#163F68]'
          }`}
          aria-label={isEn ? 'Toggle wishlist' : 'إضافة إلى المفضلة'}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-white' : ''}`} />
        </button>
      </div>

      {/* Details area */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-[#4D6A88] dark:text-[#A4C3DC] mb-1.5">
          <span>{isEn ? product.categoryLabelEn : product.categoryLabelAr}</span>
          <div className="flex items-center gap-1 tabular-nums">
            <Star className="w-3.5 h-3.5 text-[#075A8D] dark:text-[#65BFC6] fill-[#075A8D]" />
            <span className="font-semibold text-[#102F50] dark:text-[#DCEFFA]">{product.rating}</span>
            <span>({product.reviewsCount})</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenProduct(product.id)}
          className="text-start text-base font-bold text-[#102F50] dark:text-[#DCEFFA] hover:text-[#075A8D] dark:hover:text-[#65BFC6] transition-colors line-clamp-1 mb-2 cursor-pointer"
        >
          {title}
        </button>

        <div className="flex items-baseline gap-2.5 mb-4 mt-auto">
          <span className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums">
            {formatPrice(product.price, isEn)}
          </span>
          {product.oldPrice > product.price && (
            <span className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] line-through tabular-nums">
              {formatPrice(product.oldPrice, isEn)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={() => onOpenProduct(product.id)}
            className="px-4 py-2.5 rounded-xl bg-[#DCEFFA]/70 dark:bg-[#14395E]/80 hover:bg-[#DCEFFA] dark:hover:bg-[#163F68] text-[#073B65] dark:text-[#F0F7FC] text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            {isEn ? 'View Product' : 'عرض المنتج'}
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd(product)}
            className="w-10 h-10 rounded-xl bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label={isEn ? 'Add to cart' : 'أضف للسلة'}
            title={isEn ? 'Add to cart' : 'أضف للسلة'}
          >
            <ShoppingCart className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// MAIN APPLICATION (All Views, State, Data, & Interactions in One File)
// ============================================================================
export default function App({
  storeProducts = [],
  storeReviews = [],
  storeCoupons = [],
  storeShippingConfig = null,
  storeSitePhrases = {},
  currentUser = null,
  onAuthSuccess = () => {},
  onLogout = () => {},
  onOpenAdmin = () => {},
  onOpenWarranty = null,
  onOpenTracking = null,
  onOrderCreated = () => {},
} = {}) {
  const PRODUCTS = useMemo(
    () =>
      Array.isArray(storeProducts) && storeProducts.length > 0
        ? storeProducts.map(mapStoreProductToGfcgh)
        : DEMO_PRODUCTS,
    [storeProducts]
  );

  const SAMPLE_REVIEWS = useMemo(
    () =>
      Array.isArray(storeReviews) && storeReviews.length > 0
        ? storeReviews.map(mapStoreReviewToGfcgh)
        : DEMO_REVIEWS,
    [storeReviews]
  );

  // Language & direction
  const [lang, setLang] = useState('ar');
  const isEn = lang === 'en';

  // Theme (Light / Dark Mode persisted in localStorage)
  const [isDark, setIsDark] = useState(() => {
    try {
      return window.localStorage.getItem('morbido-theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Navigation state
  const [page, setPage] = useState('home');
  const [selectedProductId, setSelectedProductId] = useState('morbido-medical');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [productsMenuOpen, setProductsMenuOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [zoomImage, setZoomImage] = useState(null);

  // Toast feedback
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  // Search & Catalog filters
  const [headerSearch, setHeaderSearch] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('all');
  const [maxPrice, setMaxPrice] = useState(35000);
  const [sortBy, setSortBy] = useState('featured');
  const [visibleCount, setVisibleCount] = useState(6);

  // Hero & Reviews carousel state
  const [heroSlide, setHeroSlide] = useState(0);
  const [reviewStart, setReviewStart] = useState(0);

  // PDP states
  const [pdpImageIdx, setPdpImageIdx] = useState(0);
  const [pdpSize, setPdpSize] = useState('160x200');
  const [pdpQty, setPdpQty] = useState(1);
  const [pdpTab, setPdpTab] = useState('details');
  const relatedScrollRef = useRef(null);

  // Cart & Wishlist state (persisted locally)
  const [cart, setCart] = useState(() => {
    try {
      const saved = window.localStorage.getItem('morbido_gfcgh_cart');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = window.localStorage.getItem('morbido_gfcgh_wishlist');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  // Auth & Account state (synced with Supabase & parent App)
  const [user, setUser] = useState(currentUser);
  const [accountTab, setAccountTab] = useState('profile');
  const [savedAddresses, setSavedAddresses] = useState(() => {
    try {
      const saved = window.localStorage.getItem('morbido_saved_addresses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [orders, setOrders] = useState([]);
  const [lastPlacedOrder, setLastPlacedOrder] = useState(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // Sleep Advisor state
  const [advisorStep, setAdvisorStep] = useState(0);
  const [advisorAnswers, setAdvisorAnswers] = useState({
    position: '',
    backPain: '',
    firmness: '',
  });
  const [advisorDone, setAdvisorDone] = useState(false);

  // Hoisted form view states (prevents remount/reset when toasts update)
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginShowPass, setLoginShowPass] = useState(false);
  const [loginRemember, setLoginRemember] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [loginForgotNotice, setLoginForgotNotice] = useState(false);

  const [registerForm, setRegisterForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    confirm: '',
  });
  const [registerError, setRegisterError] = useState('');

  const [checkoutForm, setCheckoutForm] = useState({
    name: '',
    phone: '',
    email: '',
    gov: 'القاهرة',
    address: '',
    payment: 'cod',
  });
  const [checkoutError, setCheckoutError] = useState('');

  const [accountNewAddr, setAccountNewAddr] = useState('');

  const [contactForm, setContactForm] = useState({
    name: '',
    phone: '',
    email: '',
    message: '',
  });
  const [contactSent, setContactSent] = useState(false);

  // Track Order state
  const [trackQuery, setTrackQuery] = useState('MRB-1042');
  const [trackedOrderId, setTrackedOrderId] = useState('MRB-1042');
  const [trackNotFound, setTrackNotFound] = useState(false);

  // Warranty Activation state
  const [warrantyForm, setWarrantyForm] = useState({
    name: '',
    phone: '',
    productId: 'morbido-medical',
    size: '160×200',
    serial: '',
    purchaseDate: '2026-12-01',
    branch: 'المتجر الإلكتروني — موربيدو',
  });
  const [warrantyError, setWarrantyError] = useState('');
  const [activatedWarranties, setActivatedWarranties] = useState([]);
  const [activeCertificate, setActiveCertificate] = useState(null);

  // Sync user with parent currentUser
  useEffect(() => {
    setUser(currentUser);
  }, [currentUser]);

  // Persist cart, wishlist & saved addresses locally
  useEffect(() => {
    try {
      window.localStorage.setItem('morbido_saved_addresses', JSON.stringify(savedAddresses));
    } catch {}
  }, [savedAddresses]);

  // Support QR / deep-link warranty verification (?verify_warranty=true&prod_name=...&serial=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('verify_warranty') === 'true') {
        const prodName = params.get('prod_name') || '';
        const serial = params.get('serial') || '';
        const matchedProd = PRODUCTS.find((p) =>
          prodName && (p.nameAr.includes(prodName) || prodName.includes(p.nameAr))
        );
        setWarrantyForm((prev) => ({
          ...prev,
          ...(matchedProd ? { productId: matchedProd.id } : {}),
          ...(serial ? { serial } : {}),
        }));
        setPage('warranty');
      }
    } catch {}
  }, []);

  // Persist cart & wishlist locally
  useEffect(() => {
    try {
      window.localStorage.setItem('morbido_gfcgh_cart', JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem('morbido_gfcgh_wishlist', JSON.stringify(wishlist));
    } catch {}
  }, [wishlist]);

  // Load real orders & warranties from Supabase
  useEffect(() => {
    let cancelled = false;
    getOrdersFromDatabase()
      .then((list) => {
        if (!cancelled && Array.isArray(list) && list.length > 0) {
          setOrders(list.map(mapStoreOrderToGfcgh));
        }
      })
      .catch(() => {});
    getWarrantiesFromDatabase()
      .then((list) => {
        if (!cancelled && Array.isArray(list) && list.length > 0) {
          setActivatedWarranties(
            list.map((w) => ({
              certId: w.id,
              name: w.customerName,
              phone: w.phone,
              productNameAr: w.productName || w.productType || 'منتج موربيدو',
              productNameEn: w.productName || w.productType || 'Morbido Product',
              size: '',
              serial: w.serialNumber || '',
              purchaseDate: w.purchaseDate || '',
              expiryDate: '',
              branch: w.notes || 'موربيدو',
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync HTML dir/lang with selector
  useEffect(() => {
    document.documentElement.dir = isEn ? 'ltr' : 'rtl';
    document.documentElement.lang = isEn ? 'en' : 'ar';
  }, [isEn]);

  // Sync HTML dark class and persist theme preference
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('morbido-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage access errors in restricted iframes
    }
  }, [isDark]);

  // Helper: Show toast
  const showToast = (message) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  };

  // Helper: Navigate cleanly
  const navigate = (nextPage, opts = {}) => {
    if (nextPage === 'warranty' && typeof onOpenWarranty === 'function') {
      setMobileMenuOpen(false);
      setProductsMenuOpen(false);
      setCartDrawerOpen(false);
      onOpenWarranty();
      return;
    }
    if (nextPage === 'track' && typeof onOpenTracking === 'function') {
      setMobileMenuOpen(false);
      setProductsMenuOpen(false);
      setCartDrawerOpen(false);
      onOpenTracking(opts.query || '');
      return;
    }
    if (
      nextPage === 'account' &&
      (user?.isAdmin || user?.isDesigner || user?.role === 'admin' || user?.role === 'designer')
    ) {
      setMobileMenuOpen(false);
      setProductsMenuOpen(false);
      setCartDrawerOpen(false);
      onOpenAdmin();
      return;
    }
    if (opts.category) setCatalogCategory(opts.category);
    if (opts.productId) {
      setSelectedProductId(opts.productId);
      setPdpImageIdx(0);
      setPdpQty(1);
      setPdpSize('160x200');
      setPdpTab('details');
    }
    setPage(nextPage);
    setMobileMenuOpen(false);
    setProductsMenuOpen(false);
    setCartDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Derived active product
  const activeProduct = useMemo(
    () => PRODUCTS.find((p) => p.id === selectedProductId) || PRODUCTS[0],
    [selectedProductId]
  );

  // Derived price for PDP size
  const getScaledPrice = (basePrice, sizeId, isMattress) => {
    if (!isMattress) return basePrice;
    const found = SIZE_OPTIONS.find((s) => s.id === sizeId);
    return Math.round((basePrice * (found ? found.factor : 1)) / 50) * 50;
  };

  // Cart calculations
  const cartItems = useMemo(
    () =>
      cart
        .map((item) => {
          const prod = PRODUCTS.find((p) => p.id === item.productId);
          return prod ? { ...item, product: prod } : null;
        })
        .filter(Boolean),
    [cart]
  );

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    if (!promoApplied) return 0;
    if (appliedCoupon) {
      if (appliedCoupon.type === 'percentage') {
        return Math.round(subtotal * ((Number(appliedCoupon.value) || 0) / 100));
      }
      return Math.min(subtotal, Number(appliedCoupon.value) || 0);
    }
    return Math.round(subtotal * 0.1);
  }, [promoApplied, appliedCoupon, subtotal]);
  const shippingCost = computeLiveShipping(subtotal, checkoutForm.gov, storeShippingConfig);
  const totalAmount = Math.max(0, subtotal - discountAmount + shippingCost);

  // Cart mutators
  const addToCart = (product, sizeId = '160x200', qty = 1, openDrawer = true) => {
    const sizeLabel = product.isMattress
      ? SIZE_OPTIONS.find((s) => s.id === sizeId)?.label || '160×200'
      : isEn
      ? 'Standard'
      : 'مقاس قياسي';
    const unitPrice = getScaledPrice(product.price, sizeId, product.isMattress);
    const key = `${product.id}-${product.isMattress ? sizeId : 'std'}`;

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, qty: i.qty + qty } : i
        );
      }
      return [
        ...prev,
        { key, productId: product.id, sizeId, sizeLabel, unitPrice, qty },
      ];
    });
    showToast(
      isEn
        ? `Added ${product.nameEn} to your cart`
        : `تمت إضافة "${product.nameAr}" إلى سلة التسوق`
    );
    if (openDrawer) setCartDrawerOpen(true);
  };

  const updateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, qty: Math.max(1, item.qty + delta) } : item
        )
    );
  };

  const removeFromCart = (key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
    showToast(isEn ? 'Item removed from cart' : 'تم حذف المنتج من السلة');
  };

  const toggleWishlist = (productId) => {
    const exists = wishlist.includes(productId);
    setWishlist((prev) =>
      exists ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    showToast(
      exists
        ? isEn
          ? 'Removed from wishlist'
          : 'تمت الإزالة من المفضلة'
        : isEn
        ? 'Saved to wishlist'
        : 'تمت الإضافة إلى المفضلة'
    );
  };

  // Catalog filtered list
  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    let list = PRODUCTS.filter((p) => {
      if (catalogCategory !== 'all' && p.category !== catalogCategory) return false;
      if (p.price > maxPrice) return false;
      if (
        q &&
        !p.nameAr.toLowerCase().includes(q) &&
        !p.nameEn.toLowerCase().includes(q) &&
        !p.shortDescAr.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'rating') list = [...list].sort((a, b) => b.rating - a.rating);
    if (sortBy === 'discount')
      list = [...list].sort(
        (a, b) =>
          getDiscountPct(b.price, b.oldPrice) - getDiscountPct(a.price, a.oldPrice)
      );
    return list;
  }, [PRODUCTS, catalogCategory, catalogSearch, maxPrice, sortBy]);

  // Hero slides data
  const heroSlides = useMemo(
    () => [
      {
        id: 1,
        eyebrow: storeSitePhrases?.slide1_subtitle || 'PREMIUM SLEEP COLLECTION',
        brand: 'morbido',
        subBrand: 'MATTRESS',
        headlineAr: storeSitePhrases?.slide1_title || 'تجربة نوم استثنائية .. لراحة تدوم',
        headlineEn: 'Exceptional Sleep .. Lasting Comfort',
        ctaAr: 'تسوق الآن',
        ctaEn: 'Shop Now',
        image: ASSETS.heroBedroom,
        target: () => navigate('products', { category: 'all' }),
      },
      {
        id: 2,
        eyebrow: storeSitePhrases?.slide2_subtitle || 'ORTHOPEDIC EXCELLENCE',
        brand: 'morbido',
        subBrand: 'MEDICAL LINE',
        headlineAr: storeSitePhrases?.slide2_title || 'دعم طبي مثالي للعمود الفقري طوال الليل',
        headlineEn: 'Medical-Grade Spinal Alignment All Night',
        ctaAr: 'اكتشف الطبية',
        ctaEn: 'Explore Medical',
        image: ASSETS.mattressNavy,
        target: () => navigate('product', { productId: 'morbido-medical' }),
      },
      {
        id: 3,
        eyebrow: storeSitePhrases?.slide3_subtitle || 'NATURAL BREATHABLE LUXURY',
        brand: 'morbido',
        subBrand: 'LATEX SERIES',
        headlineAr: storeSitePhrases?.slide3_title || 'انتعاش اللاتكس الطبيعي لنوم عميق وهادئ',
        headlineEn: 'Cool Natural Latex for Restorative Sleep',
        ctaAr: 'تسوق اللاتكس',
        ctaEn: 'Shop Latex',
        image: ASSETS.mattressLatex,
        target: () => navigate('product', { productId: 'morbido-latex' }),
      },
    ],
    [isEn, storeSitePhrases]
  );

  // Advisor recommendation engine
  const advisorResult = useMemo(() => {
    const { position, backPain, firmness } = advisorAnswers;
    let recId = 'morbido-medical';
    let reasonAr = 'توازن مثالي بين دعم الفقرات والراحة اليومية بناءً على اختياراتك.';
    let altId = 'morbido-hotel';

    if (backPain === 'yes' && firmness === 'firm') {
      recId = 'morbido-medical-luxury';
      reasonAr =
        'توفر طبقات الميموري فوم الطبي مع القاعدة عالية الكثافة أقصى دعم لأسفل الظهر وتقليل نقاط الضغط.';
      altId = 'morbido-medical';
    } else if (firmness === 'soft' && position === 'side') {
      recId = 'imperial-latex-pocket';
      reasonAr =
        'مناسبة تماماً للنوم على الجنب بفضل ليونة اللاتكس الطبيعي التي تحتضن الكتفين والوركين.';
      altId = 'morbido-latex';
    } else if (position === 'back' && backPain === 'yes') {
      recId = 'morbido-medical';
      reasonAr =
        'مرتبة طبية متوازنة تحافظ على استقامة العمود الفقري أثناء النوم على الظهر.';
      altId = 'morbido-medical-luxury';
    } else if (firmness === 'medium' && position === 'side') {
      recId = 'crown-cooling-pocket';
      reasonAr =
        'نظام 7 مناطق سوست منفصلة مع تبريد ذكي يناسب النوم المريح على الجنب دون حرارة.';
      altId = 'morbido-hotel';
    } else if (firmness === 'medium') {
      recId = 'morbido-latex';
      reasonAr =
        'خامة لاتكس مثقبة تمنحك استجابة طبيعية وتهوية ممتازة لجميع وضعيات النوم.';
      altId = 'morbido-hotel';
    } else if (firmness === 'soft') {
      recId = 'morbido-hotel';
      reasonAr =
        'طبقة يوروتوب فندقية تمنحك نعومة غامرة مع ثبات داخلي ممتاز.';
      altId = 'imperial-latex-pocket';
    }

    return {
      primary: PRODUCTS.find((p) => p.id === recId) || PRODUCTS[0],
      secondary: PRODUCTS.find((p) => p.id === altId) || PRODUCTS[1],
      reasonAr,
    };
  }, [PRODUCTS, advisorAnswers]);

  // Visible reviews for carousel (3 visible on desktop)
  const visibleReviews = useMemo(() => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      out.push(SAMPLE_REVIEWS[(reviewStart + i) % SAMPLE_REVIEWS.length]);
    }
    return out;
  }, [SAMPLE_REVIEWS, reviewStart]);

  // Search form submit
  const handleHeaderSearch = (e) => {
    e.preventDefault();
    setCatalogSearch(headerSearch);
    navigate('products', { category: 'all' });
  };

  // Scroll related carousel
  const scrollRelated = (dir) => {
    if (!relatedScrollRef.current) return;
    relatedScrollRef.current.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  // ============================================================================
  // HEADER (Mirrors Reference Image 01 & 02)
  // ============================================================================
  const renderHeader = () => (
    <>
      {storeSitePhrases?.top_delivery_banner && storeSitePhrases?.top_delivery_banner_enabled !== 'false' && (
        <div className="bg-gradient-to-l from-[#073B65] via-[#075A8D] to-[#0E7490] text-white text-[11px] sm:text-xs font-bold py-2 px-4 text-center flex items-center justify-center gap-2">
          {storeSitePhrases?.top_delivery_banner_badge && (
            <span className="bg-white/20 px-2 py-0.5 rounded-full text-[10px] font-extrabold">
              {storeSitePhrases.top_delivery_banner_badge}
            </span>
          )}
          <span>{storeSitePhrases.top_delivery_banner}</span>
        </div>
      )}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0B233D]/95 backdrop-blur-md border-b border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_2px_16px_rgba(7,59,101,0.04)]">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4 lg:gap-6">
        {/* Right/Brand Zone */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center text-[#073B65] dark:text-[#F0F7FC] hover:bg-[#DCEFFA]/60 dark:hover:bg-[#163F68] cursor-pointer"
            aria-label={isEn ? 'Open Menu' : 'فتح القائمة'}
          >
            <Menu className="w-5 h-5" />
          </button>
          <MorbidoLogo onClick={() => navigate('home')} />
        </div>

        {/* Search Input (Desktop) */}
        <form
          onSubmit={handleHeaderSearch}
          className="hidden md:flex items-center relative flex-1 max-w-[200px] xl:max-w-[250px]"
        >
          <input
            type="text"
            value={headerSearch}
            onChange={(e) => setHeaderSearch(e.target.value)}
            placeholder={isEn ? 'Search for a mattress...' : 'ابحث عن منتج...'}
            className="w-full h-10 xl:h-11 rounded-full bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 pe-10 text-sm text-[#102F50] dark:text-[#DCEFFA] placeholder:text-[#6B86A3] dark:placeholder:text-[#7DA0BD] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6] focus:bg-white dark:focus:bg-[#0F2F52] transition-colors"
          />
          <button
            type="submit"
            className="absolute end-3 text-[#073B65] dark:text-[#F0F7FC] hover:text-[#075A8D] dark:hover:text-[#65BFC6] p-1 cursor-pointer"
            aria-label={isEn ? 'Search' : 'بحث'}
          >
            <Search className="w-4 h-4" />
          </button>
        </form>

        {/* Primary Nav Links (Desktop) */}
        <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[13.5px] xl:text-[14.5px] font-semibold text-[#102F50] dark:text-[#DCEFFA]">
          <button
            type="button"
            onClick={() => navigate('home')}
            className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#075A8D] dark:hover:text-[#65BFC6] ${
              page === 'home' ? 'text-[#075A8D] dark:text-[#65BFC6]' : ''
            }`}
          >
            {isEn ? 'Home' : 'الرئيسية'}
            {page === 'home' && (
              <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#075A8D] dark:bg-[#1D74AB]" />
            )}
          </button>

          {/* Products dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProductsMenuOpen((v) => !v)}
              onBlur={() => setTimeout(() => setProductsMenuOpen(false), 180)}
              className={`relative py-2 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#075A8D] dark:hover:text-[#65BFC6] ${
                page === 'products' || page === 'product' ? 'text-[#075A8D] dark:text-[#65BFC6]' : ''
              }`}
            >
              <span>{isEn ? 'Products' : 'المنتجات'}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${productsMenuOpen ? 'rotate-180' : ''}`} />
              {(page === 'products' || page === 'product') && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#075A8D] dark:bg-[#1D74AB]" />
              )}
            </button>

            {productsMenuOpen && (
              <div className="absolute top-full start-0 mt-2 w-56 bg-white dark:bg-[#0B233D] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_14px_34px_rgba(7,59,101,0.12)] py-2 z-50">
                <button
                  type="button"
                  onMouseDown={() => navigate('products', { category: 'all' })}
                  className="w-full text-start px-4 py-2.5 text-sm font-semibold text-[#102F50] dark:text-[#DCEFFA] hover:bg-[#F7FAFD] dark:hover:bg-[#102F50] hover:text-[#075A8D] dark:hover:text-[#65BFC6] cursor-pointer"
                >
                  {isEn ? 'All Products' : 'جميع المنتجات'}
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onMouseDown={() => navigate('products', { category: cat.id })}
                    className="w-full text-start px-4 py-2.5 text-sm text-[#4D6A88] dark:text-[#A4C3DC] hover:bg-[#F7FAFD] dark:hover:bg-[#102F50] hover:text-[#073B65] dark:hover:text-[#F0F7FC] cursor-pointer"
                  >
                    {isEn ? cat.titleEn : cat.titleAr}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('track')}
            className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#075A8D] dark:hover:text-[#65BFC6] ${
              page === 'track' ? 'text-[#075A8D] dark:text-[#65BFC6]' : ''
            }`}
          >
            {isEn ? 'Track Order' : 'تتبع طلبك'}
            {page === 'track' && (
              <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#075A8D] dark:bg-[#1D74AB]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('warranty')}
            className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#075A8D] dark:hover:text-[#65BFC6] ${
              page === 'warranty' ? 'text-[#075A8D] dark:text-[#65BFC6]' : ''
            }`}
          >
            {isEn ? 'Activate Warranty' : 'تفعيل الضمان'}
            {page === 'warranty' && (
              <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#075A8D] dark:bg-[#1D74AB]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('advisor')}
            className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#075A8D] dark:hover:text-[#65BFC6] ${
              page === 'advisor' ? 'text-[#075A8D] dark:text-[#65BFC6]' : ''
            }`}
          >
            {isEn ? 'Sleep Advisor' : 'مستشار النوم'}
            {page === 'advisor' && (
              <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#075A8D] dark:bg-[#1D74AB]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('about')}
            className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#075A8D] dark:hover:text-[#65BFC6] ${
              page === 'about' ? 'text-[#075A8D] dark:text-[#65BFC6]' : ''
            }`}
          >
            {isEn ? 'About' : 'عن موربيدو'}
            {page === 'about' && (
              <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#075A8D] dark:bg-[#1D74AB]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('contact')}
            className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#075A8D] dark:hover:text-[#65BFC6] ${
              page === 'contact' ? 'text-[#075A8D] dark:text-[#65BFC6]' : ''
            }`}
          >
            {isEn ? 'Contact' : 'تواصل معنا'}
            {page === 'contact' && (
              <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#075A8D] dark:bg-[#1D74AB]" />
            )}
          </button>
        </nav>

        {/* Actions Zone */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate(user ? 'account' : 'login')}
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#073B65] dark:text-[#F0F7FC] hover:bg-[#DCEFFA]/60 dark:hover:bg-[#163F68] transition-colors cursor-pointer"
            aria-label={isEn ? 'Account' : 'حسابي'}
            title={user ? user.name : isEn ? 'Sign In' : 'تسجيل الدخول'}
          >
            <User className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#073B65] dark:text-[#F0F7FC] hover:bg-[#DCEFFA]/60 dark:hover:bg-[#163F68] transition-colors cursor-pointer"
            aria-label={isEn ? 'Shopping Cart' : 'سلة التسوق'}
          >
            <ShoppingCart className="w-5 h-5" />
            <span className="absolute -top-0.5 -end-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#075A8D] dark:bg-[#1D74AB] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-sm">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsDark((d) => {
                const next = !d;
                showToast(
                  next
                    ? isEn
                      ? 'Dark mode enabled'
                      : 'تم تفعيل الوضع الليلي'
                    : isEn
                    ? 'Light mode enabled'
                    : 'تم تفعيل الوضع النهاري'
                );
                return next;
              });
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center border border-[#DCEFFA] dark:border-[#1E4770] bg-white dark:bg-[#0F2F52] text-[#073B65] dark:text-[#65BFC6] hover:bg-[#DCEFFA]/60 dark:hover:bg-[#163F68] transition-colors cursor-pointer shrink-0"
            aria-label={isEn ? (isDark ? 'Switch to light mode' : 'Switch to dark mode') : isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
            title={isEn ? (isDark ? 'Light Mode' : 'Dark Mode') : isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = isEn ? 'ar' : 'en';
              setLang(next);
              showToast(next === 'en' ? 'Switched to English (LTR Preview)' : 'تم التبديل إلى اللغة العربية');
            }}
            className="hidden sm:flex items-center gap-1 h-9 px-3 rounded-full border border-[#DCEFFA] dark:border-[#1E4770] bg-white dark:bg-[#0B233D] hover:bg-[#F7FAFD] dark:hover:bg-[#102F50] text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[#075A8D] dark:text-[#65BFC6]" />
            <span>{isEn ? 'EN' : 'AR'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#073B65]/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative bg-white dark:bg-[#0B233D] w-[300px] max-w-[85vw] h-full shadow-2xl flex flex-col p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#E2EDF5] dark:border-[#1B3E62]">
              <MorbidoLogo compact onClick={() => navigate('home')} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-9 h-9 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleHeaderSearch} className="relative mb-6">
              <input
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder={isEn ? 'Search...' : 'ابحث عن منتج...'}
                className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 pe-10 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
              />
              <button type="submit" className="absolute end-3 top-3 text-[#073B65] dark:text-[#F0F7FC]">
                <Search className="w-4 h-4" />
              </button>
            </form>

            <nav className="flex flex-col gap-1.5 text-[15px] font-semibold">
              {[
                { id: 'home', labelAr: 'الرئيسية', labelEn: 'Home' },
                { id: 'products', labelAr: 'جميع المنتجات', labelEn: 'All Products' },
                { id: 'track', labelAr: 'تتبع طلبك', labelEn: 'Track Order' },
                { id: 'warranty', labelAr: 'تفعيل الضمان', labelEn: 'Activate Warranty' },
                { id: 'advisor', labelAr: 'مستشار النوم الذكي', labelEn: 'Sleep Advisor' },
                { id: 'cart', labelAr: `سلة التسوق (${cartCount})`, labelEn: `Cart (${cartCount})` },
                { id: user ? 'account' : 'login', labelAr: user ? 'حسابي' : 'تسجيل الدخول', labelEn: user ? 'My Account' : 'Sign In' },
                { id: 'about', labelAr: 'عن موربيدو', labelEn: 'About Morbido' },
                { id: 'contact', labelAr: 'تواصل معنا', labelEn: 'Contact Us' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`text-start px-4 py-3 rounded-xl transition-colors cursor-pointer ${
                    page === item.id
                      ? 'bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC]'
                      : 'text-[#102F50] dark:text-[#DCEFFA] hover:bg-[#F7FAFD] dark:hover:bg-[#102F50]'
                  }`}
                >
                  {isEn ? item.labelEn : item.labelAr}
                </button>
              ))}
            </nav>

            <div className="mt-auto pt-6 border-t border-[#E2EDF5] dark:border-[#1B3E62] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#4D6A88] dark:text-[#A4C3DC]">
                  {isEn ? 'Appearance' : 'المظهر'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsDark((d) => !d)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] cursor-pointer"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5 text-[#65BFC6]" /> : <Moon className="w-3.5 h-3.5 text-[#075A8D] dark:text-[#65BFC6]" />}
                  <span>{isDark ? (isEn ? 'Light Mode' : 'الوضع النهاري') : (isEn ? 'Dark Mode' : 'الوضع الليلي')}</span>
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#4D6A88] dark:text-[#A4C3DC]">
                  {isEn ? 'Language' : 'اللغة'}
                </span>
                <button
                  type="button"
                  onClick={() => setLang(isEn ? 'ar' : 'en')}
                  className="px-4 py-2 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] cursor-pointer"
                >
                  {isEn ? 'العربية (AR)' : 'English (EN)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
    </>
  );

  // ============================================================================
  // A. HOMEPAGE VIEW (Faithfully mirrors Reference Image 01)
  // ============================================================================
  const renderHome = () => {
    const slide = heroSlides[heroSlide];
    const useNewBanners = storeSitePhrases?.hero_slider_mode === 'new_banners';
    const newBanners = [
      { src: '/hero/hero-slide-01.jpg', alt: 'موربيدو — راحة تستحقها كل ليلة', target: () => navigate('products', { category: 'all' }) },
      { src: '/hero/hero-slide-02.jpg', alt: 'موربيدو — نوم أعمق.. راحة أفضل', target: () => navigate('products', { category: 'pillows' }) },
      { src: '/hero/hero-slide-03.jpg', alt: 'موربيدو — اختيارك الذكي.. لراحة تدوم', target: () => navigate('products', { category: 'pillows' }) },
    ];
    const activeNewBanner = newBanners[heroSlide % newBanners.length];

    return (
      <main>
        {/* 1. LUXURY HERO SECTION */}
        {useNewBanners ? (
          <section className="relative w-full bg-[#073B65] overflow-hidden">
            <div className="relative w-full aspect-[16/9] max-h-[680px] mx-auto">
              <img
                src={activeNewBanner.src}
                alt={activeNewBanner.alt}
                onClick={activeNewBanner.target}
                className="w-full h-full object-cover cursor-pointer transition-all duration-500"
              />
              <button
                type="button"
                onClick={() => setHeroSlide((i) => (i - 1 + newBanners.length) % newBanners.length)}
                aria-label="الشريحة السابقة"
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/40 hover:bg-[#073B65]/80 text-white backdrop-blur flex items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
              <button
                type="button"
                onClick={() => setHeroSlide((i) => (i + 1) % newBanners.length)}
                aria-label="الشريحة التالية"
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/40 hover:bg-[#073B65]/80 text-white backdrop-blur flex items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-10">
                {newBanners.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setHeroSlide(i)}
                    aria-label={`شريحة ${i + 1}`}
                    className={`h-2.5 rounded-full transition-all cursor-pointer ${
                      heroSlide % newBanners.length === i ? 'w-8 bg-[#38BDF8]' : 'w-2.5 bg-white/60 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            </div>
          </section>
        ) : (
        <section className="relative bg-gradient-to-b from-[#EFF7FC] dark:from-[#091E35] to-[#FFFFFF] dark:to-[#0B233D] overflow-hidden">
          <div className="relative w-full min-h-[460px] sm:min-h-[520px] lg:min-h-[560px] flex items-center">
            {/* Background photo */}
            <SmartImage
              src={slide.image}
              alt={isEn ? slide.headlineEn : slide.headlineAr}
              fallbackTitle="MORBIDO MATTRESS"
              className={`absolute inset-0 w-full h-full transition-all duration-500 ${
                slide.id === 1 ? 'object-cover object-center' : 'object-contain object-left bg-gradient-to-r from-[#EFF7FC] dark:from-[#091E35] to-[#FFFFFF] dark:to-[#0B233D]'
              }`}
            />

            {/* Soft luxury ice-blue gradient scrim for crisp Arabic/English readability */}
            <div
              className={`absolute inset-0 ${
                isEn
                  ? 'bg-gradient-to-r from-white/95 via-white/80 to-white/10 dark:from-[#06182A]/95 dark:via-[#06182A]/82 dark:to-[#06182A]/20'
                  : 'bg-gradient-to-l from-white/92 via-white/75 to-white/10 dark:from-[#06182A]/95 dark:via-[#06182A]/80 dark:to-[#06182A]/20'
              }`}
            />

            {/* Subtle decorative sky-blue wave arch matching Reference 01 */}
            <svg
              className="absolute inset-x-0 bottom-0 w-full h-16 pointer-events-none"
              viewBox="0 0 1440 80"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0,40 C360,90 1080,0 1440,52 L1440,80 L0,80 Z"
                className="fill-white dark:fill-[#06182A]"
                fillOpacity="0.96"
              />
            </svg>

            {/* Hero Foreground Content */}
            <div className="relative z-10 max-w-[1380px] mx-auto w-full px-5 sm:px-8 lg:px-12 py-14 flex flex-col lg:flex-row items-center justify-between gap-8">
              {/* Brand Copy Column */}
              <div className="max-w-xl w-full flex flex-col items-start text-start">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xs sm:text-sm font-bold tracking-[0.22em] text-[#075A8D] dark:text-[#65BFC6]" dir="ltr">
                    {slide.eyebrow}
                  </span>
                  <span className="w-12 h-[1.5px] bg-[#65BFC6]" />
                </div>

                <h1
                  className="font-['Playfair_Display',serif] italic font-bold text-[#073B65] dark:text-[#F0F7FC] leading-[0.95] text-[56px] sm:text-[74px] lg:text-[86px] tracking-tight"
                  dir="ltr"
                >
                  {slide.brand}
                </h1>

                <p
                  className="text-[#65BFC6] font-bold tracking-[0.34em] text-sm sm:text-lg mt-1 mb-5"
                  dir="ltr"
                >
                  {slide.subBrand}
                </p>

                <p className="text-xl sm:text-2xl lg:text-[26px] font-bold text-[#073B65] dark:text-[#F0F7FC] leading-snug mb-7 [text-wrap:balance]">
                  {isEn ? slide.headlineEn : slide.headlineAr}
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={slide.target}
                    className="group inline-flex items-center gap-3 bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-base px-7 py-3.5 rounded-full shadow-[0_10px_28px_rgba(7,59,101,0.28)] transition-all duration-200 cursor-pointer whitespace-nowrap"
                  >
                    <span>{isEn ? slide.ctaEn : slide.ctaAr}</span>
                    <span className="w-7 h-7 rounded-full bg-white dark:bg-[#0B233D] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center transition-transform group-hover:scale-105">
                      {isEn ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('advisor')}
                    className="inline-flex items-center gap-2 bg-white/90 dark:bg-[#0B233D]/90 hover:bg-[#DCEFFA] dark:hover:bg-[#163F68] border border-[#DCEFFA] dark:border-[#1E4770] text-[#073B65] dark:text-[#F0F7FC] font-bold text-sm px-5 py-3.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Moon className="w-4 h-4 text-[#075A8D] dark:text-[#65BFC6]" />
                    <span>{isEn ? 'Find Your Mattress' : 'مستشار النوم'}</span>
                  </button>
                </div>

                {/* Carousel indicator 1 / 3 + arrows */}
                <div className="flex items-center gap-3 mt-9">
                  <span className="text-sm font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums" dir="ltr">
                    {heroSlide + 1} / {heroSlides.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setHeroSlide((i) => (i - 1 + heroSlides.length) % heroSlides.length)
                      }
                      className="w-9 h-9 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#075A8D] dark:hover:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                      aria-label="Previous slide"
                    >
                      {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroSlide((i) => (i + 1) % heroSlides.length)}
                      className="w-9 h-9 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#075A8D] dark:hover:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                      aria-label="Next slide"
                    >
                      {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* 10 Years Warranty Seal */}
              <div className="self-end lg:self-start lg:mt-4">
                <WarrantySeal isEn={isEn} />
              </div>
            </div>
          </div>
        </section>
        )}

        {/* 2. FIVE-ITEM TRUST BAR */}
        <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 -mt-5 relative z-20">
          <div className="bg-white dark:bg-[#0B233D] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_12px_36px_rgba(7,59,101,0.07)] px-4 sm:px-6 py-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-y-5 divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E2EDF5] dark:divide-[#1B3E62]">
              <div className="flex items-center justify-center gap-3 px-3">
                <Gem className="w-8 h-8 text-[#075A8D] dark:text-[#65BFC6] shrink-0" strokeWidth={1.6} />
                <div className="leading-snug">
                  <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC]">
                    {isEn ? 'Global Quality' : 'جودة عالمية'}
                  </div>
                  <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                    {isEn ? 'Premium materials' : 'بخامات فائقة'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 px-3">
                <Users className="w-8 h-8 text-[#075A8D] dark:text-[#65BFC6] shrink-0" strokeWidth={1.6} />
                <div className="leading-snug">
                  <div className="text-sm font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums" dir="ltr">
                    +50,000
                  </div>
                  <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                    {isEn ? 'Happy customers*' : 'عميل سعيد *'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center px-3 col-span-2 sm:col-span-1">
                <IsoEmblem />
              </div>

              <div className="flex items-center justify-center gap-3 px-3">
                <ShieldCheck className="w-8 h-8 text-[#075A8D] dark:text-[#65BFC6] shrink-0" strokeWidth={1.6} />
                <div className="leading-snug">
                  <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC]">
                    {isEn ? '10 Years Warranty' : 'ضمان حقيقي'}
                  </div>
                  <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                    {isEn ? 'Full coverage*' : '10 سنوات *'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 px-3">
                <Headphones className="w-8 h-8 text-[#075A8D] dark:text-[#65BFC6] shrink-0" strokeWidth={1.6} />
                <div className="leading-snug">
                  <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC]">
                    {isEn ? 'Dedicated Support' : 'دعم فني متميز'}
                  </div>
                  <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                    {isEn ? 'Sleep specialists' : 'على مدار الساعة'}
                  </div>
                </div>
              </div>
            </div>
            <p className="text-center text-[11px] text-[#6B86A3] dark:text-[#84A7C4] mt-3">
              {isEn
                ? '* Demonstration UI metrics for prototype showcase purposes.'
                : '* الأرقام والشهادات المعروضة هي بيانات توضيحية لأغراض عرض الواجهة التجريبية.'}
            </p>
          </div>
        </section>

        {/* 3. FOUR IMAGE-BASED CATEGORY CARDS */}
        <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mt-10 sm:mt-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate('products', { category: cat.id })}
                className="group relative bg-gradient-to-l from-[#FFFFFF] dark:from-[#0B233D] via-[#F7FAFD] dark:via-[#0B233D] to-[#DCEFFA]/75 dark:to-[#13365A]/80 rounded-2xl border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#65BFC6] shadow-[0_6px_22px_rgba(7,59,101,0.05)] hover:shadow-[0_12px_30px_rgba(7,59,101,0.1)] h-36 px-5 flex items-center justify-between gap-3 overflow-hidden transition-all duration-200 cursor-pointer text-start"
              >
                <div className="flex flex-col items-start gap-2.5 z-10 min-w-0">
                  <h3 className="text-base sm:text-[17px] font-extrabold text-[#073B65] dark:text-[#F0F7FC] leading-snug">
                    {isEn ? cat.titleEn : cat.titleAr}
                  </h3>
                  <span className="w-8 h-8 rounded-full border border-[#65BFC6] bg-white dark:bg-[#0B233D] text-[#075A8D] dark:text-[#65BFC6] group-hover:bg-[#073B65] dark:group-hover:bg-[#146091] group-hover:border-[#073B65] dark:group-hover:border-[#65BFC6] group-hover:text-white dark:group-hover:text-white flex items-center justify-center transition-colors">
                    {isEn ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                  </span>
                </div>

                <div className="w-36 h-28 shrink-0 rounded-xl overflow-hidden bg-white/60 dark:bg-[#EAF2F8]">
                  <SmartImage
                    src={cat.image}
                    alt={isEn ? cat.titleEn : cat.titleAr}
                    fallbackTitle={cat.titleAr}
                    className={`w-full h-full transition-transform duration-300 group-hover:scale-105 ${cat.imageClass}`}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 4. CUSTOMER REVIEWS CAROUSEL */}
        <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-16">
          <div className="text-center mb-7">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
              {isEn ? 'Customer Reviews' : 'آراء عملائنا'}
            </h2>
            <p className="text-xs text-[#6B86A3] dark:text-[#84A7C4] mt-1.5">
              {isEn
                ? 'Sample UI testimonials displayed for prototype illustration'
                : 'آراء تجريبية توضيحية للعرض فقط'}
            </p>
          </div>

          <div className="relative flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setReviewStart((i) => (i - 1 + SAMPLE_REVIEWS.length) % SAMPLE_REVIEWS.length)
              }
              className="hidden sm:flex w-10 h-10 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#075A8D] dark:hover:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] items-center justify-center shrink-0 shadow-xs transition-colors cursor-pointer"
              aria-label="Previous review"
            >
              {isEn ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 flex-1">
              {visibleReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white dark:bg-[#0B233D] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_6px_24px_rgba(7,59,101,0.04)] p-5 flex items-center gap-4"
                >
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#075A8D] to-[#65BFC6] text-white font-bold text-base flex items-center justify-center shrink-0 ring-4 ring-[#DCEFFA] dark:ring-[#1E4770]">
                    {rev.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <RatingStars rating={rev.rating} />
                      <span className="text-[11px] text-[#6B86A3] dark:text-[#84A7C4] truncate">{rev.cityAr}</span>
                    </div>
                    <p className="text-sm text-[#102F50] dark:text-[#DCEFFA] font-medium leading-relaxed line-clamp-2 mb-2">
                      "{isEn ? rev.textEn : rev.textAr}"
                    </p>
                    <div className="text-xs font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                      {isEn ? rev.nameEn : rev.nameAr}
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setReviewStart((i) => (i + 1) % SAMPLE_REVIEWS.length)}
              className="hidden sm:flex w-10 h-10 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#075A8D] dark:hover:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] items-center justify-center shrink-0 shadow-xs transition-colors cursor-pointer"
              aria-label="Next review"
            >
              {isEn ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
          </div>
        </section>

        {/* 5. SMART SLEEP ADVISOR BANNER */}
        <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mt-14">
          <div className="relative rounded-3xl overflow-hidden border border-[#DCEFFA] dark:border-[#1E4770] shadow-[0_12px_36px_rgba(7,59,101,0.08)] min-h-[168px] flex items-center">
            <SmartImage
              src={ASSETS.sleepBanner}
              alt={isEn ? 'Smart Sleep Advisor' : 'مستشار النوم الذكي'}
              fallbackTitle="مستشار النوم الذكي"
              className="absolute inset-0 w-full h-full object-cover object-left"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-[#DCEFFA] via-[#EEF6FC]/95 to-transparent sm:via-[#EEF6FC]/92 dark:from-[#0B233D] dark:via-[#0B233D]/95 dark:to-[#0B233D]/15" />

            <div className="relative z-10 w-full px-6 sm:px-10 lg:px-14 py-8 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="hidden md:block w-36 shrink-0" />
              <div className="text-center">
                <div className="inline-flex items-center gap-2 text-2xl sm:text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-2">
                  <Moon className="w-7 h-7 text-[#65BFC6] fill-[#65BFC6]/30" />
                  <span>{isEn ? 'Smart Sleep Advisor' : 'مستشار النوم الذكي'}</span>
                </div>
                <p className="text-sm sm:text-base text-[#102F50]/85 dark:text-[#DCEFFA]/90 font-medium max-w-md mx-auto">
                  {isEn
                    ? 'Answer just 3 quick questions and discover your ideal mattress match.'
                    : 'أجب على 3 أسئلة فقط .. واكتشف المرتبة المناسبة لك.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAdvisorStep(0);
                  setAdvisorDone(false);
                  navigate('advisor');
                }}
                className="group inline-flex items-center gap-3 bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-sm sm:text-base px-7 py-3.5 rounded-full shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{isEn ? 'Start Quiz' : 'ابدأ الاختبار'}</span>
                {isEn ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </section>

        {/* 6. FEATURED PRODUCTS GRID */}
        <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                {isEn ? 'Featured Mattresses' : 'منتجاتنا المميزة'}
              </h2>
              <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mt-1">
                {isEn
                  ? 'Handpicked medical, hotel, and natural latex mattresses for deep comfort.'
                  : 'تشكيلة مختارة من المراتب الطبية والفندقية ومراتب اللاتكس الطبيعي.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('products', { category: 'all' })}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#075A8D] dark:text-[#65BFC6] hover:text-[#073B65] dark:hover:text-[#F0F7FC] cursor-pointer whitespace-nowrap"
            >
              <span>{isEn ? 'View All Products' : 'عرض جميع المنتجات'}</span>
              {isEn ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {PRODUCTS.filter((p) => p.isMattress).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlist.includes(product.id)}
                onToggleWishlist={toggleWishlist}
                onOpenProduct={(id) => navigate('product', { productId: id })}
                onQuickAdd={(p) => addToCart(p, '160x200', 1)}
                isEn={isEn}
              />
            ))}
          </div>
        </section>

        {/* 7. STOREFRONT PROMISE STRIP (Bottom of Ref 01) */}
        <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 mt-14">
          <div className="bg-white dark:bg-[#0B233D] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] py-5 px-6 grid grid-cols-1 sm:grid-cols-3 gap-5 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E2EDF5] dark:divide-[#1B3E62]">
            <div className="flex items-center justify-center gap-3 pt-2 sm:pt-0">
              <Truck className="w-7 h-7 text-[#075A8D] dark:text-[#65BFC6]" strokeWidth={1.6} />
              <div>
                <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? 'Fast Nationwide Delivery' : 'شحن سريع'}
                </div>
                <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                  {isEn ? 'Across all governorates' : 'لكافة المحافظات'}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 pt-4 sm:pt-0">
              <CreditCard className="w-7 h-7 text-[#075A8D] dark:text-[#65BFC6]" strokeWidth={1.6} />
              <div>
                <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? 'Secure Flexible Payment' : 'دفع آمن'}
                </div>
                <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                  {isEn ? 'COD, cards & demo plans' : 'ومتنوع عند الاستلام أو البطاقة'}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 pt-4 sm:pt-0">
              <RotateCcw className="w-7 h-7 text-[#075A8D] dark:text-[#65BFC6]" strokeWidth={1.6} />
              <div>
                <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? 'Easy Returns & Exchange' : 'إرجاع واستبدال'}
                </div>
                <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                  {isEn ? 'Hassle-free policy*' : 'بسهولة خلال 14 يوماً *'}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  };

  // ============================================================================
  // B. PRODUCT DETAILS PAGE (Faithfully mirrors Reference Image 02)
  // ============================================================================
  const renderProductDetail = () => {
    const prod = activeProduct;
    const displayPrice = getScaledPrice(prod.price, pdpSize, prod.isMattress);
    const displayOldPrice = getScaledPrice(prod.oldPrice, pdpSize, prod.isMattress);
    const savings = Math.max(0, displayOldPrice - displayPrice);
    const discountPct = getDiscountPct(displayPrice, displayOldPrice);
    const related = PRODUCTS.filter((p) => p.id !== prod.id);
    const isFav = wishlist.includes(prod.id);

    return (
      <main className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Breadcrumbs */}
        <nav className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-6" aria-label="Breadcrumb">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="hover:text-[#075A8D] dark:hover:text-[#65BFC6] cursor-pointer"
          >
            {isEn ? 'Home' : 'الرئيسية'}
          </button>
          {isEn ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          <button
            type="button"
            onClick={() => navigate('products', { category: prod.category })}
            className="hover:text-[#075A8D] dark:hover:text-[#65BFC6] cursor-pointer"
          >
            {isEn ? prod.categoryLabelEn : prod.categoryLabelAr}
          </button>
          {isEn ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          <span className="font-bold text-[#073B65] dark:text-[#F0F7FC]">{isEn ? prod.nameEn : prod.nameAr}</span>
        </nav>

        {/* Main 3-Column PDP Grid matching Reference Image 02 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
          {/* 1. Gallery Column (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="relative rounded-3xl overflow-hidden bg-white dark:bg-[#0B233D] border border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_10px_34px_rgba(7,59,101,0.07)] aspect-[4/3] group">
              <SmartImage
                src={prod.images[pdpImageIdx] || prod.images[0]}
                alt={isEn ? prod.nameEn : prod.nameAr}
                fallbackTitle={prod.nameAr}
                className={`w-full h-full cursor-zoom-in transition-transform duration-500 group-hover:scale-105 ${
                  (prod.images[pdpImageIdx] || prod.images[0]) === ASSETS.heroBedroom ||
                  (prod.images[pdpImageIdx] || prod.images[0]) === ASSETS.mattressMacro
                    ? 'object-cover'
                    : 'object-contain p-5 bg-[#F7FAFD] dark:bg-[#EAF2F8]'
                }`}
              />

              {/* Discount badge */}
              {discountPct > 0 && (
                <span className="absolute top-4 start-4 bg-[#073B65] dark:bg-[#146091] text-white text-xs sm:text-sm font-bold px-3.5 py-1.5 rounded-full tabular-nums shadow-sm">
                  {isEn ? `Save ${discountPct}%` : `خصم ${discountPct}%`}
                </span>
              )}

              {/* Wishlist & Zoom buttons */}
              <div className="absolute top-4 end-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => toggleWishlist(prod.id)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all cursor-pointer shadow-sm ${
                    isFav
                      ? 'bg-[#075A8D] dark:bg-[#1D74AB] border-[#075A8D] dark:border-[#65BFC6] text-white'
                      : 'bg-white/95 dark:bg-[#0B233D]/95 border-[#DCEFFA] dark:border-[#1E4770] text-[#073B65] dark:text-[#F0F7FC] hover:bg-[#DCEFFA] dark:hover:bg-[#163F68]'
                  }`}
                  aria-label="Wishlist"
                >
                  <Heart className={`w-5 h-5 ${isFav ? 'fill-white' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomImage(prod.images[pdpImageIdx] || prod.images[0])}
                  className="w-10 h-10 rounded-full bg-white/95 dark:bg-[#0B233D]/95 border border-[#DCEFFA] dark:border-[#1E4770] text-[#073B65] dark:text-[#F0F7FC] hover:bg-[#DCEFFA] dark:hover:bg-[#163F68] flex items-center justify-center transition-colors cursor-pointer shadow-sm"
                  aria-label="Zoom image"
                >
                  <ZoomIn className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Thumbnail Strip with Prev/Next */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setPdpImageIdx((i) => (i - 1 + prod.images.length) % prod.images.length)
                }
                className="w-9 h-9 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#075A8D] dark:hover:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Previous image"
              >
                {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>

              <div className="grid grid-cols-4 gap-2.5 flex-1">
                {prod.images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setPdpImageIdx(idx)}
                    className={`rounded-xl overflow-hidden aspect-[4/3] bg-white dark:bg-[#0B233D] border-2 transition-all cursor-pointer ${
                      pdpImageIdx === idx
                        ? 'border-[#075A8D] dark:border-[#65BFC6] shadow-[0_4px_14px_rgba(7,90,141,0.2)]'
                        : 'border-[#E2EDF5] dark:border-[#1B3E62] hover:border-[#65BFC6]'
                    }`}
                  >
                    <SmartImage
                      src={img}
                      alt={`${prod.nameAr} ${idx + 1}`}
                      className={`w-full h-full ${
                        img === ASSETS.heroBedroom || img === ASSETS.mattressMacro
                          ? 'object-cover'
                          : 'object-contain p-1 bg-[#F7FAFD] dark:bg-[#EAF2F8]'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setPdpImageIdx((i) => (i + 1) % prod.images.length)}
                className="w-9 h-9 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#075A8D] dark:hover:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Next image"
              >
                {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 2. Product Purchase Info Column (4 cols) */}
          <div className="lg:col-span-4 space-y-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] leading-snug">
                {isEn ? prod.nameEn : prod.nameAr}
              </h1>

              <div className="flex items-center gap-2.5 mt-2.5 text-sm">
                <RatingStars rating={prod.rating} size="md" />
                <span className="font-bold text-[#102F50] dark:text-[#DCEFFA] tabular-nums">{prod.rating}</span>
                <span className="text-[#4D6A88] dark:text-[#A4C3DC] tabular-nums">
                  ({prod.reviewsCount.toLocaleString('en-US')} {isEn ? 'reviews' : 'تقييم'})
                </span>
              </div>

              <p className="text-sm sm:text-[15px] text-[#4D6A88] dark:text-[#A4C3DC] leading-relaxed mt-3">
                {isEn ? prod.shortDescEn : prod.shortDescAr}
              </p>
            </div>

            {/* Price & Savings */}
            <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-[#E2EDF5] dark:border-[#1B3E62]">
              <span className="text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums">
                {formatPrice(displayPrice, isEn)}
              </span>
              {displayOldPrice > displayPrice && (
                <span className="text-lg text-[#6B86A3] dark:text-[#84A7C4] line-through tabular-nums">
                  {formatPrice(displayOldPrice, isEn)}
                </span>
              )}
              {savings > 0 && (
                <span className="px-3 py-1 rounded-full bg-[#075A8D] dark:bg-[#1D74AB] text-white text-xs font-bold tabular-nums">
                  {isEn ? `Save ${formatPrice(savings, true)}` : `وفر ${formatPrice(savings, false)}`}
                </span>
              )}
            </div>

            {/* Size Selector */}
            {prod.isMattress && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC]">
                    {isEn ? 'Select Size (cm)' : 'المقاس (سم)'}
                  </span>
                  <span className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                    {isEn ? `Height: ${prod.height}` : `الارتفاع: ${prod.height}`}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {SIZE_OPTIONS.map((sz) => {
                    const active = pdpSize === sz.id;
                    return (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => setPdpSize(sz.id)}
                        className={`h-11 rounded-xl border-2 text-sm font-bold tabular-nums transition-all cursor-pointer ${
                          active
                            ? 'border-[#075A8D] dark:border-[#65BFC6] bg-[#DCEFFA]/50 dark:bg-[#14395E]/55 text-[#073B65] dark:text-[#F0F7FC] shadow-xs'
                            : 'border-[#DCEFFA] dark:border-[#1E4770] bg-white dark:bg-[#0B233D] text-[#4D6A88] dark:text-[#A4C3DC] hover:border-[#65BFC6]'
                        }`}
                        dir="ltr"
                      >
                        {sz.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Qty + Add to Cart */}
            <div className="flex items-center gap-3 pt-1">
              <div className="flex items-center justify-between bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] rounded-full h-12 px-2 w-28 shrink-0">
                <button
                  type="button"
                  onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-full hover:bg-[#F7FAFD] dark:hover:bg-[#102F50] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-bold text-[#073B65] dark:text-[#F0F7FC] tabular-nums">{pdpQty}</span>
                <button
                  type="button"
                  onClick={() => setPdpQty((q) => q + 1)}
                  className="w-8 h-8 rounded-full hover:bg-[#F7FAFD] dark:hover:bg-[#102F50] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => addToCart(prod, pdpSize, pdpQty)}
                className="flex-1 h-12 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-[0_8px_22px_rgba(7,59,101,0.22)] transition-all cursor-pointer whitespace-nowrap px-4"
              >
                <ShoppingCart className="w-5 h-5" />
                <span>{isEn ? 'Add to Cart' : 'أضف إلى السلة'}</span>
              </button>
            </div>

            {/* 3 Purchase Benefit Mini-Cards */}
            <div className="grid grid-cols-3 gap-2.5 pt-2">
              {[
                {
                  icon: Headphones,
                  labelAr: 'دعم فني متخصص',
                  labelEn: 'Expert Support',
                },
                {
                  icon: ShieldCheck,
                  labelAr: 'إرجاع واستبدال بسهولة',
                  labelEn: 'Easy Returns',
                },
                {
                  icon: Truck,
                  labelAr: 'شحن آمن وموثوق',
                  labelEn: 'Safe Shipping',
                },
              ].map((b) => (
                <div
                  key={b.labelEn}
                  className="bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62] rounded-2xl p-3 flex flex-col items-center text-center gap-1.5"
                >
                  <b.icon className="w-5 h-5 text-[#075A8D] dark:text-[#65BFC6]" strokeWidth={1.7} />
                  <span className="text-[11px] font-bold text-[#073B65] dark:text-[#F0F7FC] leading-tight">
                    {isEn ? b.labelEn : b.labelAr}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Side Benefits Column (3 cols — matches Reference Image 02) */}
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-gradient-to-b from-[#EFF7FC] dark:from-[#091E35] to-[#FFFFFF] dark:to-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-5 space-y-4">
              {[
                {
                  icon: Activity,
                  titleAr: 'دعم مثالي للعمود الفقري',
                  titleEn: 'Ideal Spinal Support',
                },
                {
                  icon: Wind,
                  titleAr: 'تهوية ممتازة وتنظيم للحرارة',
                  titleEn: 'Superior Cooling Airflow',
                },
                {
                  icon: Layers,
                  titleAr: 'طبقات مريحة بجودة عالية',
                  titleEn: 'Premium Comfort Layers',
                },
                {
                  icon: ShieldCheck,
                  titleAr: 'ضمان 10 سنوات على المرتبة',
                  titleEn: '10-Year Mattress Warranty',
                },
              ].map((feat) => (
                <div
                  key={feat.titleEn}
                  className="flex items-center gap-3.5 pb-3.5 last:pb-0 border-b last:border-b-0 border-[#DCEFFA]/80 dark:border-[#1E4770]/80"
                >
                  <div className="w-11 h-11 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] text-[#075A8D] dark:text-[#65BFC6] flex items-center justify-center shrink-0 shadow-xs">
                    <feat.icon className="w-5 h-5" strokeWidth={1.7} />
                  </div>
                  <span className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC] leading-snug">
                    {isEn ? feat.titleEn : feat.titleAr}
                  </span>
                </div>
              ))}
            </div>

            {/* Compact Sleep Promo Card */}
            <button
              type="button"
              onClick={() => navigate('advisor')}
              className="relative w-full h-36 rounded-3xl overflow-hidden border border-[#DCEFFA] dark:border-[#1E4770] group cursor-pointer text-start shadow-[0_6px_22px_rgba(7,59,101,0.06)]"
            >
              <SmartImage
                src={ASSETS.sleepBanner}
                alt="نوم أفضل لحياة أفضل"
                className="w-full h-full object-cover object-left transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-l from-[#DCEFFA] via-[#EEF7FC]/85 to-transparent dark:from-[#0B233D] dark:via-[#0B233D]/85 dark:to-transparent" />
              <div className="relative z-10 h-full p-5 flex flex-col justify-center items-end text-end">
                <span className="text-base font-extrabold text-[#073B65] dark:text-[#F0F7FC] leading-snug">
                  {isEn ? 'Better Sleep' : 'نوم أفضل ..'}
                </span>
                <span className="text-base font-extrabold text-[#075A8D] dark:text-[#65BFC6] leading-snug">
                  {isEn ? 'Better Life' : 'لحياة أفضل'}
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Tabbed Information Panel + ISO 9001:2015 Section */}
        <section className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-9 bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_8px_28px_rgba(7,59,101,0.04)] overflow-hidden">
            {/* Tab Bar */}
            <div className="flex items-center overflow-x-auto border-b border-[#E2EDF5] dark:border-[#1B3E62] px-4 sm:px-6 gap-2 sm:gap-8">
              {[
                { id: 'details', labelAr: 'تفاصيل المنتج', labelEn: 'Product Details' },
                { id: 'specs', labelAr: 'المواصفات الفنية', labelEn: 'Specifications' },
                { id: 'reviews', labelAr: 'آراء العملاء', labelEn: 'Customer Reviews' },
                { id: 'warranty', labelAr: 'سياسة الضمان', labelEn: 'Warranty Policy' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPdpTab(t.id)}
                  className={`relative py-4 px-2 text-sm sm:text-[15px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    pdpTab === t.id
                      ? 'text-[#073B65] dark:text-[#F0F7FC]'
                      : 'text-[#6B86A3] dark:text-[#84A7C4] hover:text-[#075A8D] dark:hover:text-[#65BFC6]'
                  }`}
                >
                  {isEn ? t.labelEn : t.labelAr}
                  {pdpTab === t.id && (
                    <span className="absolute bottom-0 inset-x-0 h-[3px] rounded-t-full bg-[#075A8D] dark:bg-[#1D74AB]" />
                  )}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="p-6 sm:p-8">
              {pdpTab === 'details' && (
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
                  <div className="space-y-3 flex-1">
                    <p className="text-[#102F50] dark:text-[#DCEFFA] text-[15px] leading-relaxed">
                      {prod.fullDescAr}
                    </p>
                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#4D6A88] dark:text-[#A4C3DC] pt-1">
                      <span>• {isEn ? 'Firmness:' : 'الصلابة:'} <strong className="text-[#073B65] dark:text-[#F0F7FC]">{isEn ? prod.firmnessLabelEn : prod.firmnessLabelAr}</strong></span>
                      <span>• {isEn ? 'SKU:' : 'رمز المنتج:'} <strong className="text-[#073B65] dark:text-[#F0F7FC] tabular-nums">{prod.sku}</strong></span>
                    </div>
                  </div>
                  <div className="bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] rounded-2xl p-5 shrink-0">
                    <IsoEmblem size="lg" />
                  </div>
                </div>
              )}

              {pdpTab === 'specs' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {prod.specs.map((sp) => (
                    <div
                      key={sp.labelEn}
                      className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]"
                    >
                      <span className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] font-medium">
                        {isEn ? sp.labelEn : sp.labelAr}
                      </span>
                      <span className="text-sm text-[#073B65] dark:text-[#F0F7FC] font-bold">
                        {isEn ? sp.valueEn : sp.valueAr}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {pdpTab === 'reviews' && (
                <div className="space-y-4">
                  <p className="text-xs text-[#6B86A3] dark:text-[#84A7C4]">
                    {isEn
                      ? 'Sample UI reviews displayed for prototype illustration only.'
                      : 'آراء عملاء تجريبية لأغراض عرض الواجهة فقط.'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {SAMPLE_REVIEWS.slice(0, 2).map((rev) => (
                      <div key={rev.id} className="p-4 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-bold text-sm text-[#073B65] dark:text-[#F0F7FC]">
                            {isEn ? rev.nameEn : rev.nameAr}
                          </span>
                          <RatingStars rating={rev.rating} />
                        </div>
                        <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] leading-relaxed">
                          "{isEn ? rev.textEn : rev.textAr}"
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pdpTab === 'warranty' && (
                <div className="flex flex-col sm:flex-row items-start gap-6">
                  <div className="w-16 h-16 rounded-2xl bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-9 h-9" />
                  </div>
                  <div className="space-y-2 text-sm text-[#4D6A88] dark:text-[#A4C3DC] leading-relaxed">
                    <h4 className="text-base font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                      {isEn
                        ? '10-Year Structural Warranty (Demo Policy)'
                        : 'ضمان لمدة 10 سنوات ضد عيوب الصناعة (سياسة تجريبية)'}
                    </h4>
                    <p>
                      يشمل الضمان أي هبوط غير طبيعي في سطح المرتبة أو تلف في نظام النوابض أو الطبقات الداخلية وفق شروط الاستخدام السليم. كما نوفر خدمة الإرجاع أو الاستبدال خلال 14 يوماً من تاريخ الاستلام.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Dedicated ISO Visual Wave Card */}
          <div className="lg:col-span-3 relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#DCEFFA] dark:from-[#0D2C4D] via-[#EFF7FC] dark:via-[#091E35] to-[#FFFFFF] dark:to-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] p-6 flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-[#075A8D] dark:text-[#65BFC6] tracking-wide">
                {isEn ? 'QUALITY STANDARD' : 'معيار الجودة'}
              </span>
              <h3 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC] mt-1">
                {isEn ? 'Certified Production' : 'تصنيع بمعايير عالمية'}
              </h3>
              <p className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] leading-relaxed mt-2">
                {isEn
                  ? 'Every layer undergoes multi-stage comfort and durability checks (sample showcase).'
                  : 'تخضع كل طبقة لاختبارات دقيقة للتحمل والتهوية والراحة (بيان توضيحي تجريبي).'}
              </p>
            </div>
            <div className="pt-5">
              <IsoEmblem />
            </div>
          </div>
        </section>

        {/* Related Products Horizontal Carousel */}
        <section className="mt-14">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
              {isEn ? 'You May Also Like' : 'منتجات قد تعجبك'}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollRelated(isEn ? -1 : 1)}
                className="w-10 h-10 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#075A8D] dark:hover:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center cursor-pointer shadow-xs"
                aria-label="Scroll previous"
              >
                {isEn ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => scrollRelated(isEn ? 1 : -1)}
                className="w-10 h-10 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#075A8D] dark:hover:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center cursor-pointer shadow-xs"
                aria-label="Scroll next"
              >
                {isEn ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div
            ref={relatedScrollRef}
            className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth"
          >
            {related.map((p) => (
              <div key={p.id} className="w-[270px] sm:w-[295px] shrink-0 snap-start">
                <ProductCard
                  product={p}
                  isWishlisted={wishlist.includes(p.id)}
                  onToggleWishlist={toggleWishlist}
                  onOpenProduct={(id) => navigate('product', { productId: id })}
                  onQuickAdd={(item) => addToCart(item, '160x200', 1)}
                  isEn={isEn}
                />
              </div>
            ))}
          </div>
        </section>
      </main>
    );
  };

  // ============================================================================
  // C. ALL PRODUCTS CATALOG PAGE
  // ============================================================================
  const renderProductsPage = () => {
    const shown = filteredProducts.slice(0, visibleCount);
    const hasMore = visibleCount < filteredProducts.length;

    return (
      <main className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header & Breadcrumbs */}
        <div className="mb-8">
          <nav className="flex items-center gap-2 text-xs sm:text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-3">
            <button type="button" onClick={() => navigate('home')} className="hover:text-[#075A8D] dark:hover:text-[#65BFC6] cursor-pointer">
              {isEn ? 'Home' : 'الرئيسية'}
            </button>
            {isEn ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            <span className="font-bold text-[#073B65] dark:text-[#F0F7FC]">{isEn ? 'All Products' : 'جميع المنتجات'}</span>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                {isEn ? 'Morbido Collection' : 'مجموعة منتجات موربيدو'}
              </h1>
              <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mt-1">
                {isEn
                  ? `${filteredProducts.length} products available`
                  : `عرض ${filteredProducts.length} منتج من أصل ${PRODUCTS.length}`}
              </p>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder={isEn ? 'Search catalog...' : 'ابحث في المنتجات...'}
                  className="h-11 w-56 sm:w-64 rounded-xl bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] px-4 pe-10 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                />
                <Search className="w-4 h-4 text-[#075A8D] dark:text-[#65BFC6] absolute end-3 top-3.5" />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-11 rounded-xl bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm font-semibold text-[#073B65] dark:text-[#F0F7FC] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6] cursor-pointer"
                aria-label="Sort products"
              >
                <option value="featured">{isEn ? 'Featured' : 'الأكثر تميزاً'}</option>
                <option value="price-asc">{isEn ? 'Price: Low to High' : 'السعر: من الأقل للأعلى'}</option>
                <option value="price-desc">{isEn ? 'Price: High to Low' : 'السعر: من الأعلى للأقل'}</option>
                <option value="rating">{isEn ? 'Highest Rated' : 'الأعلى تقييماً'}</option>
                <option value="discount">{isEn ? 'Biggest Discount' : 'الأكبر خصماً'}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white dark:bg-[#0B233D] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] p-4 sm:p-5 mb-7 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#075A8D] dark:text-[#65BFC6] me-1" />
            {[
              { id: 'all', labelAr: 'الكل', labelEn: 'All' },
              ...CATEGORIES.map((c) => ({ id: c.id, labelAr: c.titleAr, labelEn: c.titleEn })),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCatalogCategory(tab.id);
                  setVisibleCount(6);
                }}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  catalogCategory === tab.id
                    ? 'bg-[#073B65] dark:bg-[#146091] text-white'
                    : 'bg-[#F7FAFD] dark:bg-[#06182A] text-[#073B65] dark:text-[#F0F7FC] hover:bg-[#DCEFFA] dark:hover:bg-[#163F68]'
                }`}
              >
                {isEn ? tab.labelEn : tab.labelAr}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto">
            <span className="text-xs font-bold text-[#4D6A88] dark:text-[#A4C3DC] whitespace-nowrap">
              {isEn ? 'Max Price:' : 'أقصى سعر:'}
            </span>
            <input
              type="range"
              min="1500"
              max="35000"
              step="500"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="flex-1 lg:w-44 accent-[#075A8D]"
            />
            <span className="text-sm font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums whitespace-nowrap">
              {formatPrice(maxPrice, isEn)}
            </span>
          </div>
        </div>

        {/* Product Grid or Empty State */}
        {shown.length === 0 ? (
          <div className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-12 text-center">
            <Layers className="w-12 h-12 text-[#65BFC6] mx-auto mb-3" />
            <h3 className="text-xl font-bold text-[#073B65] dark:text-[#F0F7FC] mb-2">
              {isEn ? 'No matching products' : 'لا توجد منتجات مطابقة لبحثك'}
            </h3>
            <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-6">
              {isEn ? 'Try adjusting the category or price range.' : 'جرّب تغيير الفئة أو رفع الحد الأقصى للسعر.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setCatalogCategory('all');
                setCatalogSearch('');
                setMaxPrice(35000);
              }}
              className="px-6 py-3 rounded-full bg-[#073B65] dark:bg-[#146091] text-white font-bold text-sm cursor-pointer"
            >
              {isEn ? 'Reset Filters' : 'إعادة ضبط الفلاتر'}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {shown.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={wishlist.includes(product.id)}
                  onToggleWishlist={toggleWishlist}
                  onOpenProduct={(id) => navigate('product', { productId: id })}
                  onQuickAdd={(p) => addToCart(p, '160x200', 1)}
                  isEn={isEn}
                />
              ))}
            </div>

            {hasMore && (
              <div className="text-center mt-10">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 6)}
                  className="px-8 py-3.5 rounded-full bg-white dark:bg-[#0B233D] border-2 border-[#073B65] dark:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] hover:bg-[#073B65] dark:hover:bg-[#146091] hover:text-white font-bold text-sm transition-colors cursor-pointer"
                >
                  {isEn ? 'Load More Products' : 'عرض المزيد من المنتجات'}
                </button>
              </div>
            )}
          </>
        )}
      </main>
    );
  };

  // ============================================================================
  // D. LOGIN PAGE
  // ============================================================================
  const renderLoginView = () => {
    const identifier = loginId;
    const setIdentifier = setLoginId;
    const password = loginPassword;
    const setPassword = setLoginPassword;
    const showPass = loginShowPass;
    const setShowPass = setLoginShowPass;
    const remember = loginRemember;
    const setRemember = setLoginRemember;
    const error = loginError;
    const setError = setLoginError;
    const forgotNotice = loginForgotNotice;
    const setForgotNotice = setLoginForgotNotice;

    const handleSubmit = async (e) => {
      e.preventDefault();
      if (!identifier.trim() || password.length < 4) {
        setError(
          isEn
            ? 'Please enter a valid email/phone and password (min 4 chars).'
            : 'يرجى إدخال البريد أو رقم الهاتف وكلمة مرور صالحة (4 أحرف على الأقل).'
        );
        return;
      }
      setError('');
      const { user: loggedUser, error: authErr } = await signInUser(identifier.trim(), password);
      if (authErr || !loggedUser) {
        setError(authErr || (isEn ? 'Invalid credentials' : 'بيانات الدخول غير صحيحة'));
        return;
      }
      setUser(loggedUser);
      onAuthSuccess(loggedUser);
      showToast(isEn ? `Welcome, ${loggedUser.name}!` : `مرحباً بك، ${loggedUser.name}! تم تسجيل الدخول بنجاح.`);
      if (loggedUser.isAdmin || loggedUser.isDesigner || loggedUser.role === 'admin' || loggedUser.role === 'designer') {
        onOpenAdmin();
      } else {
        navigate('account');
      }
    };

    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_14px_40px_rgba(7,59,101,0.08)] overflow-hidden grid grid-cols-1 md:grid-cols-2">
          <div className="p-8 sm:p-10 flex flex-col justify-center">
            <div className="mb-6">
              <MorbidoLogo compact onClick={() => navigate('home')} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
              {isEn ? 'Welcome Back' : 'تسجيل الدخول'}
            </h1>
            <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-6">
              {isEn
                ? 'Demo sign-in prototype — no real account required.'
                : 'واجهة تسجيل دخول تجريبية — يمكنك إدخال أي بيانات للتجربة.'}
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-[#DCEFFA]/70 dark:bg-[#14395E]/80 border border-[#075A8D]/30 dark:border-[#65BFC6]/40 text-sm text-[#073B65] dark:text-[#F0F7FC] font-semibold">
                {error}
              </div>
            )}

            {forgotNotice && (
              <div className="mb-4 p-3 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#65BFC6] text-xs text-[#073B65] dark:text-[#F0F7FC]">
                تم محاكاة إرسال رابط استعادة كلمة المرور (نموذج تجريبي للعرض فقط).
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
                  {isEn ? 'Email or Phone' : 'البريد الإلكتروني أو رقم الهاتف'}
                </label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@example.com / 010xxxxxxxx"
                  className="w-full h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
                  {isEn ? 'Password' : 'كلمة المرور'}
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 pe-11 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute end-3 top-3.5 text-[#4D6A88] dark:text-[#A4C3DC] hover:text-[#073B65] dark:hover:text-[#F0F7FC] cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-sm">
                <label className="flex items-center gap-2 text-[#4D6A88] dark:text-[#A4C3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="accent-[#075A8D] w-4 h-4 rounded"
                  />
                  <span>{isEn ? 'Remember me' : 'تذكرني'}</span>
                </label>
                <button
                  type="button"
                  onClick={() => setForgotNotice(true)}
                  className="font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
                >
                  {isEn ? 'Forgot password?' : 'نسيت كلمة المرور؟'}
                </button>
              </div>

              <button
                type="submit"
                className="w-full h-12 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-base shadow-md transition-colors cursor-pointer"
              >
                {isEn ? 'Sign In' : 'دخول'}
              </button>
            </form>

            <p className="text-center text-sm text-[#4D6A88] dark:text-[#A4C3DC] mt-6">
              {isEn ? "Don't have an account?" : 'ليس لديك حساب؟'}{' '}
              <button
                type="button"
                onClick={() => navigate('register')}
                className="font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
              >
                {isEn ? 'Create Account' : 'إنشاء حساب جديد'}
              </button>
            </p>
          </div>

          <div className="relative hidden md:block bg-[#EFF7FC] dark:bg-[#091E35]">
            <SmartImage
              src={ASSETS.heroBedroom}
              alt="MORBIDO Bedroom"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#073B65]/80 via-[#073B65]/25 to-transparent flex flex-col justify-end p-9 text-white">
              <h2 className="text-2xl font-extrabold mb-2">
                {isEn ? 'Rest Deeper Every Night' : 'راحة استثنائية تنتظرك كل ليلة'}
              </h2>
              <p className="text-sm text-[#DCEFFA]">
                {isEn
                  ? 'Manage saved addresses, wishlist items, and demo orders effortlessly.'
                  : 'تابع طلباتك وعناوينك المحفوظة وقائمة المفضلة في مكان واحد.'}
              </p>
            </div>
          </div>
        </div>
      </main>
    );
  };

  // ============================================================================
  // E. REGISTRATION PAGE
  // ============================================================================
  const renderRegisterView = () => {
    const form = registerForm;
    const setForm = setRegisterForm;
    const error = registerError;
    const setError = setRegisterError;

    const handleSubmit = async (e) => {
      e.preventDefault();
      if (!form.name.trim() || !form.phone.trim() || !form.email.includes('@')) {
        setError(
          isEn
            ? 'Please complete your name, phone, and a valid email.'
            : 'يرجى إدخال الاسم الكامل ورقم الهاتف وبريد إلكتروني صحيح.'
        );
        return;
      }
      if (form.password.length < 6 || form.password !== form.confirm) {
        setError(
          isEn
            ? 'Passwords must match and be at least 6 characters.'
            : 'يجب أن تتطابق كلمتا المرور وألا تقل عن 6 أحرف.'
        );
        return;
      }
      setError('');
      const { user: createdUser, error: regErr } = await signUpUser(
        form.email.trim(),
        form.password,
        form.name.trim(),
        form.phone.trim()
      );
      if (regErr || !createdUser) {
        setError(regErr || (isEn ? 'Could not create account' : 'تعذر إنشاء الحساب'));
        return;
      }
      setUser(createdUser);
      onAuthSuccess(createdUser);
      showToast(isEn ? 'Account created successfully!' : 'تم إنشاء حسابك وحفظه بنجاح!');
      navigate('account');
    };

    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] shadow-[0_14px_40px_rgba(7,59,101,0.08)] overflow-hidden grid grid-cols-1 md:grid-cols-2">
          <div className="p-8 sm:p-10">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
              {isEn ? 'Create Account' : 'إنشاء حساب جديد'}
            </h1>
            <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-6">
              {isEn ? 'Join Morbido (Prototype UI).' : 'انضم إلى عائلة موربيدو (نموذج تجريبي).'}
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-[#DCEFFA]/70 dark:bg-[#14395E]/80 border border-[#075A8D]/30 dark:border-[#65BFC6]/40 text-sm text-[#073B65] dark:text-[#F0F7FC] font-semibold">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <input
                type="text"
                placeholder={isEn ? 'Full Name' : 'الاسم الكامل'}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
              />
              <input
                type="tel"
                placeholder={isEn ? 'Phone Number' : 'رقم الهاتف'}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
              />
              <input
                type="email"
                placeholder={isEn ? 'Email Address' : 'البريد الإلكتروني'}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
              />
              <input
                type="password"
                placeholder={isEn ? 'Password (min 6 chars)' : 'كلمة المرور (6 أحرف على الأقل)'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
              />
              <input
                type="password"
                placeholder={isEn ? 'Confirm Password' : 'تأكيد كلمة المرور'}
                value={form.confirm}
                onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
              />

              <button
                type="submit"
                className="w-full h-12 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-base shadow-md transition-colors cursor-pointer mt-2"
              >
                {isEn ? 'Create Account' : 'إنشاء الحساب'}
              </button>
            </form>

            <p className="text-center text-sm text-[#4D6A88] dark:text-[#A4C3DC] mt-5">
              {isEn ? 'Already have an account?' : 'لديك حساب بالفعل؟'}{' '}
              <button
                type="button"
                onClick={() => navigate('login')}
                className="font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
              >
                {isEn ? 'Sign In' : 'تسجيل الدخول'}
              </button>
            </p>
          </div>

          <div className="relative hidden md:block bg-[#EFF7FC] dark:bg-[#091E35]">
            <SmartImage
              src={ASSETS.sleepBanner}
              alt="Morbido Comfort"
              className="w-full h-full object-cover object-left"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#073B65]/80 via-[#073B65]/25 to-transparent flex flex-col justify-end p-9 text-white">
              <h2 className="text-2xl font-extrabold mb-2">
                {isEn ? 'Personalized Sleep Experience' : 'تجربة نوم مصممة لك'}
              </h2>
              <p className="text-sm text-[#DCEFFA]">
                {isEn
                  ? 'Receive tailored comfort recommendations and fast demo checkout.'
                  : 'استفد من توصيات مستشار النوم وحفظ مقاساتك المفضلة.'}
              </p>
            </div>
          </div>
        </div>
      </main>
    );
  };

  // ============================================================================
  // F. SHOPPING CART PAGE
  // ============================================================================
  const renderCartPage = () => (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex items-center justify-between gap-4 mb-7">
        <div>
          <h1 className="text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
            {isEn ? 'Shopping Cart' : 'سلة التسوق'}
          </h1>
          <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mt-1 tabular-nums">
            {isEn ? `${cartCount} items` : `عدد المنتجات: ${cartCount}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('products')}
          className="text-sm font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
        >
          {isEn ? 'Continue Shopping' : 'مواصلة التسوق'}
        </button>
      </div>

      {cartItems.length === 0 ? (
        <div className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-12 text-center">
          <ShoppingCart className="w-14 h-14 text-[#65BFC6] mx-auto mb-4" strokeWidth={1.5} />
          <h2 className="text-xl font-bold text-[#073B65] dark:text-[#F0F7FC] mb-2">
            {isEn ? 'Your cart is empty' : 'سلة التسوق فارغة حالياً'}
          </h2>
          <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-6">
            {isEn
              ? 'Discover our orthopedic, hotel, and natural latex mattresses.'
              : 'اكتشف تشكيلتنا الفاخرة من المراتب الطبية والفندقية ومراتب اللاتكس.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('products')}
            className="px-8 py-3.5 rounded-full bg-[#073B65] dark:bg-[#146091] text-white font-bold text-sm cursor-pointer"
          >
            {isEn ? 'Browse Mattresses' : 'تصفح المراتب'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Items List */}
          <div className="lg:col-span-8 space-y-4">
            {cartItems.map((item) => (
              <div
                key={item.key}
                className="bg-white dark:bg-[#0B233D] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5 shadow-[0_6px_22px_rgba(7,59,101,0.04)]"
              >
                <div
                  onClick={() => navigate('product', { productId: item.product.id })}
                  className="w-full sm:w-32 h-24 rounded-xl bg-[#F7FAFD] dark:bg-[#EAF2F8] overflow-hidden shrink-0 cursor-pointer"
                >
                  <SmartImage
                    src={item.product.images[0]}
                    alt={item.product.nameAr}
                    className={`w-full h-full ${
                      item.product.images[0] === ASSETS.heroBedroom
                        ? 'object-cover'
                        : 'object-contain p-2'
                    }`}
                  />
                </div>

                <div className="flex-1 text-center sm:text-start min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate('product', { productId: item.product.id })}
                    className="font-bold text-base text-[#073B65] dark:text-[#F0F7FC] hover:text-[#075A8D] dark:hover:text-[#65BFC6] cursor-pointer"
                  >
                    {isEn ? item.product.nameEn : item.product.nameAr}
                  </button>
                  <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] mt-1">
                    {isEn ? 'Size:' : 'المقاس:'}{' '}
                    <span className="font-bold text-[#102F50] dark:text-[#DCEFFA] tabular-nums" dir="ltr">
                      {item.sizeLabel}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-[#075A8D] dark:text-[#65BFC6] mt-1.5 tabular-nums">
                    {formatPrice(item.unitPrice, isEn)}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="flex items-center bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] rounded-full h-10 px-1.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, -1)}
                      className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-[#102F50] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-bold text-[#073B65] dark:text-[#F0F7FC] tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, 1)}
                      className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-[#102F50] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-24 text-end font-extrabold text-[#073B65] dark:text-[#F0F7FC] text-sm tabular-nums hidden sm:block">
                    {formatPrice(item.unitPrice * item.qty, isEn)}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.key)}
                    className="w-9 h-9 rounded-full hover:bg-[#DCEFFA]/70 dark:hover:bg-[#163F68]/80 text-[#4D6A88] dark:text-[#A4C3DC] hover:text-[#073B65] dark:hover:text-[#F0F7FC] flex items-center justify-center cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Summary Card */}
          <aside className="lg:col-span-4 bg-white dark:bg-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-6 shadow-[0_8px_28px_rgba(7,59,101,0.06)] space-y-5 sticky top-24">
            <h2 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC] border-b border-[#E2EDF5] dark:border-[#1B3E62] pb-3">
              {isEn ? 'Order Summary' : 'ملخص الطلب'}
            </h2>

            {/* Free shipping indicator */}
            <div className="p-3 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] text-xs text-[#073B65] dark:text-[#F0F7FC] font-medium">
              {subtotal >= 20000
                ? isEn
                  ? 'You qualify for free sample shipping!'
                  : 'تهانينا! مؤهل للشحن المجاني (تجريبي).'
                : isEn
                ? `Add ${formatPrice(20000 - subtotal, true)} more for free shipping.`
                : `أضف ${formatPrice(20000 - subtotal, false)} للحصول على شحن مجاني.`}
            </div>

            {/* Demo Promo Code */}
            <div className="flex gap-2">
              <input
                type="text"
                value={promoCodeInput}
                onChange={(e) => setPromoCodeInput(e.target.value)}
                placeholder={isEn ? 'Promo: MORBIDO10' : 'كود الخصم: MORBIDO10'}
                className="flex-1 h-10 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-3 text-xs text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
              />
              <button
                type="button"
                onClick={() => {
                  const entered = promoCodeInput.trim().toUpperCase();
                  if (!entered) {
                    showToast(isEn ? 'Enter a promo code' : 'أدخل كود الخصم أولاً');
                    return;
                  }
                  const liveMatch = Array.isArray(storeCoupons)
                    ? storeCoupons.find((c) => c.isActive && String(c.code || '').trim().toUpperCase() === entered)
                    : null;
                  if (liveMatch) {
                    if (liveMatch.minOrderValue && subtotal < liveMatch.minOrderValue) {
                      showToast(
                        isEn
                          ? `Minimum order ${liveMatch.minOrderValue} EGP`
                          : `الحد الأدنى لتفعيل الكوبون ${liveMatch.minOrderValue} ج.م`
                      );
                      return;
                    }
                    setAppliedCoupon(liveMatch);
                    setPromoApplied(true);
                    showToast(
                      isEn
                        ? `Coupon ${liveMatch.code} applied!`
                        : `تم تطبيق كوبون الخصم ${liveMatch.code} بنجاح!`
                    );
                  } else {
                    setAppliedCoupon(null);
                    setPromoApplied(false);
                    showToast(isEn ? 'Invalid or expired coupon code' : 'كود الخصم غير صحيح أو منتهي الصلاحية');
                  }
                }}
                className="px-4 h-10 rounded-xl bg-[#DCEFFA] dark:bg-[#14395E] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] hover:text-white dark:hover:text-white text-[#073B65] dark:text-[#F0F7FC] text-xs font-bold transition-colors cursor-pointer"
              >
                {isEn ? 'Apply' : 'تطبيق'}
              </button>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-[#4D6A88] dark:text-[#A4C3DC]">
                <span>{isEn ? 'Subtotal' : 'المجموع الفرعي'}</span>
                <span className="font-bold text-[#102F50] dark:text-[#DCEFFA] tabular-nums">
                  {formatPrice(subtotal, isEn)}
                </span>
              </div>
              {promoApplied && (
                <div className="flex justify-between text-[#075A8D] dark:text-[#65BFC6]">
                  <span>{isEn ? 'Discount (10%)' : 'خصم الكود (10%)'}</span>
                  <span className="font-bold tabular-nums">
                    -{formatPrice(discountAmount, isEn)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#4D6A88] dark:text-[#A4C3DC]">
                <span>{isEn ? 'Shipping (Demo)' : 'تكلفة الشحن (تقديرية)'}</span>
                <span className="font-bold text-[#102F50] dark:text-[#DCEFFA] tabular-nums">
                  {shippingCost === 0 ? (isEn ? 'Free' : 'مجاني') : formatPrice(shippingCost, isEn)}
                </span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-[#073B65] dark:text-[#F0F7FC] pt-3 border-t border-[#E2EDF5] dark:border-[#1B3E62]">
                <span>{isEn ? 'Total' : 'الإجمالي'}</span>
                <span className="tabular-nums">{formatPrice(totalAmount, isEn)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('checkout')}
              className="w-full h-12 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-sm sm:text-base shadow-md transition-colors cursor-pointer"
            >
              {isEn ? 'Proceed to Checkout' : 'إتمام الطلب'}
            </button>

            <p className="text-[11px] text-center text-[#6B86A3] dark:text-[#84A7C4]">
              {isEn
                ? 'Visual prototype only — no actual charges are processed.'
                : 'نموذج واجهة فقط — لا تتم أي عمليات دفع حقيقية.'}
            </p>
          </aside>
        </div>
      )}
    </main>
  );

  // ============================================================================
  // G. CHECKOUT PAGE (Visual Prototype Only)
  // ============================================================================
  const renderCheckoutView = () => {
    const form = checkoutForm;
    const setForm = setCheckoutForm;
    const error = checkoutError;
    const setError = setCheckoutError;

    const handleConfirm = async (e) => {
      e.preventDefault();
      if (!form.name.trim() || !form.phone.trim() || !form.address.trim()) {
        setError(
          isEn
            ? 'Please enter name, phone, and shipping address.'
            : 'يرجى استكمال الاسم الكامل ورقم الهاتف والعنوان التفصيلي.'
        );
        return;
      }
      const orderId = `MRB-${Math.floor(100000 + Math.random() * 899999)}`;
      const dbItems = cartItems.map((item) => ({
        product: item.product.rawProduct || {
          id: item.product.id,
          name: item.product.nameAr,
          price: item.unitPrice,
          imageUrl: item.product.images?.[0] || '',
          category: item.product.isMattress ? 'mattresses' : 'bedding',
          description: item.product.shortDescAr || '',
        },
        quantity: item.qty,
        selectedSize: item.sizeLabel,
      }));
      const dbOrder = {
        id: orderId,
        customerName: form.name.trim(),
        phone: form.phone.trim(),
        city: form.gov,
        address: form.address.trim(),
        items: dbItems,
        total: totalAmount,
        status: 'pending',
        createdAt: new Date().toLocaleDateString('ar-EG'),
        paymentMethod: form.payment === 'cod' ? 'cod' : 'fawaterk',
        paymentStatus: 'pending',
      };
      setIsSubmittingOrder(true);
      try {
        const paymentMethod = form.payment === 'cod' ? 'cod' : 'fawaterk';
        await saveOrderToDatabase(dbOrder, form.payment === 'cod' ? 'cod' : 'fawaiterk', 'pending');

        if (paymentMethod === 'fawaterk') {
          showToast(isEn ? 'Redirecting to Fawaterk payment gateway...' : 'جاري تحويلك لبوابة الدفع الإلكتروني (فواتيرك)...');
          const paymentUrl = await generateFawaterkInvoice(dbOrder, totalAmount);
          if (paymentUrl) {
            onOrderCreated(dbOrder);
            setCart([]);
            setPromoApplied(false);
            setAppliedCoupon(null);
            window.location.href = paymentUrl;
            return;
          } else {
            setError(
              isEn
                ? 'Online payment link could not be generated right now. Your order is saved — please retry or choose Cash on Delivery.'
                : 'تعذّر إنشاء رابط الدفع الإلكتروني حالياً. تم حفظ طلبك — يمكنك المحاولة مرة أخرى أو اختيار الدفع عند الاستلام.'
            );
            setIsSubmittingOrder(false);
            return;
          }
        }

        onOrderCreated(dbOrder);
        const uiOrder = mapStoreOrderToGfcgh(dbOrder);
        setOrders((prev) => [uiOrder, ...prev]);
        setLastPlacedOrder(uiOrder);
        setCart([]);
        setPromoApplied(false);
        setAppliedCoupon(null);
        showToast(isEn ? 'Order placed successfully!' : 'تم تسجيل طلبك بنجاح وإرساله لإدارة المتجر!');
      } finally {
        setIsSubmittingOrder(false);
      }
    };

    if (lastPlacedOrder) {
      return (
        <main className="max-w-2xl mx-auto px-4 py-14">
          <div className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-8 sm:p-10 text-center shadow-[0_12px_36px_rgba(7,59,101,0.08)]">
            <div className="w-16 h-16 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#075A8D] dark:text-[#65BFC6] flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-2">
              {isEn ? 'Demo Order Confirmed!' : 'تم تسجيل طلبك التجريبي بنجاح'}
            </h1>
            <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-6">
              {isEn
                ? 'This is a visual prototype confirmation. No payment or shipment was created.'
                : 'هذه شاشة تأكيد تجريبية للعرض فقط ولا يتم خصم أي مبالغ حقيقية.'}
            </p>
            <div className="bg-[#F7FAFD] dark:bg-[#06182A] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] p-5 text-sm space-y-2 text-start mb-7">
              <div className="flex justify-between">
                <span className="text-[#4D6A88] dark:text-[#A4C3DC]">{isEn ? 'Order ID' : 'رقم الطلب'}</span>
                <span className="font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums">{lastPlacedOrder.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4D6A88] dark:text-[#A4C3DC]">{isEn ? 'Governorate' : 'المحافظة'}</span>
                <span className="font-bold text-[#102F50] dark:text-[#DCEFFA]">{lastPlacedOrder.gov}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4D6A88] dark:text-[#A4C3DC]">{isEn ? 'Payment' : 'طريقة الدفع'}</span>
                <span className="font-bold text-[#102F50] dark:text-[#DCEFFA]">{lastPlacedOrder.paymentMethod}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E2EDF5] dark:border-[#1B3E62]">
                <span className="font-bold text-[#073B65] dark:text-[#F0F7FC]">{isEn ? 'Total' : 'الإجمالي'}</span>
                <span className="font-extrabold text-[#075A8D] dark:text-[#65BFC6] tabular-nums">
                  {formatPrice(lastPlacedOrder.total, isEn)}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setLastPlacedOrder(null);
                  navigate('home');
                }}
                className="px-7 py-3 rounded-full bg-[#073B65] dark:bg-[#146091] text-white font-bold text-sm cursor-pointer"
              >
                {isEn ? 'Back to Home' : 'العودة للرئيسية'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLastPlacedOrder(null);
                  setAccountTab('orders');
                  navigate('account');
                }}
                className="px-7 py-3 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] font-bold text-sm cursor-pointer"
              >
                {isEn ? 'View My Orders' : 'عرض طلباتي'}
              </button>
            </div>
          </div>
        </main>
      );
    }

    return (
      <main className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-7">
          <h1 className="text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
            {isEn ? 'Checkout (Prototype)' : 'إتمام الطلب'}
          </h1>
          <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mt-1">
            {isEn
              ? 'Demo UI checkout — no real payment processing.'
              : 'نموذج واجهة تجريبي لإتمام الطلب دون أي مدفوعات فعلية.'}
          </p>
        </div>

        <form onSubmit={handleConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-8 space-y-6">
            {error && (
              <div className="p-4 rounded-2xl bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] text-sm font-bold">
                {error}
              </div>
            )}

            {/* Customer Info */}
            <section className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-6 space-y-4">
              <h2 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                {isEn ? '1. Customer Information' : '1. بيانات العميل'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder={isEn ? 'Full Name *' : 'الاسم الكامل *'}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                />
                <input
                  type="tel"
                  placeholder={isEn ? 'Mobile Number *' : 'رقم الموبايل *'}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                />
                <input
                  type="email"
                  placeholder={isEn ? 'Email (Optional)' : 'البريد الإلكتروني (اختياري)'}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm sm:col-span-2 focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                />
              </div>
            </section>

            {/* Shipping */}
            <section className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-6 space-y-4">
              <h2 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                {isEn ? '2. Shipping Address' : '2. عنوان التوصيل'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <select
                  value={form.gov}
                  onChange={(e) => setForm({ ...form, gov: e.target.value })}
                  className="h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm font-semibold text-[#073B65] dark:text-[#F0F7FC] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                >
                  {GOVERNORATES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder={isEn ? 'Street, Building, Apartment *' : 'الشارع، رقم العمارة، الشقة *'}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm sm:col-span-2 focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                />
              </div>
            </section>

            {/* Payment Method */}
            <section className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-6 space-y-4">
              <h2 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                {isEn ? '3. Payment Method (Visual Demo)' : '3. طريقة الدفع (عرض تجريبي)'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'cod', titleAr: 'الدفع عند الاستلام', titleEn: 'Cash on Delivery', descAr: 'نقداً عند باب المنزل' },
                  { id: 'card', titleAr: 'بطاقة ائتمانية', titleEn: 'Credit / Debit Card', descAr: 'فيزا / ماستركارد (تجريبي)' },
                  { id: 'installment', titleAr: 'تقسيط مرن', titleEn: 'Installments', descAr: 'حتى 12 شهراً (تجريبي)' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setForm({ ...form, payment: m.id })}
                    className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                      form.payment === m.id
                        ? 'border-[#075A8D] dark:border-[#65BFC6] bg-[#DCEFFA]/45 dark:bg-[#14395E]/50'
                        : 'border-[#E2EDF5] dark:border-[#1B3E62] bg-[#F7FAFD] dark:bg-[#06182A] hover:border-[#65BFC6]'
                    }`}
                  >
                    <div className="font-bold text-sm text-[#073B65] dark:text-[#F0F7FC]">
                      {isEn ? m.titleEn : m.titleAr}
                    </div>
                    <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] mt-1">{m.descAr}</div>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Sticky Summary */}
          <aside className="lg:col-span-4 bg-white dark:bg-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-6 space-y-4 sticky top-24">
            <h2 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC] border-b border-[#E2EDF5] dark:border-[#1B3E62] pb-3">
              {isEn ? 'Order Summary' : 'ملخص طلبك'}
            </h2>
            <div className="space-y-3 max-h-60 overflow-y-auto">
              {cartItems.map((item) => (
                <div key={item.key} className="flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-bold text-[#102F50] dark:text-[#DCEFFA] truncate">
                      {isEn ? item.product.nameEn : item.product.nameAr}
                    </div>
                    <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
                      {item.sizeLabel} × {item.qty}
                    </div>
                  </div>
                  <span className="font-bold text-[#073B65] dark:text-[#F0F7FC] tabular-nums shrink-0">
                    {formatPrice(item.unitPrice * item.qty, isEn)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-3 border-t border-[#E2EDF5] dark:border-[#1B3E62] text-sm">
              <div className="flex justify-between text-[#4D6A88] dark:text-[#A4C3DC]">
                <span>{isEn ? 'Subtotal' : 'المجموع'}</span>
                <span className="tabular-nums">{formatPrice(subtotal, isEn)}</span>
              </div>
              <div className="flex justify-between text-[#4D6A88] dark:text-[#A4C3DC]">
                <span>{isEn ? 'Shipping' : 'الشحن'}</span>
                <span className="tabular-nums">
                  {shippingCost === 0 ? (isEn ? 'Free' : 'مجاني') : formatPrice(shippingCost, isEn)}
                </span>
              </div>
              <div className="flex justify-between font-extrabold text-base text-[#073B65] dark:text-[#F0F7FC] pt-2 border-t border-[#E2EDF5] dark:border-[#1B3E62]">
                <span>{isEn ? 'Total' : 'الإجمالي النهائي'}</span>
                <span className="tabular-nums">{formatPrice(totalAmount, isEn)}</span>
              </div>
            </div>
            <button
              type="submit"
              disabled={cartItems.length === 0 || isSubmittingOrder}
              className="w-full h-12 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] disabled:opacity-50 text-white font-bold text-sm sm:text-base transition-colors cursor-pointer"
            >
              {isSubmittingOrder
                ? isEn
                  ? 'Processing order...'
                  : 'جاري تسجيل الطلب...'
                : form.payment === 'cod'
                ? isEn
                  ? 'Confirm Order (Cash on Delivery)'
                  : 'تأكيد وإتمام الطلب (الدفع عند الاستلام)'
                : isEn
                ? 'Proceed to Online Payment (Fawaterk)'
                : 'المتابعة للدفع الإلكتروني (فواتيرك)'}
            </button>
          </aside>
        </form>
      </main>
    );
  };

  // ============================================================================
  // H. CUSTOMER ACCOUNT DASHBOARD
  // ============================================================================
  const renderAccountView = () => {
    const activeUser = user || {
      name: isEn ? 'Morbido Guest' : 'ضيف موربيدو',
      email: '',
      phone: '',
    };
    const isStaffOrAdmin = Boolean(
      activeUser?.isAdmin ||
      activeUser?.isDesigner ||
      activeUser?.role === 'admin' ||
      activeUser?.role === 'designer'
    );
    const cleanPhone = String(activeUser.phone || '').replace(/\D/g, '');
    const customerOrders = isStaffOrAdmin
      ? orders
      : orders.filter((o) => {
          const op = String(o.phone || '').replace(/\D/g, '');
          return cleanPhone && op && (op.endsWith(cleanPhone.slice(-8)) || cleanPhone.endsWith(op.slice(-8)));
        });
    const customerWarranties = isStaffOrAdmin
      ? activatedWarranties
      : activatedWarranties.filter((w) => {
          const wp = String(w.phone || '').replace(/\D/g, '');
          return cleanPhone && wp && (wp.endsWith(cleanPhone.slice(-8)) || cleanPhone.endsWith(wp.slice(-8)));
        });
    const newAddr = accountNewAddr;
    const setNewAddr = setAccountNewAddr;

    return (
      <main className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Sidebar */}
          <aside className="lg:col-span-3 bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-5 space-y-2">
            <div className="flex items-center gap-3 p-3 pb-5 border-b border-[#E2EDF5] dark:border-[#1B3E62] mb-2">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#073B65] to-[#65BFC6] text-white font-bold flex items-center justify-center">
                <User className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm text-[#073B65] dark:text-[#F0F7FC] truncate">{activeUser.name}</div>
                <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4] truncate">{activeUser.email}</div>
              </div>
            </div>

            {[
              { id: 'profile', icon: User, labelAr: 'البيانات الشخصية', labelEn: 'Profile' },
              { id: 'orders', icon: Package, labelAr: `طلباتي (${customerOrders.length})`, labelEn: `My Orders (${customerOrders.length})` },
              { id: 'warranties', icon: ShieldCheck, labelAr: `شهادات الضمان (${customerWarranties.length})`, labelEn: `Warranties (${customerWarranties.length})` },
              { id: 'addresses', icon: MapPin, labelAr: 'العناوين المحفوظة', labelEn: 'Saved Addresses' },
              { id: 'wishlist', icon: Heart, labelAr: `المفضلة (${wishlist.length})`, labelEn: `Wishlist (${wishlist.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAccountTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                  accountTab === item.id
                    ? 'bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC]'
                    : 'text-[#4D6A88] dark:text-[#A4C3DC] hover:bg-[#F7FAFD] dark:hover:bg-[#102F50]'
                }`}
              >
                <item.icon className="w-4 h-4" />
                <span>{isEn ? item.labelEn : item.labelAr}</span>
              </button>
            ))}

            {(user?.isAdmin || user?.isDesigner || user?.role === 'admin' || user?.role === 'designer') && (
              <button
                type="button"
                onClick={() => onOpenAdmin()}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold bg-[#073B65] text-white hover:bg-[#004D95] cursor-pointer mt-2"
              >
                <Activity className="w-4 h-4 text-amber-300" />
                <span>{isEn ? 'Admin Dashboard' : 'لوحة التحكم وإدارة المتجر'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                setUser(null);
                onLogout();
                showToast(isEn ? 'Signed out' : 'تم تسجيل الخروج');
                navigate('home');
              }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-[#4D6A88] dark:text-[#A4C3DC] hover:bg-[#F7FAFD] dark:hover:bg-[#102F50] cursor-pointer mt-2 border-t border-[#E2EDF5] dark:border-[#1B3E62]"
            >
              <LogOut className="w-4 h-4" />
              <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
            </button>
          </aside>

          {/* Content Panel */}
          <section className="lg:col-span-9 bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-6 sm:p-8 min-h-[380px]">
            {accountTab === 'profile' && (
              <div className="space-y-5">
                <h1 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? 'Profile Details' : 'بيانات الحساب'}
                </h1>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                    <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4] mb-1">{isEn ? 'Full Name' : 'الاسم'}</div>
                    <div className="font-bold text-[#073B65] dark:text-[#F0F7FC]">{activeUser.name}</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                    <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4] mb-1">{isEn ? 'Email' : 'البريد الإلكتروني'}</div>
                    <div className="font-bold text-[#073B65] dark:text-[#F0F7FC]">{activeUser.email}</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                    <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4] mb-1">{isEn ? 'Phone' : 'رقم الهاتف'}</div>
                    <div className="font-bold text-[#073B65] dark:text-[#F0F7FC] tabular-nums">{activeUser.phone}</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                    <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4] mb-1">{isEn ? 'Account Type' : 'نوع الحساب'}</div>
                    <div className="font-bold text-[#075A8D] dark:text-[#65BFC6]">
                      {activeUser.isAdmin || activeUser.role === 'admin'
                        ? isEn ? 'System Admin' : 'مسؤول النظام (الأدمن)'
                        : activeUser.isDesigner || activeUser.role === 'designer'
                        ? isEn ? 'Designer' : 'مصمم الموقع'
                        : isEn ? 'Verified Customer' : 'عميل موربيدو'}
                    </div>
                  </div>
                </div>

                {/* Quick Summary KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setAccountTab('orders')}
                    className="p-4 rounded-2xl bg-[#DCEFFA]/45 dark:bg-[#102F50] border border-[#DCEFFA] dark:border-[#1E4770] text-start hover:shadow-sm transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[#4D6A88] dark:text-[#A4C3DC]">{isEn ? 'Total Orders' : 'إجمالي الطلبات'}</div>
                    <div className="text-2xl font-black text-[#073B65] dark:text-[#F0F7FC] tabular-nums mt-1">{customerOrders.length}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountTab('warranties')}
                    className="p-4 rounded-2xl bg-[#DCEFFA]/45 dark:bg-[#102F50] border border-[#DCEFFA] dark:border-[#1E4770] text-start hover:shadow-sm transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[#4D6A88] dark:text-[#A4C3DC]">{isEn ? 'Active Warranties' : 'شهادات الضمان'}</div>
                    <div className="text-2xl font-black text-[#073B65] dark:text-[#F0F7FC] tabular-nums mt-1">{customerWarranties.length}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountTab('wishlist')}
                    className="p-4 rounded-2xl bg-[#DCEFFA]/45 dark:bg-[#102F50] border border-[#DCEFFA] dark:border-[#1E4770] text-start hover:shadow-sm transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[#4D6A88] dark:text-[#A4C3DC]">{isEn ? 'Wishlist Items' : 'المنتجات المفضلة'}</div>
                    <div className="text-2xl font-black text-[#073B65] dark:text-[#F0F7FC] tabular-nums mt-1">{wishlist.length}</div>
                  </button>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('track')}
                    className="px-5 py-2.5 rounded-full bg-[#073B65] hover:bg-[#075A8D] text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {isEn ? 'Track an Order' : 'تتبع حالة طلبك'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('warranty')}
                    className="px-5 py-2.5 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {isEn ? 'Activate New Warranty' : 'تفعيل ضمان جديد'}
                  </button>
                </div>
              </div>
            )}

            {accountTab === 'orders' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                    {isEn ? 'My Orders' : isStaffOrAdmin ? 'جميع طلبات المتجر' : 'طلباتي'}
                  </h1>
                  <button
                    type="button"
                    onClick={() => navigate('track')}
                    className="text-xs font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
                  >
                    {isEn ? 'Track by order ID →' : 'تتبع برقم الطلب ←'}
                  </button>
                </div>
                {customerOrders.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-dashed border-[#DCEFFA] dark:border-[#1E4770] text-center space-y-3">
                    <p className="text-sm font-bold text-[#4D6A88] dark:text-[#A4C3DC]">
                      {isEn ? 'No orders found for this account yet.' : 'لا توجد طلبات مسجلة لهذا الحساب حتى الآن.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('products', { category: 'all' })}
                      className="px-5 py-2.5 rounded-full bg-[#073B65] text-white text-xs font-bold cursor-pointer"
                    >
                      {isEn ? 'Browse Products' : 'تصفح المنتجات الآن'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {customerOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-5 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div>
                          <div className="font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums">
                            #{ord.id}
                          </div>
                          <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] mt-1">
                            {ord.date} · {ord.gov} · {ord.paymentMethod}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="px-3 py-1 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] text-xs font-bold">
                            {isEn ? ord.statusEn : ord.statusAr}
                          </span>
                          <span className="font-extrabold text-[#075A8D] dark:text-[#65BFC6] tabular-nums">
                            {formatPrice(ord.total, isEn)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setTrackQuery(ord.id);
                              setTrackedOrderId(ord.id);
                              navigate('track');
                            }}
                            className="text-xs font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
                          >
                            {isEn ? 'Track' : 'تتبع'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {accountTab === 'warranties' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                    {isEn ? 'My Warranty Certificates' : 'شهادات الضمان المفعّلة'}
                  </h1>
                  <button
                    type="button"
                    onClick={() => navigate('warranty')}
                    className="px-4 py-2 rounded-full bg-[#073B65] text-white text-xs font-bold cursor-pointer"
                  >
                    {isEn ? '+ Activate Warranty' : '+ تفعيل ضمان جديد'}
                  </button>
                </div>
                {customerWarranties.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-dashed border-[#DCEFFA] dark:border-[#1E4770] text-center">
                    <p className="text-sm font-bold text-[#4D6A88] dark:text-[#A4C3DC]">
                      {isEn ? 'No warranty certificates activated yet.' : 'لا توجد شهادات ضمان مفعّلة لهذا الحساب حتى الآن.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {customerWarranties.map((w) => (
                      <div
                        key={w.certId}
                        className="p-5 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-extrabold text-[#073B65] dark:text-[#F0F7FC] flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            <span>{isEn ? w.productNameEn : w.productNameAr}</span>
                          </div>
                          <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] mt-1 font-mono">
                            {w.certId} {w.serial ? `• SN: ${w.serial}` : ''} {w.purchaseDate ? `• ${w.purchaseDate}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCertificate(w);
                            navigate('warranty');
                          }}
                          className="px-4 py-2 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] text-xs font-bold cursor-pointer shrink-0"
                        >
                          {isEn ? 'View Certificate' : 'عرض الشهادة'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {accountTab === 'addresses' && (
              <div className="space-y-5">
                <h1 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? 'Saved Addresses' : 'العناوين المحفوظة'}
                </h1>
                <div className="space-y-3">
                  {savedAddresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="p-4 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62] flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="font-bold text-[#073B65] dark:text-[#F0F7FC]">{addr.label}</div>
                        <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] mt-1">{addr.details}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedAddresses((prev) => prev.filter((a) => a.id !== addr.id))
                        }
                        className="text-[#4D6A88] dark:text-[#A4C3DC] hover:text-[#073B65] dark:hover:text-[#F0F7FC] p-2 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 pt-2">
                  <input
                    type="text"
                    value={newAddr}
                    onChange={(e) => setNewAddr(e.target.value)}
                    placeholder={isEn ? 'Add a new address...' : 'أضف عنواناً جديداً...'}
                    className="flex-1 h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newAddr.trim()) return;
                      setSavedAddresses((prev) => [
                        ...prev,
                        {
                          id: `addr-${Date.now()}`,
                          label: 'عنوان جديد',
                          gov: 'القاهرة',
                          details: newAddr.trim(),
                          phone: activeUser.phone,
                        },
                      ]);
                      setNewAddr('');
                      showToast(isEn ? 'Address added' : 'تم حفظ العنوان');
                    }}
                    className="px-6 h-11 rounded-xl bg-[#073B65] dark:bg-[#146091] text-white text-sm font-bold cursor-pointer"
                  >
                    {isEn ? 'Save' : 'إضافة'}
                  </button>
                </div>
              </div>
            )}

            {accountTab === 'wishlist' && (
              <div className="space-y-5">
                <h1 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? 'Wishlist' : 'قائمة المفضلة'}
                </h1>
                {wishlist.length === 0 ? (
                  <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC]">
                    {isEn ? 'No saved products yet.' : 'لا توجد منتجات في المفضلة حالياً.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {PRODUCTS.filter((p) => wishlist.includes(p.id)).map((p) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        isWishlisted
                        onToggleWishlist={toggleWishlist}
                        onOpenProduct={(id) => navigate('product', { productId: id })}
                        onQuickAdd={(item) => addToCart(item, '160x200', 1)}
                        isEn={isEn}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    );
  };

  // ============================================================================
  // I. INTERACTIVE SMART SLEEP ADVISOR (3 Questions)
  // ============================================================================
  const renderAdvisorPage = () => {
    const questions = [
      {
        key: 'position',
        titleAr: '1. ما وضعية النوم المفضلة لديك؟',
        titleEn: '1. What is your preferred sleeping position?',
        options: [
          { value: 'back', labelAr: 'على الظهر', labelEn: 'Back Sleeper', descAr: 'يحتاج دعم متوازن لأسفل الظهر' },
          { value: 'side', labelAr: 'على الجنب', labelEn: 'Side Sleeper', descAr: 'يحتاج تخفيف الضغط عن الكتفين' },
          { value: 'stomach', labelAr: 'على البطن', labelEn: 'Stomach Sleeper', descAr: 'يحتاج سطح أكثر ثباتاً' },
          { value: 'mixed', labelAr: 'أتقلب أثناء النوم', labelEn: 'Combination', descAr: 'يحتاج مرونة وسرعة استجابة' },
        ],
      },
      {
        key: 'backPain',
        titleAr: '2. هل تعاني من آلام الظهر أو الرقبة؟',
        titleEn: '2. Do you experience back or neck discomfort?',
        options: [
          { value: 'yes', labelAr: 'نعم، أحياناً أو باستمرار', labelEn: 'Yes, regularly', descAr: 'الأولوية للدعم الطبي وتقويم العمود الفقري' },
          { value: 'no', labelAr: 'لا، أنام بشكل مريح', labelEn: 'No discomfort', descAr: 'التركيز على الفخامة والتهوية والنعومة' },
        ],
      },
      {
        key: 'firmness',
        titleAr: '3. ما مستوى صلابة المرتبة الذي تفضله؟',
        titleEn: '3. Which firmness feel do you prefer?',
        options: [
          { value: 'soft', labelAr: 'ناعمة فندقية', labelEn: 'Plush Soft', descAr: 'إحساس غامر يشبه أجنحة الفنادق' },
          { value: 'medium', labelAr: 'متوسطة متوازنة', labelEn: 'Balanced Medium', descAr: 'توازن مثالي بين النعومة والدعم' },
          { value: 'firm', labelAr: 'صلبة طبية', labelEn: 'Firm Orthopedic', descAr: 'ثبات عالٍ لدعم مثالي للفقرات' },
        ],
      },
    ];

    const currentQ = questions[advisorStep];

    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 text-[#075A8D] dark:text-[#65BFC6] font-bold text-sm mb-2">
            <Moon className="w-5 h-5 text-[#65BFC6]" />
            <span>{isEn ? 'Smart Sleep Advisor' : 'مستشار النوم الذكي'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
            {isEn ? 'Find Your Perfect Morbido Mattress' : 'اكتشف المرتبة المثالية لك في دقيقة'}
          </h1>
          <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] mt-2">
            {isEn
              ? 'Simulated interactive recommendation based on your 3 answers.'
              : 'توصية ذكية تجريبية مبنية على إجاباتك الثلاثة.'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] shadow-[0_14px_40px_rgba(7,59,101,0.08)] p-6 sm:p-10">
          {!advisorDone ? (
            <>
              {/* Progress Bar */}
              <div className="flex items-center justify-between text-xs font-bold text-[#075A8D] dark:text-[#65BFC6] mb-2">
                <span>
                  {isEn ? `Question ${advisorStep + 1} of 3` : `السؤال ${advisorStep + 1} من 3`}
                </span>
                <span className="tabular-nums">{Math.round(((advisorStep + 1) / 3) * 100)}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] overflow-hidden mb-8">
                <div
                  className="h-full bg-gradient-to-l from-[#073B65] to-[#65BFC6] transition-all duration-300"
                  style={{ width: `${((advisorStep + 1) / 3) * 100}%` }}
                />
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-6">
                {isEn ? currentQ.titleEn : currentQ.titleAr}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {currentQ.options.map((opt) => {
                  const selected = advisorAnswers[currentQ.key] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setAdvisorAnswers((prev) => ({
                          ...prev,
                          [currentQ.key]: opt.value,
                        }));
                        if (advisorStep < 2) {
                          setTimeout(() => setAdvisorStep((s) => s + 1), 160);
                        } else {
                          setTimeout(() => setAdvisorDone(true), 160);
                        }
                      }}
                      className={`p-5 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                        selected
                          ? 'border-[#075A8D] dark:border-[#65BFC6] bg-[#DCEFFA]/50 dark:bg-[#14395E]/55'
                          : 'border-[#E2EDF5] dark:border-[#1B3E62] bg-[#F7FAFD] dark:bg-[#06182A] hover:border-[#65BFC6]'
                      }`}
                    >
                      <div className="text-base font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                        {isEn ? opt.labelEn : opt.labelAr}
                      </div>
                      <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] mt-1">{opt.descAr}</div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between mt-8 pt-5 border-t border-[#E2EDF5] dark:border-[#1B3E62]">
                <button
                  type="button"
                  disabled={advisorStep === 0}
                  onClick={() => setAdvisorStep((s) => Math.max(0, s - 1))}
                  className="text-sm font-bold text-[#4D6A88] dark:text-[#A4C3DC] hover:text-[#073B65] dark:hover:text-[#F0F7FC] disabled:opacity-40 cursor-pointer"
                >
                  {isEn ? 'Previous' : 'السابق'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('products')}
                  className="text-sm font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
                >
                  {isEn ? 'Browse All Instead' : 'تصفح كل المراتب مباشرة'}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2EDF5] dark:border-[#1B3E62] pb-4">
                <div>
                  <span className="text-xs font-bold text-[#075A8D] dark:text-[#65BFC6]">
                    {isEn ? 'Recommended Match' : 'الترشيح الأمثل لك'}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mt-1">
                    {isEn ? advisorResult.primary.nameEn : advisorResult.primary.nameAr}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAdvisorStep(0);
                    setAdvisorDone(false);
                    setAdvisorAnswers({ position: '', backPain: '', firmness: '' });
                  }}
                  className="inline-flex items-center gap-2 text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 py-2 rounded-full cursor-pointer hover:bg-[#DCEFFA] dark:hover:bg-[#163F68]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Retake Quiz' : 'إعادة الاختبار'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="rounded-2xl bg-[#F7FAFD] dark:bg-[#EAF2F8] border border-[#E2EDF5] dark:border-[#1B3E62] aspect-[4/3] overflow-hidden">
                  <SmartImage
                    src={advisorResult.primary.images[0]}
                    alt={advisorResult.primary.nameAr}
                    className={`w-full h-full ${
                      advisorResult.primary.images[0] === ASSETS.heroBedroom
                        ? 'object-cover'
                        : 'object-contain p-4'
                    }`}
                  />
                </div>
                <div className="space-y-4">
                  <p className="text-sm sm:text-base text-[#102F50] dark:text-[#DCEFFA] leading-relaxed">
                    {advisorResult.reasonAr}
                  </p>
                  <div className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums">
                    {formatPrice(advisorResult.primary.price, isEn)}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => addToCart(advisorResult.primary, '160x200', 1)}
                      className="px-7 py-3 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-sm cursor-pointer"
                    >
                      {isEn ? 'Add to Cart' : 'أضف إلى السلة'}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('product', { productId: advisorResult.primary.id })}
                      className="px-6 py-3 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] font-bold text-sm cursor-pointer"
                    >
                      {isEn ? 'View Details' : 'عرض التفاصيل'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Alternative option */}
              <div className="pt-5 border-t border-[#E2EDF5] dark:border-[#1B3E62] flex flex-wrap items-center justify-between gap-4">
                <div className="text-sm text-[#4D6A88] dark:text-[#A4C3DC]">
                  {isEn ? 'Great alternative:' : 'خيار بديل ممتاز:'}{' '}
                  <strong className="text-[#073B65] dark:text-[#F0F7FC]">
                    {isEn ? advisorResult.secondary.nameEn : advisorResult.secondary.nameAr}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('product', { productId: advisorResult.secondary.id })}
                  className="text-sm font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
                >
                  {isEn ? 'Explore Alternative' : 'استكشاف البديل'}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  };

  // ============================================================================
  // J. ABOUT & CONTACT PAGES
  // ============================================================================
  const renderAboutPage = () => (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <section className="relative rounded-3xl overflow-hidden border border-[#DCEFFA] dark:border-[#1E4770] bg-white dark:bg-[#0B233D] shadow-[0_12px_36px_rgba(7,59,101,0.06)] grid grid-cols-1 lg:grid-cols-2">
        <div className="p-8 sm:p-12 flex flex-col justify-center">
          <span className="text-xs font-bold tracking-widest text-[#075A8D] dark:text-[#65BFC6] mb-2">
            {isEn ? 'ABOUT MORBIDO MATTRESS' : 'عن موربيدو'}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] leading-snug mb-4">
            {isEn
              ? 'Crafting Calm, Healthy Sleep Since Day One'
              : 'نصمم تجربة نوم هادئة وصحية تدوم لسنوات'}
          </h1>
          <p className="text-sm sm:text-base text-[#4D6A88] dark:text-[#A4C3DC] leading-relaxed mb-6">
            في موربيدو نؤمن بأن جودة حياتك تبدأ من جودة نومك. ندمج الخامات العالمية الفاخرة مع أحدث أبحاث دعم العمود الفقري لنقدم مراتب طبية وفندقية ومراتب لاتكس طبيعي تناسب كل بيت عصري.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('products')}
              className="px-7 py-3 rounded-full bg-[#073B65] dark:bg-[#146091] text-white font-bold text-sm cursor-pointer"
            >
              {isEn ? 'Explore Products' : 'تصفح منتجاتنا'}
            </button>
            <button
              type="button"
              onClick={() => navigate('contact')}
              className="px-7 py-3 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] font-bold text-sm cursor-pointer"
            >
              {isEn ? 'Contact Us' : 'تواصل معنا'}
            </button>
          </div>
        </div>
        <div className="min-h-[300px] lg:min-h-full">
          <SmartImage
            src={ASSETS.heroBedroom}
            alt="About Morbido"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            icon: Award,
            titleAr: 'جودة معتمدة (عرض تجريبي)',
            textAr: 'معايير فحص صارمة لكل طبقة إسفنج ونسيج لضمان المتانة والراحة طوال العمر الافتراضي.',
          },
          {
            icon: Wind,
            titleAr: 'تهوية وتبريد متقدم',
            textAr: 'أنسجة قطنية ولاتكس مثقبة تساعد على تنظيم الحرارة ومنحك نوماً منعشاً في كل الفصول.',
          },
          {
            icon: ShieldCheck,
            titleAr: 'راحة بال لمدة 10 سنوات',
            textAr: 'ضمان ممتد ودعم فني متخصص يرافقك من لحظة اختيار المرتبة حتى بعد التوصيل.',
          },
        ].map((item) => (
          <div key={item.titleAr} className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-7">
            <div className="w-12 h-12 rounded-2xl bg-[#DCEFFA] dark:bg-[#14395E] text-[#075A8D] dark:text-[#65BFC6] flex items-center justify-center mb-4">
              <item.icon className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-2">{item.titleAr}</h3>
            <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] leading-relaxed">{item.textAr}</p>
          </div>
        ))}
      </section>

      <section className="bg-gradient-to-l from-[#EFF7FC] dark:from-[#091E35] to-[#FFFFFF] dark:to-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="max-w-xl">
          <h2 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-2">
            {isEn ? 'Certified Quality Philosophy' : 'التزامنا بمعايير ISO 9001:2015'}
          </h2>
          <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC] leading-relaxed">
            يعرض هذا النموذج الأولي هوية علامة موربيدو التجارية المعتمدة على الألوان الزرقاء والأبيض الفاخر. البيانات والأرقام الموضحة هي أمثلة توضيحية لتجربة المستخدم.
          </p>
        </div>
        <IsoEmblem size="lg" />
      </section>
    </main>
  );

  const renderContactView = () => {
    const form = contactForm;
    const setForm = setContactForm;
    const sent = contactSent;
    const setSent = setContactSent;

    const handleSend = (e) => {
      e.preventDefault();
      if (!form.name.trim() || !form.message.trim()) {
        showToast(isEn ? 'Please enter your name and message.' : 'يرجى كتابة الاسم والرسالة.');
        return;
      }
      setSent(true);
      setForm({ name: '', phone: '', email: '', message: '' });
      showToast(isEn ? 'Message received (demo)' : 'تم إرسال رسالتك التجريبية بنجاح');
    };

    return (
      <main className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
            {isEn ? 'Contact Morbido' : 'تواصل معنا'}
          </h1>
          <p className="text-sm sm:text-base text-[#4D6A88] dark:text-[#A4C3DC] mt-2">
            {isEn
              ? 'Have a question about sizing or comfort? Send us a note.'
              : 'فريق خبراء النوم جاهز لمساعدتك في اختيار المقاس والمرتبة الأنسب لك.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-5 space-y-4">
            {[
              {
                icon: Phone,
                title: isEn ? 'Hotline (Demo)' : 'الخط الساخن (تجريبي)',
                value: '19000 — 0100 000 0000',
              },
              {
                icon: Mail,
                title: isEn ? 'Email' : 'البريد الإلكتروني',
                value: 'care@morbido-demo.example',
              },
              {
                icon: MapPin,
                title: isEn ? 'Main Showroom (Demo)' : 'المعرض الرئيسي (تجريبي)',
                value: 'القاهرة الجديدة، شارع التسعين الشمالي',
              },
              {
                icon: Clock,
                title: isEn ? 'Working Hours' : 'مواعيد العمل',
                value: 'يومياً من 10:00 صباحاً حتى 10:00 مساءً',
              },
            ].map((c) => (
              <div key={c.title} className="bg-white dark:bg-[#0B233D] rounded-2xl border border-[#E2EDF5] dark:border-[#1B3E62] p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#DCEFFA] dark:bg-[#14395E] text-[#075A8D] dark:text-[#65BFC6] flex items-center justify-center shrink-0">
                  <c.icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4] font-semibold">{c.title}</div>
                  <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC] mt-0.5">{c.value}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-7 sm:p-9">
            {sent ? (
              <div className="text-center py-10 space-y-4">
                <CheckCircle2 className="w-14 h-14 text-[#075A8D] dark:text-[#65BFC6] mx-auto" />
                <h2 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? 'Thank You for Reaching Out' : 'شكراً لتواصلك معنا'}
                </h2>
                <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC]">
                  تم تسجيل رسالتك في هذه الواجهة التجريبية.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="px-6 py-2.5 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] font-bold text-sm cursor-pointer"
                >
                  {isEn ? 'Send Another Message' : 'إرسال رسالة أخرى'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSend} className="space-y-4">
                <h2 className="text-xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-2">
                  {isEn ? 'Send Us a Message' : 'أرسل استفسارك'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder={isEn ? 'Full Name *' : 'الاسم الكامل *'}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                  />
                  <input
                    type="tel"
                    placeholder={isEn ? 'Phone' : 'رقم الهاتف'}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                  />
                </div>
                <input
                  type="email"
                  placeholder={isEn ? 'Email' : 'البريد الإلكتروني'}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full h-12 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                />
                <textarea
                  rows={4}
                  placeholder={isEn ? 'How can we help you? *' : 'اكتب رسالتك هنا... *'}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] p-4 text-sm focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                />
                <button
                  type="submit"
                  className="px-8 h-12 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-sm sm:text-base transition-colors cursor-pointer"
                >
                  {isEn ? 'Send Message' : 'إرسال الرسالة'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  };

  // ============================================================================
  // FOOTER
  // ============================================================================
  const renderFooter = () => (
    <footer className="mt-16 bg-gradient-to-b from-[#073B65] to-[#052A4A] text-white">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <MorbidoLogo light onClick={() => navigate('home')} />
            <p className="text-sm text-[#DCEFFA]/85 leading-relaxed">
              {isEn
                ? 'Luxury orthopedic, hotel, and natural latex mattresses designed for calm, restorative sleep.'
                : 'مراتب طبية وفندقية ومراتب لاتكس طبيعي صُممت لتمنحك تجربة نوم استثنائية تدوم لسنوات.'}
            </p>
          </div>

          <div>
            <h3 className="text-base font-extrabold mb-4 text-white">
              {isEn ? 'Quick Links' : 'روابط سريعة'}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#DCEFFA]/85">
              <li><button type="button" onClick={() => navigate('home')} className="hover:text-white cursor-pointer">{isEn ? 'Home' : 'الرئيسية'}</button></li>
              <li><button type="button" onClick={() => navigate('products')} className="hover:text-white cursor-pointer">{isEn ? 'All Products' : 'جميع المنتجات'}</button></li>
              <li><button type="button" onClick={() => navigate('track')} className="hover:text-white cursor-pointer">{isEn ? 'Track Order' : 'تتبع طلبك'}</button></li>
              <li><button type="button" onClick={() => navigate('warranty')} className="hover:text-white cursor-pointer">{isEn ? 'Activate Warranty' : 'تفعيل الضمان'}</button></li>
              <li><button type="button" onClick={() => navigate('advisor')} className="hover:text-white cursor-pointer">{isEn ? 'Smart Sleep Advisor' : 'مستشار النوم الذكي'}</button></li>
              <li><button type="button" onClick={() => navigate('about')} className="hover:text-white cursor-pointer">{isEn ? 'About Morbido' : 'عن موربيدو'}</button></li>
            </ul>
          </div>

          <div>
            <h3 className="text-base font-extrabold mb-4 text-white">
              {isEn ? 'Categories' : 'الأقسام'}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#DCEFFA]/85">
              {CATEGORIES.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => navigate('products', { category: c.id })}
                    className="hover:text-white cursor-pointer"
                  >
                    {isEn ? c.titleEn : c.titleAr}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 text-sm text-[#DCEFFA]/85">
            <h3 className="text-base font-extrabold mb-4 text-white">
              {isEn ? 'Contact & Support' : 'الدعم والتواصل'}
            </h3>
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#65BFC6]" />
              <span dir="ltr">19000 (Demo)</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#65BFC6]" />
              <span>care@morbido-demo.example</span>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#65BFC6]" />
              <span>{isEn ? 'New Cairo, Egypt (Demo)' : 'القاهرة الجديدة، مصر (تجريبي)'}</span>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('contact')}
                className="px-5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                {isEn ? 'Open Contact Form' : 'إرسال رسالة'}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#DCEFFA]/75">
          <span>
            © 2026 MORBIDO MATTRESS — {isEn ? 'Interactive UI Prototype Only.' : 'واجهة متجر تجريبية للعرض فقط.'}
          </span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => navigate('about')} className="hover:text-white cursor-pointer">
              {isEn ? 'Warranty Policy' : 'سياسة الضمان'}
            </button>
            <button type="button" onClick={() => navigate('contact')} className="hover:text-white cursor-pointer">
              {isEn ? 'Return Policy' : 'سياسة الاستبدال'}
            </button>
            <button type="button" onClick={() => navigate('about')} className="hover:text-white cursor-pointer">
              {isEn ? 'Privacy' : 'الخصوصية'}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );

  // ============================================================================
  // K. TRACK ORDER PAGE (Interactive Demo)
  // ============================================================================
  const renderTrackOrderPage = () => {
    const matchedOrder = orders.find(
      (o) => o.id.toLowerCase() === (trackedOrderId || '').trim().toLowerCase()
    );

    const handleTrackSubmit = (e) => {
      e.preventDefault();
      const q = trackQuery.trim();
      if (!q) {
        showToast(isEn ? 'Please enter an order number' : 'يرجى إدخال رقم الطلب');
        return;
      }
      const found = orders.find((o) => o.id.toLowerCase() === q.toLowerCase());
      setTrackedOrderId(q);
      setTrackNotFound(!found);
      if (found) {
        showToast(isEn ? `Loaded order ${found.id}` : `تم عرض حالة الطلب ${found.id}`);
      } else {
        showToast(isEn ? 'Order not found in demo list' : 'لم يتم العثور على هذا الرقم في الطلبات التجريبية');
      }
    };

    const steps = [
      {
        titleAr: 'تم استلام الطلب',
        titleEn: 'Order Received',
        descAr: 'تم تسجيل الطلب وتأكيد البيانات',
        icon: CheckCircle2,
        done: true,
      },
      {
        titleAr: 'قيد التجهيز والفحص',
        titleEn: 'Quality Check & Packing',
        descAr: 'يتم فحص المرتبة وتغليفها بعناية',
        icon: Package,
        done: true,
      },
      {
        titleAr: 'خرج للتوصيل',
        titleEn: 'Out for Delivery',
        descAr: 'سيتم التواصل معك قبل الوصول بساعة',
        icon: Truck,
        done: false,
      },
      {
        titleAr: 'تم التسليم بنجاح',
        titleEn: 'Delivered',
        descAr: 'يمكنك تفعيل ضمان الـ 10 سنوات بعد الاستلام',
        icon: ShieldCheck,
        done: false,
      },
    ];

    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs sm:text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-5">
          <button type="button" onClick={() => navigate('home')} className="hover:text-[#075A8D] dark:hover:text-[#65BFC6] cursor-pointer">
            {isEn ? 'Home' : 'الرئيسية'}
          </button>
          {isEn ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          <span className="font-bold text-[#073B65] dark:text-[#F0F7FC]">{isEn ? 'Track Order' : 'تتبع طلبك'}</span>
        </nav>

        <div className="text-center max-w-2xl mx-auto mb-8">
          <div className="inline-flex items-center gap-2 text-[#075A8D] dark:text-[#65BFC6] text-sm font-bold mb-2">
            <Truck className="w-5 h-5" />
            <span>{isEn ? 'Order Status' : 'حالة الشحنة والتوصيل'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
            {isEn ? 'Track Your Order' : 'تتبع طلبك بسهولة'}
          </h1>
          <p className="text-sm sm:text-base text-[#4D6A88] dark:text-[#A4C3DC] mt-2">
            {isEn
              ? 'Enter your order number to follow every stage from factory inspection to your door (demo data).'
              : 'أدخل رقم طلبك لمتابعة مراحل التجهيز والشحن والتوصيل لحظة بلحظة (بيانات تجريبية).'}
          </p>
        </div>

        {/* Search Card */}
        <form
          onSubmit={handleTrackSubmit}
          className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] shadow-[0_10px_32px_rgba(7,59,101,0.06)] p-5 sm:p-7 mb-8"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder={isEn ? 'e.g. MRB-1042' : 'أدخل رقم الطلب مثل: MRB-1042'}
                className="w-full h-12 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-5 pe-11 text-sm font-semibold text-[#102F50] dark:text-[#DCEFFA] placeholder:text-[#6B86A3] dark:placeholder:text-[#7DA0BD] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                dir="ltr"
              />
              <Search className="w-4 h-4 text-[#075A8D] dark:text-[#65BFC6] absolute end-4 top-4" />
            </div>
            <button
              type="submit"
              className="h-12 px-8 rounded-2xl bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'Track Now' : 'تتبع الآن'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-4 text-xs text-[#4D6A88] dark:text-[#A4C3DC]">
            <span>{isEn ? 'Demo orders available:' : 'أرقام طلبات تجريبية متاحة:'}</span>
            {orders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setTrackQuery(o.id);
                  setTrackedOrderId(o.id);
                  setTrackNotFound(false);
                }}
                className="px-3 py-1 rounded-full bg-[#DCEFFA]/70 dark:bg-[#14395E]/80 hover:bg-[#DCEFFA] dark:hover:bg-[#163F68] text-[#073B65] dark:text-[#F0F7FC] font-bold tabular-nums cursor-pointer"
                dir="ltr"
              >
                {o.id}
              </button>
            ))}
          </div>
        </form>

        {/* Results */}
        {trackNotFound || !matchedOrder ? (
          <div className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-10 text-center space-y-3">
            <Package className="w-12 h-12 text-[#65BFC6] mx-auto" strokeWidth={1.5} />
            <h2 className="text-xl font-bold text-[#073B65] dark:text-[#F0F7FC]">
              {isEn ? 'Order Number Not Found' : 'لم يتم العثور على هذا الطلب'}
            </h2>
            <p className="text-sm text-[#4D6A88] dark:text-[#A4C3DC]">
              {isEn
                ? 'Please verify the code or try clicking MRB-1042 above.'
                : 'تأكد من كتابة رقم الطلب بشكل صحيح أو اختر MRB-1042 للتجربة.'}
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-6 sm:p-8 shadow-[0_10px_34px_rgba(7,59,101,0.06)] space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E2EDF5] dark:border-[#1B3E62]">
              <div>
                <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4] font-semibold">
                  {isEn ? 'Order Number' : 'رقم الطلب'}
                </div>
                <div className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] tabular-nums" dir="ltr">
                  {matchedOrder.id}
                </div>
              </div>
              <span className="px-4 py-1.5 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] text-xs font-bold">
                {isEn ? matchedOrder.statusEn : matchedOrder.statusAr}
              </span>
            </div>

            {/* 4-Step Progress Timeline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {steps.map((st, idx) => (
                <div
                  key={st.titleEn}
                  className={`rounded-2xl border p-4 flex flex-col gap-3 ${
                    st.done
                      ? 'bg-[#EFF7FC] dark:bg-[#113152] border-[#65BFC6]'
                      : 'bg-[#F7FAFD] dark:bg-[#06182A] border-[#E2EDF5] dark:border-[#1B3E62]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        st.done
                          ? 'bg-[#073B65] dark:bg-[#146091] text-white'
                          : 'bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] text-[#6B86A3] dark:text-[#84A7C4]'
                      }`}
                    >
                      <st.icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-extrabold text-[#075A8D] dark:text-[#65BFC6] tabular-nums">
                      0{idx + 1}
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                      {isEn ? st.titleEn : st.titleAr}
                    </div>
                    <p className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] mt-1 leading-relaxed">
                      {st.descAr}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Meta Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              {[
                { label: isEn ? 'Date' : 'تاريخ الطلب', val: matchedOrder.date },
                { label: isEn ? 'Governorate' : 'المحافظة', val: matchedOrder.gov },
                { label: isEn ? 'Payment' : 'طريقة الدفع', val: matchedOrder.paymentMethod },
                { label: isEn ? 'Total' : 'الإجمالي', val: formatPrice(matchedOrder.total, isEn) },
              ].map((m) => (
                <div key={m.label} className="p-3.5 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                  <div className="text-[11px] text-[#6B86A3] dark:text-[#84A7C4]">{m.label}</div>
                  <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC] mt-1 tabular-nums">
                    {m.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    );
  };

  // ============================================================================
  // L. ACTIVATE WARRANTY PAGE (Interactive Demo Certificate)
  // ============================================================================
  const renderWarrantyPage = () => {
    const form = warrantyForm;
    const setForm = setWarrantyForm;

    const handleActivate = async (e) => {
      e.preventDefault();
      if (!form.name.trim() || !form.phone.trim() || !form.serial.trim()) {
        setWarrantyError(
          isEn
            ? 'Please enter full name, phone number, and mattress serial code.'
            : 'يرجى إدخال الاسم الكامل ورقم الهاتف والرقم التسلسلي للمرتبة.'
        );
        return;
      }
      setWarrantyError('');
      const prod = PRODUCTS.find((p) => p.id === form.productId) || PRODUCTS[0];
      const purchaseYear = Number((form.purchaseDate || '2026-12-01').slice(0, 4)) || 2026;
      const certId = `WRT-${Math.floor(100000 + Math.random() * 899999)}`;
      await saveWarrantyToDatabase({
        id: certId,
        customerName: form.name.trim(),
        phone: form.phone.trim(),
        productType: prod.categoryLabelAr || 'مرتبة طبية',
        productName: prod.nameAr,
        serialNumber: form.serial.trim().toUpperCase(),
        invoiceNumber: certId,
        purchaseDate: form.purchaseDate,
        notes: `الفرع: ${form.branch} | المقاس: ${form.size}`,
        status: 'pending',
        createdAt: new Date().toLocaleDateString('ar-EG'),
      });
      try {
        triggerAppNotification({
          title: 'طلب تفعيل ضمان جديد',
          message: `قدم العميل (${form.name.trim()}) طلب ضمان لمنتج (${prod.nameAr}) - سيريال: ${form.serial.trim().toUpperCase()}`,
          type: 'warranty',
        });
      } catch {}
      const cert = {
        certId,
        name: form.name.trim(),
        phone: form.phone.trim(),
        productNameAr: prod.nameAr,
        productNameEn: prod.nameEn,
        size: form.size,
        serial: form.serial.trim().toUpperCase(),
        purchaseDate: form.purchaseDate,
        expiryDate: `${purchaseYear + (prod.warrantyYears || 10)}${(form.purchaseDate || '2026-12-01').slice(4)}`,
        branch: form.branch,
      };
      setActivatedWarranties((prev) => [cert, ...prev]);
      setActiveCertificate(cert);
      showToast(isEn ? 'Warranty activated & saved!' : 'تم تفعيل الضمان وإرساله للوحة التحكم بنجاح!');
    };

    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs sm:text-sm text-[#4D6A88] dark:text-[#A4C3DC] mb-5">
          <button type="button" onClick={() => navigate('home')} className="hover:text-[#075A8D] dark:hover:text-[#65BFC6] cursor-pointer">
            {isEn ? 'Home' : 'الرئيسية'}
          </button>
          {isEn ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          <span className="font-bold text-[#073B65] dark:text-[#F0F7FC]">{isEn ? 'Activate Warranty' : 'تفعيل الضمان'}</span>
        </nav>

        <div className="text-center max-w-2xl mx-auto mb-9">
          <div className="inline-flex items-center gap-2 text-[#075A8D] dark:text-[#65BFC6] text-sm font-bold mb-2">
            <ShieldCheck className="w-5 h-5" />
            <span>{isEn ? '10-Year Mattress Protection' : 'ضمان 10 سنوات على مراتب موربيدو'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
            {isEn ? 'Activate Your Warranty' : 'فعّل ضمان مرتبتك الآن'}
          </h1>
          <p className="text-sm sm:text-base text-[#4D6A88] dark:text-[#A4C3DC] mt-2">
            {isEn
              ? 'Register your serial number to generate a digital demo warranty certificate.'
              : 'سجّل بيانات الشراء والرقم التسلسلي للحصول على شهادة ضمان رقمية فورية (واجهة تجريبية).'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Form or Certificate */}
          <div className="lg:col-span-8">
            {activeCertificate ? (
              <div className="bg-white dark:bg-[#0B233D] rounded-3xl border-2 border-[#65BFC6] p-6 sm:p-9 shadow-[0_14px_40px_rgba(7,59,101,0.1)] space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E2EDF5] dark:border-[#1B3E62]">
                  <div>
                    <span className="text-xs font-bold text-[#075A8D] dark:text-[#65BFC6]">
                      {isEn ? 'DIGITAL WARRANTY CERTIFICATE (DEMO)' : 'شهادة ضمان رقمية (نموذج تجريبي)'}
                    </span>
                    <h2 className="text-2xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mt-1 tabular-nums" dir="ltr">
                      {activeCertificate.certId}
                    </h2>
                  </div>
                  <IsoEmblem />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                    <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4]">{isEn ? 'Customer Name' : 'اسم العميل'}</div>
                    <div className="font-bold text-[#073B65] dark:text-[#F0F7FC] mt-0.5">{activeCertificate.name}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                    <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4]">{isEn ? 'Mattress Model' : 'نوع المرتبة'}</div>
                    <div className="font-bold text-[#073B65] dark:text-[#F0F7FC] mt-0.5">
                      {isEn ? activeCertificate.productNameEn : activeCertificate.productNameAr} ({activeCertificate.size})
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                    <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4]">{isEn ? 'Serial Code' : 'الرقم التسلسلي'}</div>
                    <div className="font-bold text-[#075A8D] dark:text-[#65BFC6] mt-0.5 tabular-nums" dir="ltr">
                      {activeCertificate.serial}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]">
                    <div className="text-xs text-[#6B86A3] dark:text-[#84A7C4]">{isEn ? 'Valid Until' : 'ساري حتى'}</div>
                    <div className="font-bold text-[#073B65] dark:text-[#F0F7FC] mt-0.5 tabular-nums" dir="ltr">
                      {activeCertificate.expiryDate}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCertificate(null);
                      setForm({ ...form, serial: '' });
                    }}
                    className="px-6 py-3 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] text-white font-bold text-sm cursor-pointer"
                  >
                    {isEn ? 'Activate Another Mattress' : 'تفعيل مرتبة أخرى'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('home')}
                    className="px-6 py-3 rounded-full bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] font-bold text-sm cursor-pointer"
                  >
                    {isEn ? 'Back to Home' : 'العودة للرئيسية'}
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleActivate}
                className="bg-white dark:bg-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-6 sm:p-8 shadow-[0_10px_32px_rgba(7,59,101,0.06)] space-y-4"
              >
                <h2 className="text-xl font-extrabold text-[#073B65] dark:text-[#F0F7FC] mb-1">
                  {isEn ? 'Registration Details' : 'بيانات تفعيل شهادة الضمان'}
                </h2>

                {warrantyError && (
                  <div className="p-3 rounded-xl bg-[#DCEFFA]/80 dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] text-sm font-bold">
                    {warrantyError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
                      {isEn ? 'Full Name *' : 'الاسم الكامل *'}
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder={isEn ? 'Enter your name' : 'اكتب اسمك الكامل'}
                      className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
                      {isEn ? 'Phone Number *' : 'رقم الهاتف *'}
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="010xxxxxxxx"
                      className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
                      {isEn ? 'Mattress Model' : 'موديل المرتبة'}
                    </label>
                    <select
                      value={form.productId}
                      onChange={(e) => setForm({ ...form, productId: e.target.value })}
                      className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-3 text-sm font-semibold text-[#073B65] dark:text-[#F0F7FC] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                    >
                      {PRODUCTS.filter((p) => p.isMattress).map((p) => (
                        <option key={p.id} value={p.id}>
                          {isEn ? p.nameEn : p.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
                      {isEn ? 'Size (cm)' : 'المقاس (سم)'}
                    </label>
                    <select
                      value={form.size}
                      onChange={(e) => setForm({ ...form, size: e.target.value })}
                      className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-3 text-sm font-semibold text-[#073B65] dark:text-[#F0F7FC] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                    >
                      {SIZE_OPTIONS.map((sz) => (
                        <option key={sz.id} value={sz.label}>
                          {sz.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
                      {isEn ? 'Serial / Warranty Code *' : 'الرقم التسلسلي / كود الضمان *'}
                    </label>
                    <input
                      type="text"
                      value={form.serial}
                      onChange={(e) => setForm({ ...form, serial: e.target.value })}
                      placeholder="MRB-2026-8841"
                      dir="ltr"
                      className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#073B65] dark:text-[#F0F7FC] mb-1.5">
                      {isEn ? 'Purchase Date' : 'تاريخ الشراء'}
                    </label>
                    <input
                      type="date"
                      value={form.purchaseDate}
                      onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                      className="w-full h-11 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 text-sm text-[#102F50] dark:text-[#DCEFFA] focus:outline-none focus:border-[#075A8D] dark:focus:border-[#65BFC6]"
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="h-12 px-8 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-sm sm:text-base transition-colors cursor-pointer"
                  >
                    {isEn ? 'Activate Warranty Now' : 'تفعيل الضمان الآن'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        name: form.name || 'محمود خالد',
                        phone: form.phone || '01000000000',
                        serial: 'MRB-2026-8841',
                      })
                    }
                    className="text-xs font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
                  >
                    {isEn ? 'Fill sample code' : 'تعبئة بيانات تجريبية سريعة'}
                  </button>
                </div>
              </form>
            )}

            {/* Recently Activated List */}
            {activatedWarranties.length > 0 && (
              <div className="mt-6 bg-white dark:bg-[#0B233D] rounded-3xl border border-[#E2EDF5] dark:border-[#1B3E62] p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? 'Activated in this Session' : 'الشهادات المفعلة في هذه الجلسة'}
                </h3>
                {activatedWarranties.map((w) => (
                  <div
                    key={w.certId}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62] text-xs"
                  >
                    <span className="font-bold text-[#073B65] dark:text-[#F0F7FC]">
                      {w.certId} — {isEn ? w.productNameEn : w.productNameAr} ({w.size})
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCertificate(w)}
                      className="font-bold text-[#075A8D] dark:text-[#65BFC6] hover:underline cursor-pointer"
                    >
                      {isEn ? 'View Certificate' : 'عرض الشهادة'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Side Coverage Info */}
          <aside className="lg:col-span-4 bg-gradient-to-b from-[#EFF7FC] dark:from-[#091E35] to-[#FFFFFF] dark:to-[#0B233D] rounded-3xl border border-[#DCEFFA] dark:border-[#1E4770] p-6 space-y-5">
            <div className="flex justify-center">
              <WarrantySeal isEn={isEn} />
            </div>
            <h3 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC] text-center">
              {isEn ? 'What Is Covered' : 'ماذا يشمل ضمان موربيدو؟'}
            </h3>
            <ul className="space-y-3 text-sm text-[#102F50] dark:text-[#DCEFFA]">
              {[
                isEn ? 'Abnormal surface sagging over 3 cm' : 'أي هبوط غير طبيعي في سطح المرتبة يتجاوز 3 سم',
                isEn ? 'Coil & internal core structural defects' : 'عيوب النوابض أو الهيكل الداخلي للطبقات',
                isEn ? 'Dedicated inspection & support team' : 'معاينة فنية ودعم مباشر طوال فترة الضمان',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#075A8D] dark:text-[#65BFC6] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-[#6B86A3] dark:text-[#84A7C4] text-center pt-2 border-t border-[#DCEFFA] dark:border-[#1E4770]">
              {isEn
                ? 'Prototype UI only — warranty certificates are simulated in memory.'
                : 'نموذج واجهة تجريبي — يتم حفظ الشهادات مؤقتاً للعرض فقط.'}
            </p>
          </aside>
        </div>
      </main>
    );
  };

  // ============================================================================
  // RENDER ROOT SHELL + DRAWERS / MODALS / TOAST
  // ============================================================================
  return (
    <div
      className="min-h-screen bg-[#F7FAFD] dark:bg-[#06182A] text-[#102F50] dark:text-[#DCEFFA] font-['Cairo',sans-serif] flex flex-col"
      dir={isEn ? 'ltr' : 'rtl'}
    >
      {renderHeader()}

      <div className="flex-1">
        {page === 'home' && renderHome()}
        {page === 'product' && renderProductDetail()}
        {page === 'products' && renderProductsPage()}
        {page === 'login' && renderLoginView()}
        {page === 'register' && renderRegisterView()}
        {page === 'cart' && renderCartPage()}
        {page === 'checkout' && renderCheckoutView()}
        {page === 'account' &&
          !(user?.isAdmin || user?.isDesigner || user?.role === 'admin' || user?.role === 'designer') &&
          renderAccountView()}
        {page === 'advisor' && renderAdvisorPage()}
        {page === 'track' && renderTrackOrderPage()}
        {page === 'warranty' && renderWarrantyPage()}
        {page === 'about' && renderAboutPage()}
        {page === 'contact' && renderContactView()}
      </div>

      {renderFooter()}

      {/* Slide-Over Cart Drawer */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#073B65]/40 backdrop-blur-xs"
            onClick={() => setCartDrawerOpen(false)}
          />
          <div className="relative bg-white dark:bg-[#0B233D] w-full max-w-md h-full shadow-2xl flex flex-col">
            <div className="p-5 border-b border-[#E2EDF5] dark:border-[#1B3E62] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#075A8D] dark:text-[#65BFC6]" />
                <h2 className="text-lg font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                  {isEn ? `Your Cart (${cartCount})` : `سلة التسوق (${cartCount})`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                className="w-9 h-9 rounded-full hover:bg-[#F7FAFD] dark:hover:bg-[#102F50] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cartItems.length === 0 ? (
                <div className="text-center py-12 text-[#4D6A88] dark:text-[#A4C3DC]">
                  <ShoppingCart className="w-12 h-12 text-[#DCEFFA] mx-auto mb-3" />
                  <p className="text-sm font-semibold">
                    {isEn ? 'Your cart is empty.' : 'السلة فارغة حالياً.'}
                  </p>
                </div>
              ) : (
                cartItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex gap-3 p-3 rounded-2xl bg-[#F7FAFD] dark:bg-[#06182A] border border-[#E2EDF5] dark:border-[#1B3E62]"
                  >
                    <div className="w-20 h-16 rounded-xl bg-white dark:bg-[#EAF2F8] overflow-hidden shrink-0">
                      <SmartImage
                        src={item.product.images[0]}
                        alt={item.product.nameAr}
                        className="w-full h-full object-contain p-1"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-[#073B65] dark:text-[#F0F7FC] truncate">
                        {isEn ? item.product.nameEn : item.product.nameAr}
                      </div>
                      <div className="text-xs text-[#4D6A88] dark:text-[#A4C3DC]">{item.sizeLabel}</div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-sm font-extrabold text-[#075A8D] dark:text-[#65BFC6] tabular-nums">
                          {formatPrice(item.unitPrice * item.qty, isEn)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, -1)}
                            className="w-6 h-6 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] flex items-center justify-center text-[#073B65] dark:text-[#F0F7FC] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold tabular-nums w-5 text-center">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, 1)}
                            className="w-6 h-6 rounded-full bg-white dark:bg-[#0B233D] border border-[#DCEFFA] dark:border-[#1E4770] flex items-center justify-center text-[#073B65] dark:text-[#F0F7FC] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="p-5 border-t border-[#E2EDF5] dark:border-[#1B3E62] space-y-3 bg-[#F7FAFD] dark:bg-[#06182A]">
                <div className="flex justify-between font-extrabold text-[#073B65] dark:text-[#F0F7FC]">
                  <span>{isEn ? 'Subtotal' : 'المجموع الفرعي'}</span>
                  <span className="tabular-nums">{formatPrice(subtotal, isEn)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('cart')}
                    className="h-11 rounded-full bg-white dark:bg-[#0B233D] border border-[#073B65] dark:border-[#65BFC6] text-[#073B65] dark:text-[#F0F7FC] font-bold text-sm cursor-pointer"
                  >
                    {isEn ? 'View Cart' : 'عرض السلة'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('checkout')}
                    className="h-11 rounded-full bg-[#073B65] dark:bg-[#146091] hover:bg-[#075A8D] dark:hover:bg-[#1E78B2] text-white font-bold text-sm cursor-pointer"
                  >
                    {isEn ? 'Checkout' : 'إتمام الطلب'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Image Zoom Lightbox */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 bg-[#073B65]/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomImage(null)}
        >
          <button
            type="button"
            onClick={() => setZoomImage(null)}
            className="absolute top-6 end-6 w-11 h-11 rounded-full bg-white dark:bg-[#0B233D] text-[#073B65] dark:text-[#F0F7FC] flex items-center justify-center shadow-lg cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={zoomImage}
            alt="Zoomed preview"
            referrerPolicy="no-referrer"
            className="max-w-4xl w-full max-h-[85vh] object-contain rounded-3xl bg-white dark:bg-[#0B233D] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Floating Quick Support Button (Matches Ref 01 corner bubble in harmonious brand cyan/navy) */}
      <button
        type="button"
        onClick={() => setWhatsappOpen((v) => !v)}
        className="fixed bottom-5 start-5 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-[#075A8D] to-[#65BFC6] text-white shadow-[0_10px_28px_rgba(7,59,101,0.3)] hover:scale-105 transition-transform flex items-center justify-center cursor-pointer"
        aria-label={isEn ? 'Quick Support' : 'مساعدة سريعة'}
      >
        <MessageCircle className="w-6 h-6" />
      </button>

      {whatsappOpen && (
        <div className="fixed bottom-22 start-5 z-40 w-72 bg-white dark:bg-[#0B233D] rounded-2xl border border-[#DCEFFA] dark:border-[#1E4770] shadow-2xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2EDF5] dark:border-[#1B3E62] pb-2">
            <span className="font-extrabold text-sm text-[#073B65] dark:text-[#F0F7FC]">
              {isEn ? 'Morbido Sleep Support' : 'دعم موربيدو السريع'}
            </span>
            <button type="button" onClick={() => setWhatsappOpen(false)} className="text-[#4D6A88] dark:text-[#A4C3DC] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] leading-relaxed">
            {isEn
              ? 'Demo quick-chat shortcut. Try our Smart Sleep Advisor or visit the Contact page!'
              : 'اختصار تواصل تجريبي. يمكنك استخدام مستشار النوم الذكي أو صفحة تواصل معنا.'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setWhatsappOpen(false);
                navigate('advisor');
              }}
              className="flex-1 py-2 rounded-xl bg-[#073B65] dark:bg-[#146091] text-white text-xs font-bold cursor-pointer"
            >
              {isEn ? 'Sleep Advisor' : 'مستشار النوم'}
            </button>
            <button
              type="button"
              onClick={() => {
                setWhatsappOpen(false);
                navigate('contact');
              }}
              className="flex-1 py-2 rounded-xl bg-[#DCEFFA] dark:bg-[#14395E] text-[#073B65] dark:text-[#F0F7FC] text-xs font-bold cursor-pointer"
            >
              {isEn ? 'Contact' : 'تواصل معنا'}
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#073B65] dark:bg-[#146091] text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2.5 text-sm font-bold whitespace-nowrap">
          <Check className="w-4 h-4 text-[#65BFC6]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

