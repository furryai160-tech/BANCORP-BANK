import { Product } from '../types';
import { INITIAL_PRODUCTS } from '../data';

export const PRODUCT_CACHE_VERSION = 'v1.2.0';

const LEGACY_FAKE_PRODUCT_IDS = [
  'pillow-memory-foam',
  'quilt-hotel-style',
  'pillow-comfort-fiber',
  'sheets-elastic-cotton',
  'mattress-orthopedic',
  'mattress-pocket-spring',
  'pillow-natural-latex',
  'sheets-jacquard-set',
  'pillow-pregnancy-support'
];

export interface CacheMetadata {
  version: string;
  updatedAt: string;
  sizeKb: number;
  productCount: number;
  source: 'local' | 'cache';
}

/**
 * Calculates the size of a string in Kilobytes (KB)
 */
export function calculateSizeKb(data: any): number {
  try {
    const str = typeof data === 'string' ? data : JSON.stringify(data);
    return parseFloat((str.length / 1024).toFixed(2));
  } catch (e) {
    return 0;
  }
}

/**
 * Loads products from the cache with advanced versioning and reconciliation.
 * Automatically strips out any legacy demo/fake products.
 */
export function getProductsWithCache(): { products: Product[]; metadata: CacheMetadata } {
  const cachedProductsStr = localStorage.getItem('morbido_products');
  const cachedMetaStr = localStorage.getItem('morbido_cache_metadata');

  const nowString = new Date().toLocaleString('ar-EG');

  if (!cachedProductsStr) {
    const initialMeta: CacheMetadata = {
      version: PRODUCT_CACHE_VERSION,
      updatedAt: nowString,
      sizeKb: calculateSizeKb(INITIAL_PRODUCTS),
      productCount: INITIAL_PRODUCTS.length,
      source: 'local'
    };
    
    localStorage.setItem('morbido_products', JSON.stringify(INITIAL_PRODUCTS));
    localStorage.setItem('morbido_cache_metadata', JSON.stringify(initialMeta));
    
    return { products: INITIAL_PRODUCTS, metadata: initialMeta };
  }

  let cachedProducts: Product[] = [];
  try {
    cachedProducts = JSON.parse(cachedProductsStr);
    if (Array.isArray(cachedProducts)) {
      const originalLen = cachedProducts.length;
      cachedProducts = cachedProducts.filter(p => p && !LEGACY_FAKE_PRODUCT_IDS.includes(p.id));
      if (cachedProducts.length !== originalLen) {
        localStorage.setItem('morbido_products', JSON.stringify(cachedProducts));
      }
    } else {
      cachedProducts = INITIAL_PRODUCTS;
    }
  } catch (e) {
    cachedProducts = INITIAL_PRODUCTS;
  }

  let cachedMeta: CacheMetadata | null = null;
  try {
    cachedMeta = cachedMetaStr ? JSON.parse(cachedMetaStr) : null;
  } catch (_) {}

  const activeMeta: CacheMetadata = {
    version: cachedMeta?.version || PRODUCT_CACHE_VERSION,
    updatedAt: cachedMeta?.updatedAt || nowString,
    sizeKb: calculateSizeKb(cachedProducts),
    productCount: cachedProducts.length,
    source: 'cache'
  };

  return { products: cachedProducts, metadata: activeMeta };
}

/**
 * Saves products to the cache and updates the metadata.
 */
export function saveProductsToCache(products: Product[]): CacheMetadata {
  const cleanProducts = products.filter(p => p && !LEGACY_FAKE_PRODUCT_IDS.includes(p.id));
  const nowString = new Date().toLocaleString('ar-EG');
  const size = calculateSizeKb(cleanProducts);
  
  const meta: CacheMetadata = {
    version: PRODUCT_CACHE_VERSION,
    updatedAt: nowString,
    sizeKb: size,
    productCount: cleanProducts.length,
    source: 'cache'
  };

  try {
    localStorage.setItem('morbido_products', JSON.stringify(cleanProducts));
    localStorage.setItem('morbido_cache_metadata', JSON.stringify(meta));
  } catch (e) {
    console.warn('تجاوز الحجم المسموح للذاكرة المحلية LocalStorage عند حفظ المنتجات، تم الحفظ في ذاكرة الصفحة الحالية:', e);
  }

  return meta;
}

/**
 * Clears the products cache completely and resets to INITIAL_PRODUCTS,
 * but returns the reset array.
 */
export function forceResetCache(): { products: Product[]; metadata: CacheMetadata } {
  localStorage.removeItem('morbido_products');
  localStorage.removeItem('morbido_cache_metadata');
  return getProductsWithCache();
}
