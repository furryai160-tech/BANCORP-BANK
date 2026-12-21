import { Product, ShippingConfig, Order } from '../../types';

const FALLBACK_IMAGES: Record<string, string> = {
  medical: '/themes/gfcgh-luxury/images/mattress_navy_studio_1797793699651.jpg',
  latex: '/themes/gfcgh-luxury/images/mattress_latex_studio_1797793698771.jpg',
  mattresses: '/themes/gfcgh-luxury/images/mattress_navy_studio_1797793699651.jpg',
  pillows: '/themes/gfcgh-luxury/images/luxury_pillows_bedding_1797793701247.jpg',
  bedding: '/themes/gfcgh-luxury/images/luxury_pillows_bedding_1797793701247.jpg',
  default: '/themes/gfcgh-luxury/images/hero_bedroom_mattress_1797793697926.jpg',
};

export interface GfcghProduct {
  id: string;
  sku: string;
  nameAr: string;
  nameEn: string;
  category: string;
  categoryLabelAr: string;
  categoryLabelEn: string;
  price: number;
  oldPrice: number;
  rating: number;
  reviewsCount: number;
  isMattress: boolean;
  badgeAr?: string;
  badgeEn?: string;
  warrantyYears: number;
  heightCm?: number;
  firmnessAr?: string;
  firmnessEn?: string;
  shortDescAr: string;
  shortDescEn: string;
  fullDescAr: string;
  fullDescEn: string;
  featuresAr: string[];
  featuresEn: string[];
  specsAr: { label: string; value: string }[];
  specsEn: { label: string; value: string }[];
  images: string[];
  rawSizes?: { size: string; price: number; oldPrice?: number }[];
  serialNumber?: string;
  rawProduct: Product;
}

export function mapStoreProductToGfcgh(p: Product): GfcghProduct {
  const isLatex = (p.name || '').includes('لاتكس') || (p.description || '').includes('لاتكس');
  const mappedCategory =
    p.category === 'mattresses'
      ? isLatex
        ? 'latex'
        : 'medical'
      : p.category === 'pillows'
      ? 'pillows'
      : p.category === 'bedding'
      ? 'bedding'
      : 'medical';

  const categoryLabelAr =
    mappedCategory === 'latex'
      ? 'مراتب لاتكس'
      : mappedCategory === 'medical'
      ? 'مراتب طبية'
      : mappedCategory === 'pillows'
      ? 'مخدات فاخرة'
      : 'مستلزمات النوم';

  const categoryLabelEn =
    mappedCategory === 'latex'
      ? 'Latex'
      : mappedCategory === 'medical'
      ? 'Medical'
      : mappedCategory === 'pillows'
      ? 'Pillows'
      : 'Bedding';

  const img = p.imageUrl || FALLBACK_IMAGES[mappedCategory] || FALLBACK_IMAGES.default;
  const specsEntries = p.specs && typeof p.specs === 'object' ? Object.entries(p.specs) : [];

  return {
    id: String(p.id),
    sku: p.serialNumber || `MRB-${String(p.id).slice(0, 6).toUpperCase()}`,
    nameAr: p.name,
    nameEn: p.name,
    category: mappedCategory,
    categoryLabelAr,
    categoryLabelEn,
    price: Number(p.price) || 0,
    oldPrice: Number(p.oldPrice) || Math.round((Number(p.price) || 0) * 1.15),
    rating: Number(p.rating) || 4.9,
    reviewsCount: 24 + (String(p.id).length * 7) % 60,
    isMattress: p.category === 'mattresses',
    badgeAr: p.tag || undefined,
    badgeEn: p.tag || undefined,
    warrantyYears: Number(p.warrantyYears) || (p.category === 'mattresses' ? 10 : 2),
    shortDescAr: (p.description || '').slice(0, 120) || 'منتج أصلي من موربيدو بخامات عالية الجودة.',
    shortDescEn: (p.description || '').slice(0, 120) || 'Authentic Morbido quality product.',
    fullDescAr: p.description || 'منتج أصلي من موربيدو بخامات فاخرة ومعايير جودة معتمدة ISO 9001:2015.',
    fullDescEn: p.description || 'Authentic Morbido product crafted with ISO 9001:2015 certified standards.',
    featuresAr:
      specsEntries.length > 0
        ? specsEntries.map(([k, v]) => `${k}: ${v}`)
        : ['خامات صحية ومطابقة للمواصفات العالمية', 'ضمان معتمد من مصنع موربيدو', 'توصيل سريع ومعاينة قبل الاستلام'],
    featuresEn:
      specsEntries.length > 0
        ? specsEntries.map(([k, v]) => `${k}: ${v}`)
        : ['ISO certified premium materials', 'Official Morbido warranty', 'Fast delivery & inspection on arrival'],
    specsAr: specsEntries.map(([k, v]) => ({ label: k, value: String(v) })),
    specsEn: specsEntries.map(([k, v]) => ({ label: k, value: String(v) })),
    images: [img, FALLBACK_IMAGES[mappedCategory] || img],
    rawSizes: p.sizes,
    serialNumber: p.serialNumber,
    rawProduct: p,
  };
}

