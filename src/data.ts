import { Product, ShippingConfig } from './types';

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