export function mapStoreReviewToGfcgh(r: any, idx: number) {
  return {
    id: r.id || `rev-${idx}`,
    nameAr: r.customerName || r.name || 'عميل موربيدو',
    nameEn: r.customerName || r.name || 'Morbido Customer',
    cityAr: r.city || 'مصر',
    cityEn: r.city || 'Egypt',
    productAr: r.productName || 'منتج موربيدو',
    productEn: r.productName || 'Morbido Product',
    rating: Number(r.rating) || 5,
    commentAr: r.comment || r.text || '',
    commentEn: r.comment || r.text || '',
    dateAr: r.date || r.createdAt || 'حديثاً',
    dateEn: r.date || r.createdAt || 'Recent',
  };
}

const STATUS_LABELS: Record<string, { ar: string; en: string }> = {
  pending: { ar: 'قيد المراجعة', en: 'Pending Review' },
  reviewing: { ar: 'جاري المراجعة والتأكيد', en: 'Reviewing' },
  delivering: { ar: 'جاري التوصيل', en: 'Out for Delivery' },
  delivered: { ar: 'تم التوصيل بنجاح', en: 'Delivered' },
  cancelled: { ar: 'ملغي', en: 'Cancelled' },
};

export function mapStoreOrderToGfcgh(o: any) {
  const statusInfo = STATUS_LABELS[o.status] || STATUS_LABELS.pending;
  const items = Array.isArray(o.items) ? o.items : [];
  return {
    id: String(o.id),
    date: o.createdAt || (o.created_at ? new Date(o.created_at).toLocaleDateString('ar-EG') : 'اليوم'),
    status: o.status || 'pending',
    statusAr: statusInfo.ar,
    statusEn: statusInfo.en,
    total: Number(o.total) || 0,
    itemsCount: items.reduce((s: number, it: any) => s + (Number(it.quantity) || 1), 0) || 1,
    gov: o.city || 'القاهرة',
    paymentMethod: o.paymentMethod === 'fawaterk' || o.payment_method === 'fawaterk' ? 'دفع إلكتروني (فواتيرك)' : 'الدفع عند الاستلام',
    customerName: o.customerName || o.customer_name || '',
    phone: o.phone || '',
    address: o.address || '',
  };
}

export function computeLiveShipping(subtotal: number, gov: string, config?: ShippingConfig): number {
  if (subtotal <= 0) return 0;
  if (!config) return subtotal >= 20000 ? 0 : 250;
  if (config.enableFreeShippingThreshold && subtotal >= (Number(config.freeShippingThreshold) || 0)) {
    return 0;
  }
  if (config.mode === 'unified') {
    return Number(config.unifiedRate) || 0;
  }
  const rate = config.rates?.[gov];
  return typeof rate === 'number' ? rate : Number(config.unifiedRate) || 150;
}
