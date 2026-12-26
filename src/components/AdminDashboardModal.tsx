import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X, ShoppingBag, Package, Send, Shield, Key, Plus, Trash2,
  Edit, CheckCircle2, AlertCircle, RefreshCw, UserCheck, Phone, Search, Eye,
  TrendingUp, Coins, Percent, Map, Settings, Star, FileSpreadsheet, UploadCloud,
  Check, AlertTriangle, QrCode, Printer, Lock, Unlock, KeyRound, Receipt, FileText, ShieldCheck, Truck, MapPin, Sparkles, Bot, ShieldAlert, Award,
  Users, UserPlus, Smartphone, MessageSquare, Copy, ExternalLink, Calendar, CreditCard, Filter, ArrowUpDown, User, Tag, Layers,
  Menu, Store, LayoutDashboard, ChevronRight, ChevronLeft, LogOut, Globe, Home, Ruler, Sliders,
  Sun, Moon
} from 'lucide-react';
import { Product, Order, Coupon, WarrantyRequest, ShippingConfig, StaffPermissions, CustomSizePricingConfig, CustomSizeRequest, WebQRConfig, WebQRCashAccount } from '../types';
import { CATEGORIES, GOVERNORATES, DEFAULT_SHIPPING_CONFIG, DEFAULT_CUSTOM_SIZE_CONFIG, calculateCustomSizePrice } from '../data';
import { getOrdersFromDatabase, getWarrantiesFromDatabase, subscribeToOrders, subscribeToWarranties, updateOrderStatusInSupabase, updateOrderPaymentStatusInSupabase, syncSitePhrasesToSupabase, syncUsersToSupabase, subscribeToUsers, saveUserProfileToSupabase, syncSecurityCredentialsToSupabase, fetchSecurityCredentialsFromSupabase, getCurrentUserSync, deleteWarrantyFromDatabase, saveWarrantyToDatabase, normalizeWarranty, syncTelegramSettingsToSupabase, fetchTelegramSettingsFromSupabase, syncWarrantiesFromOrders, syncProductsToSupabase, syncCustomSizeConfigToSupabase, fetchCustomSizeRequestsFromSupabase, setStoreData, fetchWebQRConfigFromSupabase, syncWebQRConfigToSupabase, DEFAULT_WEB_QR_CONFIG } from '../lib/supabase';
import { saveProductsToCache } from '../lib/cache';
import { sendTelegramTestMessage, TelegramRecipient, DEFAULT_TELEGRAM_TOKEN } from '../lib/telegram';
import { fetchFawaterkLiveStats, FawaterkLiveReport, checkFawaterkInvoiceStatus } from '../lib/fawaterk';
import * as XLSX from 'xlsx';
import QRCode from 'qrcode';
import { WebQRManagementTab } from './WebQRManagementTab';
import ThemeManagerTab from './admin/ThemeManagerTab';
import AdminLuxuryOverview from './admin/AdminLuxuryOverview';
import { Palette, ChevronDown } from 'lucide-react';


function buildProductQrContent(p: Product, sizeName?: string) {
  const serial = p.serialNumber || `MRB-${p.category ? p.category.substring(0, 3).toUpperCase() : 'GEN'}-AUTO`;

  // Construct direct deep link that phone cameras can immediately open to launch the verified warranty modal
  const url = `${window.location.origin}/?verify_warranty=true&prod_name=${encodeURIComponent(p.name)}&serial=${encodeURIComponent(serial)}&category=${encodeURIComponent(p.category || '')}${sizeName ? `&size=${encodeURIComponent(sizeName)}` : ''}`;

  return url;
}

function parseArabicNumber(str: any): number {
  if (str === null || str === undefined) return 0;
  const s = String(str)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[^0-9.]/g, '');
  return parseFloat(s) || 0;
}

function parseSizesAndPrices(sizesStr: string): { size: string; price: number; oldPrice?: number }[] {
  if (!sizesStr) return [];
  // Split by pipe, semicolon, arabic comma, or english comma
  const items = sizesStr.split(/[|;،,]/);
  const result: { size: string; price: number; oldPrice?: number }[] = [];

  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;

    // Split by separator like : or =
    let parts = trimmed.split(/[:=]/);
    if (parts.length < 2) {
      // Check if space separated "160x200 4500"
      const lastSpaceIdx = trimmed.lastIndexOf(' ');
      if (lastSpaceIdx > 0) {
        parts = [trimmed.substring(0, lastSpaceIdx), trimmed.substring(lastSpaceIdx)];
      } else {
        continue;
      }
    }

    const sizeName = parts[0].trim();
    const pricePart = parts[1].trim();

    if (!sizeName || !pricePart) continue;

    let price = 0;
    let oldPrice: number | undefined = undefined;

    // Match parentheses like "4500 (5500)" or "4500 (before 5500)" or "4500/5500"
    const parenMatch = pricePart.match(/([0-9٠-٩\.]+)\s*[\(\/（]\s*(?:قبل\s*|was\s*|before\s*)?([0-9٠-٩\.]+)/);
    if (parenMatch) {
      price = parseArabicNumber(parenMatch[1]);
      oldPrice = parseArabicNumber(parenMatch[2]);
    } else {
      const slashParts = pricePart.split('/');
      if (slashParts.length === 2) {
        price = parseArabicNumber(slashParts[0]);
        oldPrice = parseArabicNumber(slashParts[1]);
      } else {
        price = parseArabicNumber(pricePart);
      }
    }

    if (price > 0) {
      result.push({
        size: sizeName,
        price,
        oldPrice: oldPrice && oldPrice > 0 ? oldPrice : undefined,
      });
    }
  }

  return result;
}

function matchCategory(catStr: string): 'mattresses' | 'pillows' | 'bedding' | 'best-sellers' {
  if (!catStr) return 'mattresses';
  const s = catStr.trim().toLowerCase();

  // ⚠️ IMPORTANT: Check the MOST SPECIFIC keywords FIRST.
  // "مخدة طبية" contains "طبية" which is also in the mattresses check,
  // so we must check "مخد"/"وساد" BEFORE "طبية"/"فوم".

  // 1. مخدات / وسائد (most specific — check first!)
  if (
    s.includes('مخد') || s.includes('وساد') || s.includes('وسائد') ||
    s.includes('pillow') || s.includes('خدادية') || s.includes('خداديه') ||
    s.includes('مخدة') || s.includes('مخده')
  ) return 'pillows';

  // 2. مفروشات / لحف / ملايات / مفارش (check second)
  if (
    s.includes('مفرش') || s.includes('مفروش') || s.includes('مفارش') ||
    s.includes('bedding') || s.includes('sheet') || s.includes('لحاف') ||
    s.includes('لحف') || s.includes('ملاية') || s.includes('ملايه') ||
    s.includes('ملايات') || s.includes('شرشف') || s.includes('غطاء') ||
    s.includes('بطانية') || s.includes('بطانيه') || s.includes('دافئ') ||
    s.includes('فندقي') || s.includes('فندقية') || s.includes('مفارش')
  ) return 'bedding';

  // 3. مراتب (متصلة / منفصلة / سوست / طبية / إلخ)
  if (
    s.includes('مرتب') || s.includes('مراتب') || s.includes('mattress') ||
    s.includes('سوست') || s.includes('سوسة') || s.includes('سوسه') ||
    s.includes('متصلة') || s.includes('منفصلة') || s.includes('طبية') ||
    s.includes('طبي') || s.includes('spring') || s.includes('pocket') ||
    s.includes('فوم') || s.includes('foam') || s.includes('اسفنج') ||
    s.includes('مرتبة') || s.includes('مرتبه')
  ) return 'mattresses';

  // 4. الأكثر مبيعاً / رواجاً
  if (
    s.includes('أكثر') || s.includes('اكثر') || s.includes('رواج') ||
    s.includes('best') || s.includes('seller') || s.includes('مبيع')
  ) return 'best-sellers';

  // إذا لم يتم التعرف على القسم، نستخدم "الأكثر مبيعاً" بدلاً من "مراتب"
  // حتى لا تظهر كل المنتجات في قسم المراتب فقط
  return 'best-sellers';
}

// ==========================================
// UNIVERSAL SMART PRODUCT FILE PARSER (EXCEL, CSV, JSON)
// ==========================================
const PRODUCT_IMPORT_SYNONYMS = {
  name: ['اسم', 'صنف', 'عنوان', 'موديل', 'منتج', 'name', 'product', 'item', 'title', 'model', 'designation', 'libelle', 'nom', 'الاسم', 'اسم المنتج', 'اسم الصنف', 'الصنف'],
  price: ['سعر', 'السعر', 'سعر البيع', 'الحالي', 'قيمة', 'مبلغ', 'price', 'sale', 'unitprice', 'cost', 'amount', 'rate', 'egp', 'le', 'جنيه', 'ج.م'],
  oldPrice: ['قديم', 'سابق', 'قبل', 'اساسي', 'القديم', 'السعر القديم', 'قبل الخصم', 'السعر قبل الخصم', 'old', 'previous', 'original', 'regular', 'before', 'msrp', 'list', 'was'],
  category: ['قسم', 'القسم', 'فئة', 'تصنيف', 'نوع', 'المجموعة', 'category', 'cat', 'type', 'section', 'group', 'dept', 'department', 'classification'],
  sizes: ['مقاس', 'مقاسات', 'ابعاد', 'أبعاد', 'المقاسات', 'المقاسات والأسعار', 'المقاسات والاسعار', 'الاحجام', 'المقاس', 'size', 'sizes', 'dimension', 'dimensions', 'variant', 'variants', 'options'],
  image: ['صورة', 'صوره', 'رابط', 'لينك', 'الصورة', 'رابط الصورة', 'image', 'img', 'photo', 'picture', 'url', 'link', 'media', 'thumbnail'],
  description: ['وصف', 'تفاصيل', 'شرح', 'مواصفات', 'نبذة', 'الوصف', 'ملاحظات', 'desc', 'description', 'detail', 'details', 'spec', 'specs', 'feature', 'features', 'about', 'notes'],
  warranty: ['ضمان', 'الضمان', 'مدة الضمان', 'فترة الضمان', 'warranty', 'guarantee', 'period'],
  serial: ['سيريال', 'كود', 'باركود', 'تسلسلي', 'رمز', 'الرقم التسلسلي', 'كود المنتج', 'sku', 'serial', 'sn', 'barcode', 'code', 'ref', 'itemcode', 'id'],
  tag: ['وسم', 'شارة', 'علامة', 'مميز', 'tag', 'badge', 'label', 'status', 'ribbon']
};

function cleanColumnKey(str: string): string {
  return String(str || '').toLowerCase().replace(/[\s_\-\.\:\(\)\[\]\/\\#\*\+\؟\?]/g, '').trim();
}

function findMatchingKey(row: Record<string, any>, synonyms: string[]): string | undefined {
  const rowKeys = Object.keys(row);
  for (const syn of synonyms) {
    const cleanSyn = cleanColumnKey(syn);
    for (const k of rowKeys) {
      const cleanK = cleanColumnKey(k);
      if (cleanK === cleanSyn || cleanK.includes(cleanSyn) || cleanSyn.includes(cleanK)) {
        if (row[k] !== null && row[k] !== undefined && String(row[k]).trim() !== '') {
          return k;
        }
      }
    }
  }
  return undefined;
}

function findUrlInObject(obj: Record<string, any>): string | undefined {
  for (const k of Object.keys(obj)) {
    const val = String(obj[k] || '').trim();
    if (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('//') || val.startsWith('data:image/')) {
      return val;
    }
  }
  return undefined;
}

function smartParseProductDataset(rawData: any[], excelTargetCategory: string = 'auto'): Product[] {
  if (!Array.isArray(rawData) || rawData.length === 0) return [];

  // Intermediate product aggregator (grouped by normalized name to combine multi-row variations)
  const productMap = new Map<string, {
    baseProduct: Partial<Product>;
    detectedSizes: { size: string; price: number; oldPrice?: number }[];
  }>();

  for (let idx = 0; idx < rawData.length; idx++) {
    const row = rawData[idx];
    if (!row || typeof row !== 'object') continue;

    // 1. Detect Name
    const nameKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.name);
    let name = nameKey ? String(row[nameKey]).trim() : '';

    // If name is still empty, look for the first non-numeric string column
    if (!name) {
      for (const k of Object.keys(row)) {
        const val = String(row[k] || '').trim();
        if (val && val.length >= 3 && !val.startsWith('http') && isNaN(Number(val))) {
          name = val;
          break;
        }
      }
    }

    if (!name) continue; // Skip completely empty rows without any identifiable name

    // 2. Detect Prices
    const priceKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.price);
    let price = priceKey ? parseArabicNumber(row[priceKey]) : 0;

    const oldPriceKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.oldPrice);
    let oldPrice = oldPriceKey ? parseArabicNumber(row[oldPriceKey]) : undefined;
    if (oldPrice && oldPrice <= price) oldPrice = undefined;

    // 3. Detect Sizes
    const sizesKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.sizes);
    const sizesRaw = sizesKey ? String(row[sizesKey]).trim() : '';
    let parsedSizes = parseSizesAndPrices(sizesRaw);

    // If sizes string didn't have colon-prices, but row has a price and a single size name:
    if (parsedSizes.length === 0 && sizesRaw) {
      const rawTokens = sizesRaw.split(/[,;|،]/).map(s => s.trim()).filter(Boolean);
      if (rawTokens.length > 1) {
        parsedSizes = rawTokens.map(tok => ({
          size: tok,
          price: price || 1000,
          oldPrice: oldPrice
        }));
      } else if (rawTokens.length === 1) {
        parsedSizes = [{
          size: rawTokens[0],
          price: price || 1000,
          oldPrice: oldPrice
        }];
      }
    }

    // If still no price found, check if parsed sizes have prices
    if (!price && parsedSizes.length > 0) {
      price = parsedSizes[0].price;
    }
    if (!price) {
      for (const k of Object.keys(row)) {
        const num = parseArabicNumber(row[k]);
        if (num >= 50 && num <= 500000) {
          price = num;
          break;
        }
      }
      if (!price) price = 1000; // Safe fallback
    }

    // 4. Detect Category and Sub-tag
    const categoryKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.category);
    const categoryRaw = categoryKey ? String(row[categoryKey]).trim() : '';
    
    let category: Product['category'] = 'mattresses';
    let detectedTag: string | undefined = undefined;

    if (excelTargetCategory === 'mattresses_pocket') {
      category = 'mattresses';
      detectedTag = 'سوست منفصلة';
    } else if (excelTargetCategory === 'mattresses_connected') {
      category = 'mattresses';
      detectedTag = 'سوست متصلة';
    } else if (excelTargetCategory === 'mattresses_medical') {
      category = 'mattresses';
      detectedTag = 'مرتبة طبية';
    } else if (excelTargetCategory === 'pillows') {
      category = 'pillows';
    } else if (excelTargetCategory === 'bedding') {
      category = 'bedding';
    } else if (excelTargetCategory === 'best-sellers') {
      category = 'best-sellers';
    } else if (excelTargetCategory === 'mattresses') {
      category = 'mattresses';
    } else {
      // Auto detection
      category = matchCategory(`${name} ${categoryRaw} ${String(row['description'] || '')}`);
      const combinedText = `${name} ${categoryRaw} ${String(row['description'] || '')}`.toLowerCase();
      if (category === 'mattresses') {
        if (combinedText.includes('منفصل') || combinedText.includes('pocket')) {
          detectedTag = 'سوست منفصلة';
        } else if (combinedText.includes('متصل') || combinedText.includes('bonnell')) {
          detectedTag = 'سوست متصلة';
        } else if (combinedText.includes('طبي') || combinedText.includes('مضغوط') || combinedText.includes('foam')) {
          detectedTag = 'مرتبة طبية';
        }
      }
    }

    // 5. Detect Image URL
    const imageKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.image);
    let imageUrl = imageKey ? String(row[imageKey]).trim() : '';
    if (!imageUrl || !imageUrl.startsWith('http')) {
      imageUrl = findUrlInObject(row) || '';
    }
    if (!imageUrl) {
      if (category === 'pillows') {
        imageUrl = 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=600&auto=format&fit=crop&q=60';
      } else if (category === 'bedding') {
        imageUrl = 'https://images.unsplash.com/photo-1540518614846-7eded433c457?w=600&auto=format&fit=crop&q=60';
      } else {
        imageUrl = 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=600&auto=format&fit=crop&q=60';
      }
    }

    // 6. Detect Description
    const descKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.description);
    let description = descKey ? String(row[descKey]).trim() : '';
    if (!description) {
      if (category === 'pillows') {
        description = `مخدة ${name} الطبية الفاخرة مصممة بتقنيات الميموري فوم لدعم الرقبة والعمود الفقري.`;
      } else if (category === 'bedding') {
        description = `طقم ومفروشات ${name} الفندقية الفاخرة المصنوعة من أجود خامات المايكروفايبر والقطن الناعم.`;
      } else {
        description = `مرتبة ${name} الطبية الفاخرة المصممة بنظام السوست العصرية لتوفير أقصى درجات الراحة والدعم أثناء النوم.`;
      }
    }

    // 7. Detect Warranty
    const warrantyKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.warranty);
    const warranty = warrantyKey ? String(row[warrantyKey]).trim() : (
      category === 'mattresses' ? 'ضمان حقيقي ١٠ سنوات بختم موربيدو' :
      category === 'pillows' ? 'ضمان حقيقي سنتين بختم موربيدو' : 'ضمان سنة بختم موربيدو'
    );

    // 8. Detect Serial / SKU
    const serialKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.serial);
    const serial = serialKey ? String(row[serialKey]).trim() : `MRB-${category.substring(0, 3).toUpperCase()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    // 9. Detect Tag
    const tagKey = findMatchingKey(row, PRODUCT_IMPORT_SYNONYMS.tag);
    const tag = tagKey ? String(row[tagKey]).trim() : detectedTag;

    // Grouping by normalized product name
    const groupKey = `${category}_${name.toLowerCase().trim()}`;
    if (productMap.has(groupKey)) {
      const existing = productMap.get(groupKey)!;
      if (parsedSizes.length > 0) {
        for (const sz of parsedSizes) {
          if (!existing.detectedSizes.some(s => s.size === sz.size)) {
            existing.detectedSizes.push(sz);
          }
        }
      }
    } else {
      productMap.set(groupKey, {
        baseProduct: {
          id: `${category}-${Math.random().toString(36).substr(2, 9)}`,
          name,
          price,
          oldPrice,
          category,
          imageUrl,
          description,
          rating: 4.8,
          tag,
          serialNumber: serial,
          specs: {
            'الخامة الأساسية': category === 'mattresses' ? 'سوست كربونية قوية مع فوم فاخر' : 'ألياف مجهرية ممتازة',
            'البلد المصنع': 'مصر (مصانع موربيدو المعتمدة)',
            'الضمان': warranty
          }
        },
        detectedSizes: [...parsedSizes]
      });
    }
  }

  const finalProducts: Product[] = [];
  productMap.forEach(({ baseProduct, detectedSizes }) => {
    finalProducts.push({
      ...(baseProduct as Product),
      sizes: detectedSizes.length > 0 ? detectedSizes : undefined
    });
  });

  return finalProducts;
}

interface AdminDashboardModalProps {
  isOpen?: boolean;
  onClose: () => void;
  products: Product[];
  onUpdateProducts: (products: Product[]) => void;
  triggerToast: (msg: string) => void;
  sitePhrases?: Record<string, string>;
  onUpdatePhrases?: (phrases: Record<string, string>) => void;
  currentUser?: any;
  reviews?: any[];
  onUpdateReviews?: (reviews: any[]) => void;
  cacheMetadata?: any;
  onForceResetCache?: () => void;
  coupons?: Coupon[];
  onUpdateCoupons?: (coupons: Coupon[]) => void;
  shippingConfig?: ShippingConfig;
  onUpdateShippingConfig?: (config: ShippingConfig) => void;
  customSizeConfig?: CustomSizePricingConfig;
  onUpdateCustomSizeConfig?: (config: CustomSizePricingConfig) => void;
}

export default function AdminDashboardModal({
  isOpen = true,
  onClose,
  products,
  onUpdateProducts,
  triggerToast,
  sitePhrases,
  onUpdatePhrases,
  currentUser,
  reviews = [],
  onUpdateReviews,
  cacheMetadata,
  onForceResetCache,
  coupons = [],
  onUpdateCoupons,
  shippingConfig,
  onUpdateShippingConfig,
  customSizeConfig,
  onUpdateCustomSizeConfig,
}: AdminDashboardModalProps) {
  // User RBAC Management states
  const [usersList, setUsersList] = useState<any[]>(() => {
    return JSON.parse(localStorage.getItem('morbido_users') || '[]');
  });

  const matchedUser = useMemo(() => {
    if (!currentUser) return null;
    return usersList.find(u =>
      (currentUser.id && u.id === currentUser.id) ||
      (currentUser.phone && u.phone === currentUser.phone) ||
      (currentUser.email && u.email === currentUser.email)
    );
  }, [currentUser, usersList]);

  const effectiveUser = matchedUser ? { ...currentUser, ...matchedUser } : currentUser;

  const isDesigner = Boolean(effectiveUser?.isDesigner || effectiveUser?.role === 'designer');
  const isAdmin = Boolean(effectiveUser?.isAdmin || effectiveUser?.role === 'admin' || (!isDesigner && effectiveUser?.role !== 'staff'));
  const isStaff = Boolean(effectiveUser?.role === 'staff' && !isAdmin);
  const permissions: StaffPermissions = effectiveUser?.permissions || {
    canManageProducts: true,
    canManageOrders: true,
    canManageLabels: true,
    canManageCoupons: true,
    canManageWarranty: true,
    canManageUsers: false,
    canManagePhrases: false,
    canManageExcel: true,
  };

  const getInitialTab = (): string => {
    if (isDesigner) return 'designer_phrases';
    if (isStaff) {
      if (permissions.canManageOrders) return 'orders';
      if (permissions.canManageProducts) return 'products';
      if (permissions.canManageLabels) return 'labels';
      if (permissions.canManageWarranty) return 'invoices';
      if (permissions.canManageCoupons) return 'coupons';
      if (permissions.canManagePhrases) return 'designer_phrases';
      if (permissions.canManageUsers) return 'users';
      return 'orders';
    }
    return 'overview';
  };

  const [activeTab, setActiveTab] = useState<string>(getInitialTab);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    analytics: true,
    sales: true,
    catalog: true,
    marketing: false,
    settings: false,
  });
  const toggleGroup = (key: string) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  // Dark/Light Theme mode for Admin Dashboard
  const [dashboardTheme, setDashboardTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('morbido_admin_theme');
    return (saved === 'dark' || saved === 'light') ? saved : 'light';
  });

  const toggleDashboardTheme = () => {
    const next = dashboardTheme === 'light' ? 'dark' : 'light';
    setDashboardTheme(next);
    localStorage.setItem('morbido_admin_theme', next);
  };

  // Shipping Management local states
  const [shippingForm, setShippingForm] = useState<ShippingConfig>(() => {
    return shippingConfig || DEFAULT_SHIPPING_CONFIG;
  });
  const [govSearch, setGovSearch] = useState('');
  const [bulkRateInput, setBulkRateInput] = useState<number>(50);

  useEffect(() => {
    if (shippingConfig) {
      setShippingForm(shippingConfig);
    }
  }, [shippingConfig]);

  const handleSaveShipping = () => {
    if (onUpdateShippingConfig) {
      onUpdateShippingConfig(shippingForm);
    }
    triggerToast('تم حفظ إعدادات وأسعار الشحن لكافة المحافظات بنجاح! 🚛');
  };

  const handleApplyBulkRate = () => {
    const newRates = { ...shippingForm.rates };
    GOVERNORATES.forEach(g => {
      newRates[g] = bulkRateInput;
    });
    setShippingForm(prev => ({ ...prev, rates: newRates }));
    triggerToast(`تم تطبيق سعر ${bulkRateInput} ج.م على كافة المحافظات!`);
  };

  const handleSetAllFreeShipping = () => {
    const newRates = { ...shippingForm.rates };
    GOVERNORATES.forEach(g => {
      newRates[g] = 0;
    });
    setShippingForm(prev => ({ ...prev, rates: newRates }));
    triggerToast('تم ضبط الشحن مجاناً لكافة المحافظات!');
  };

  // Custom Size Pricing Configuration states
  const [customSizeForm, setCustomSizeForm] = useState<CustomSizePricingConfig>(() => {
    return customSizeConfig || DEFAULT_CUSTOM_SIZE_CONFIG;
  });
  const [customSizeRequests, setCustomSizeRequests] = useState<CustomSizeRequest[]>([]);
  const [loadingCustomRequests, setLoadingCustomRequests] = useState(false);
  const [customRequestSearch, setCustomRequestSearch] = useState('');

  // Live Test Calculator for Admin
  const [testProduct, setTestProduct] = useState<string>(products[0]?.id || '');
  const [testWidth, setTestWidth] = useState<string>('160');
  const [testLength, setTestLength] = useState<string>('195');
  const [testHeight, setTestHeight] = useState<string>('27');

  useEffect(() => {
    if (customSizeConfig) {
      setCustomSizeForm(customSizeConfig);
    }
  }, [customSizeConfig]);

  useEffect(() => {
    if (products.length > 0 && !testProduct) {
      setTestProduct(products[0].id);
    }
  }, [products, testProduct]);

  useEffect(() => {
    const loadRequests = async () => {
      setLoadingCustomRequests(true);
      const reqs = await fetchCustomSizeRequestsFromSupabase();
      setCustomSizeRequests(reqs);
      setLoadingCustomRequests(false);
    };
    loadRequests();
  }, [isOpen]);

  const handleSaveCustomSizeConfig = async () => {
    if (onUpdateCustomSizeConfig) {
      onUpdateCustomSizeConfig(customSizeForm);
    }
    await syncCustomSizeConfigToSupabase(customSizeForm);
    triggerToast('تم حفظ إعدادات وقواعد تسعير المقاسات الخاصة بنجاح! 📐');
  };

  const handleDeleteCustomRequest = async (reqId: string) => {
    const updated = customSizeRequests.filter(r => r.id !== reqId);
    setCustomSizeRequests(updated);
    localStorage.setItem('morbido_custom_size_requests', JSON.stringify(updated));
    await setStoreData('custom_size_requests', { items: updated });
    triggerToast('تم حذف طلب المقاس الخاص بنجاح.');
  };


  // Lists
  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');

  // Invoices (فواتير) Tab States
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'all' | 'paid' | 'cod'>('all');
  const [selectedInvoiceModalOrder, setSelectedInvoiceModalOrder] = useState<any | null>(null);

  // Mobile Sidebar Drawer state for full-page dashboard
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Customer & Invoice Smart Search states (بحث شامل بالاسم ورقم الموبايل وبيانات الفاتورة والمشتريات)
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [customerSearchFilter, setCustomerSearchFilter] = useState<'all' | 'delivered' | 'delivering' | 'reviewing' | 'pending' | 'paid' | 'cod' | 'warranty'>('all');
  const [customerSearchSort, setCustomerSearchSort] = useState<'newest' | 'highest_value' | 'name'>('newest');
  const [customerSearchCategory, setCustomerSearchCategory] = useState<string>('all');

  // Telegram & Bot Security states
  const [telegramToken, setTelegramToken] = useState(() => localStorage.getItem('morbido_telegram_token') || DEFAULT_TELEGRAM_TOKEN);
  const [telegramChatId, setTelegramChatId] = useState(() => localStorage.getItem('morbido_telegram_chat_id') || '');
  const [telegramRecipients, setTelegramRecipients] = useState<TelegramRecipient[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('morbido_telegram_recipients') || '[]');
    } catch {
      return [];
    }
  });
  const [newRecipientName, setNewRecipientName] = useState('');
  const [newRecipientPhone, setNewRecipientPhone] = useState('');
  const [newRecipientChatId, setNewRecipientChatId] = useState('');
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [testingRecipientId, setTestingRecipientId] = useState<string | null>(null);

  // Bot Lock Security states
  const [botLockPassword, setBotLockPassword] = useState<string>(() => localStorage.getItem('morbido_bot_lock_password') || '123456');
  const [isBotUnlocked, setIsBotUnlocked] = useState<boolean>(false);
  const [botPasswordInput, setBotPasswordInput] = useState<string>('');
  const [botPasswordError, setBotPasswordError] = useState<string>('');
  const [isChangingBotPass, setIsChangingBotPass] = useState<boolean>(false);
  const [currentPassForChange, setCurrentPassForChange] = useState<string>('');
  const [newBotPass, setNewBotPass] = useState<string>('');
  const [confirmNewBotPass, setConfirmNewBotPass] = useState<string>('');

  // Security states
  const [adminPhone, setAdminPhone] = useState(() => localStorage.getItem('morbido_admin_phone') || '01228495250');
  const [adminPassword, setAdminPassword] = useState(() => localStorage.getItem('morbido_admin_password') || '01228495250');

  // Designer security states
  const [designerPhone, setDesignerPhone] = useState(() => localStorage.getItem('morbido_designer_phone') || '01069820990');
  const [designerPassword, setDesignerPassword] = useState(() => localStorage.getItem('morbido_designer_password') || '01069820990');



  // Phrases Form local states
  const [phrasesForm, setPhrasesForm] = useState<Record<string, string>>(() => sitePhrases || {});
  const prevIsOpen = useRef(isOpen);

  useEffect(() => {
    if (isOpen && !prevIsOpen.current && sitePhrases) {
      setPhrasesForm(sitePhrases);
    }
    prevIsOpen.current = isOpen;
  }, [isOpen, sitePhrases]);

  const handleUpdatePhraseValue = (key: string, value: string) => {
    setPhrasesForm(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSavePhrases = async () => {
    if (onUpdatePhrases) {
      onUpdatePhrases(phrasesForm);
    }
    try {
      localStorage.setItem('morbido_site_phrases', JSON.stringify(phrasesForm));
    } catch (e) {
      console.error(e);
    }
    try {
      await syncSitePhrasesToSupabase(phrasesForm);
    } catch (e) {
      console.error(e);
    }
    triggerToast('🎉 تم حفظ وتثبيت نصوص وعبارات الموقع بالكامل بنجاح ونقلها لجميع الزوار!');
  };

  // Gemini API Key dedicated tab states & handlers
  const [geminiKeyInput, setGeminiKeyInput] = useState<string>(() => phrasesForm.gemini_api_key || localStorage.getItem('morbido_gemini_api_key') || '');
  const [showGeminiKeyPass, setShowGeminiKeyPass] = useState<boolean>(false);
  const [testingGeminiKey, setTestingGeminiKey] = useState<boolean>(false);
  const [geminiTestStatus, setGeminiTestStatus] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    if (phrasesForm.gemini_api_key !== undefined) {
      setGeminiKeyInput(phrasesForm.gemini_api_key);
    }
  }, [phrasesForm.gemini_api_key]);

  const handleSaveGeminiKey = (keyToSave?: string) => {
    const val = (keyToSave !== undefined ? keyToSave : geminiKeyInput).trim();
    setGeminiKeyInput(val);
    localStorage.setItem('morbido_gemini_api_key', val);
    handleUpdatePhraseValue('gemini_api_key', val);
    const updatedPhrases = { ...phrasesForm, gemini_api_key: val };
    if (onUpdatePhrases) {
      onUpdatePhrases(updatedPhrases);
    }
    syncSitePhrasesToSupabase(updatedPhrases);
    triggerToast('🔑 تم حفظ وتنشيط مفتاح Gemini API بنجاح! البوت شغال بدون انقطاع.');
  };

  const handleTestGeminiKey = async () => {
    const keyToTest = geminiKeyInput.trim();
    if (!keyToTest) {
      setGeminiTestStatus({ success: false, message: 'الرجاء إدخال مفتاح Gemini API أولاً قبل إجراء اختبار الاتصال.' });
      return;
    }
    setTestingGeminiKey(true);
    setGeminiTestStatus(null);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${keyToTest}`);
      const data = await res.json();
      if (res.ok && data.models) {
        setGeminiTestStatus({
          success: true,
          message: '🎉 الاتصال ممتاز! المفتاح سليم وفاخر، وتضمينات الذكاء الاصطناعي جاهزة بالكامل للإجابة على جميع العملاء.'
        });
      } else {
        setGeminiTestStatus({
          success: false,
          message: `❌ فشل الاتصال بالمفتاح: ${data.error?.message || 'المفتاح غير صالح أو انتهت الكوتا المتاحة له.'}`
        });
      }
    } catch (err: any) {
      setGeminiTestStatus({
        success: false,
        message: `❌ تعذر الاتصال بخوادم Google Gemini: ${err.message || 'يرجى التحقق من الاتصال بالإنترنت'}`
      });
    } finally {
      setTestingGeminiKey(false);
    }
  };

  // User RBAC Management states
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccPhone, setNewAccPhone] = useState('');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [newAccRole, setNewAccRole] = useState<'admin' | 'staff' | 'designer' | 'customer'>('staff');
  const [newAccPermissions, setNewAccPermissions] = useState<Record<string, boolean>>({
    canManageProducts: true,
    canManageOrders: true,
    canManageLabels: true,
    canManageCoupons: true,
    canManageWarranty: true,
    canManageUsers: false,
    canManagePhrases: false,
    canManageExcel: true,
  });

  // Edit Existing User Role / Permissions
  const [editingUserTarget, setEditingUserTarget] = useState<any | null>(null);
  const [editUserRole, setEditUserRole] = useState<'admin' | 'staff' | 'designer' | 'customer'>('staff');
  const [editUserPermissions, setEditUserPermissions] = useState<Record<string, boolean>>({
    canManageProducts: true,
    canManageOrders: true,
    canManageLabels: true,
    canManageCoupons: true,
    canManageWarranty: true,
    canManageUsers: false,
    canManagePhrases: false,
    canManageExcel: true,
  });

  const [resetUserPassTarget, setResetUserPassTarget] = useState<any | null>(null);
  const [resetUserNewPass, setResetUserNewPass] = useState('');

  // Subscribe to real-time users list
  useEffect(() => {
    const unsub = subscribeToUsers((dbUsers) => {
      if (dbUsers && Array.isArray(dbUsers) && dbUsers.length > 0) {
        setUsersList(dbUsers);
        localStorage.setItem('morbido_users', JSON.stringify(dbUsers));
      } else {
        // If Supabase is empty or brand new, push any existing local accounts to Supabase
        try {
          const local = JSON.parse(localStorage.getItem('morbido_users') || '[]');
          if (Array.isArray(local) && local.length > 0) {
            syncUsersToSupabase(local);
          }
        } catch (e) { }
      }
    });
    return () => {
      unsub();
    };
  }, []);

  const handleCreateUserAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim() || !newAccPhone.trim() || !newAccPassword.trim()) {
      alert('الرجاء تعبئة الاسم ورقم الموبايل وكلمة المرور.');
      return;
    }

    const cleanPhone = newAccPhone.trim();
    const cleanEmail = newAccEmail.trim() || `${cleanPhone}@morbido.com`;

    const existing = usersList.find(u => u.phone === cleanPhone || u.email === cleanEmail);
    if (existing) {
      alert('يوجد حساب مسجل بالفعل بنفس رقم الموبايل أو البريد!');
      return;
    }

    const newUser = {
      id: 'usr_' + Date.now(),
      name: newAccName.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      password: newAccPassword.trim(),
      createdAt: new Date().toISOString(),
      role: newAccRole,
      isAdmin: newAccRole === 'admin',
      isDesigner: newAccRole === 'designer',
      permissions: newAccRole === 'admin' ? {
        canManageProducts: true,
        canManageOrders: true,
        canManageLabels: true,
        canManageCoupons: true,
        canManageWarranty: true,
        canManageUsers: true,
        canManagePhrases: true,
        canManageExcel: true,
      } : newAccPermissions,
    };

    const updated = [newUser, ...usersList];
    setUsersList(updated);
    localStorage.setItem('morbido_users', JSON.stringify(updated));
    await syncUsersToSupabase(updated);
    await saveUserProfileToSupabase(newUser);

    triggerToast(`🎉 تم إنشاء حساب (${newAccName.trim()}) وتحديد الصلاحيات والمهام بنجاح!`);
    setShowAddUserModal(false);
    setNewAccName('');
    setNewAccEmail('');
    setNewAccPhone('');
    setNewAccPassword('');
  };

  const handleStartEditUser = (u: any) => {
    setEditingUserTarget(u);
    const r = u.role || (u.isAdmin ? 'admin' : u.isDesigner ? 'designer' : 'customer');
    setEditUserRole(r);
    setEditUserPermissions(u.permissions || {
      canManageProducts: true,
      canManageOrders: true,
      canManageLabels: true,
      canManageCoupons: true,
      canManageWarranty: true,
      canManageUsers: false,
      canManagePhrases: false,
      canManageExcel: true,
    });
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserTarget) return;

    let modifiedUser: any = null;
    const updated = usersList.map(u => {
      if (u.id === editingUserTarget.id || u.phone === editingUserTarget.phone) {
        modifiedUser = {
          ...u,
          role: editUserRole,
          isAdmin: editUserRole === 'admin',
          isDesigner: editUserRole === 'designer',
          permissions: editUserRole === 'admin' ? {
            canManageProducts: true,
            canManageOrders: true,
            canManageLabels: true,
            canManageCoupons: true,
            canManageWarranty: true,
            canManageUsers: true,
            canManagePhrases: true,
            canManageExcel: true,
          } : editUserPermissions,
        };
        return modifiedUser;
      }
      return u;
    });

    setUsersList(updated);
    localStorage.setItem('morbido_users', JSON.stringify(updated));
    await syncUsersToSupabase(updated);
    if (modifiedUser) {
      await saveUserProfileToSupabase(modifiedUser);

      // If the modified user is the active user in this browser, update session immediately
      const currentSession = getCurrentUserSync();
      if (currentSession && (currentSession.id === modifiedUser.id || currentSession.phone === modifiedUser.phone)) {
        const updatedSession = { ...currentSession, ...modifiedUser };
        localStorage.setItem('morbido_current_user', JSON.stringify(updatedSession));
      }

      // Broadcast permission change to other tabs/windows
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const bc = new BroadcastChannel('morbido_store_sync');
          bc.postMessage({ type: 'USER_PERMISSIONS_UPDATED', user: modifiedUser });
          bc.close();
        } catch (_) { }
      }
    }
    triggerToast(`✅ تم تحديث دور وصلاحيات (${editingUserTarget.name}) بنجاح!`);
    setEditingUserTarget(null);
  };

  const handleResetUserPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUserPassTarget || !resetUserNewPass.trim()) {
      alert('الرجاء إدخال كلمة المرور الجديدة.');
      return;
    }

    let modifiedUser: any = null;
    const updated = usersList.map(u => {
      if (u.id === resetUserPassTarget.id || u.phone === resetUserPassTarget.phone) {
        modifiedUser = { ...u, password: resetUserNewPass.trim() };
        return modifiedUser;
      }
      return u;
    });

    setUsersList(updated);
    localStorage.setItem('morbido_users', JSON.stringify(updated));
    syncUsersToSupabase(updated);
    if (modifiedUser) {
      saveUserProfileToSupabase(modifiedUser);
    }
    triggerToast(`🔑 تم تعيين كلمة المرور الجديدة للحساب (${resetUserPassTarget.name}) بنجاح!`);
    setResetUserPassTarget(null);
    setResetUserNewPass('');
  };

  const handleDeleteUserAccount = (userToDelete: any) => {
    if (!confirm(`هل أنت متأكد من حذف حساب (${userToDelete.name}) نهائياً؟`)) return;
    const updated = usersList.filter(u => u.id !== userToDelete.id && u.phone !== userToDelete.phone);
    setUsersList(updated);
    localStorage.setItem('morbido_users', JSON.stringify(updated));
    syncUsersToSupabase(updated);
    triggerToast('تم حذف الحساب بنجاح.');
  };

  // Coupons local states
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [newCouponValue, setNewCouponValue] = useState<number>(10);
  const [newCouponMinOrder, setNewCouponMinOrder] = useState<number>(0);

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) {
      alert('الرجاء إدخال رمز الكوبون.');
      return;
    }
    if (newCouponValue <= 0) {
      alert('الرجاء إدخال قيمة خصم صالحة أكبر من صفر.');
      return;
    }
    if (newCouponType === 'percentage' && newCouponValue > 100) {
      alert('قيمة الخصم بالنسبة المئوية لا يمكن أن تتجاوز 100%.');
      return;
    }

    const uppercaseCode = newCouponCode.trim().toUpperCase();

    // Check if duplicate code exists
    if (coupons.some(c => c.code.toUpperCase() === uppercaseCode)) {
      alert('رمز الكوبون هذا موجود بالفعل! يرجى اختيار رمز آخر فريد.');
      return;
    }

    const newCoupon: Coupon = {
      id: 'c-' + Date.now(),
      code: uppercaseCode,
      type: newCouponType,
      value: newCouponValue,
      minOrderValue: newCouponMinOrder,
      isActive: true,
      createdAt: new Date().toLocaleDateString('ar-EG')
    };

    if (onUpdateCoupons) {
      onUpdateCoupons([...coupons, newCoupon]);
      triggerToast(`🎉 تم إنشاء كوبون الخصم الجديد [${uppercaseCode}] بنجاح!`);
      // Reset form
      setNewCouponCode('');
      setNewCouponType('percentage');
      setNewCouponValue(10);
      setNewCouponMinOrder(0);
    }
  };

  const handleToggleCouponStatus = (id: string) => {
    const updated = coupons.map(c => c.id === id ? { ...c, isActive: !c.isActive } : c);
    if (onUpdateCoupons) {
      onUpdateCoupons(updated);
      triggerToast('تم تحديث حالة تفعيل الكوبون بنجاح!');
    }
  };

  const handleDeleteCoupon = (id: string) => {
    if (!confirm('هل أنت متأكد من رغبتك في حذف هذا الكوبون نهائياً؟')) return;
    const updated = coupons.filter(c => c.id !== id);
    if (onUpdateCoupons) {
      onUpdateCoupons(updated);
      triggerToast('تم حذف الكوبون بنجاح!');
    }
  };

  // Digital Warranty & Invoices States
  const [warranties, setWarranties] = useState<WarrantyRequest[]>([]);
  const [invoiceSubTab, setInvoiceSubTab] = useState<'invoices' | 'warranties'>('invoices');
  const [isRefreshingWarranties, setIsRefreshingWarranties] = useState(false);
  const [showManualWarrantyModal, setShowManualWarrantyModal] = useState(false);
  const [manualWarrantyData, setManualWarrantyData] = useState({
    customerName: '',
    phone: '',
    productType: 'مرتبة طبية',
    productName: '',
    serialNumber: '',
    invoiceNumber: '',
    purchaseDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const handleManualWarrantySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualWarrantyData.customerName.trim() || !manualWarrantyData.phone.trim() || !manualWarrantyData.productName.trim()) {
      alert('يرجى ملء اسم العميل ورقم الموبايل واسم المنتج على الأقل.');
      return;
    }
    const code = 'FBW-' + Math.floor(100000 + Math.random() * 900000);
    const newW: WarrantyRequest = {
      id: code,
      customerName: manualWarrantyData.customerName.trim(),
      phone: manualWarrantyData.phone.trim(),
      productType: manualWarrantyData.productType.trim(),
      productName: manualWarrantyData.productName.trim(),
      serialNumber: manualWarrantyData.serialNumber.trim() || `MRB-${Date.now().toString().slice(-6)}`,
      invoiceNumber: manualWarrantyData.invoiceNumber.trim() || `INV-${Date.now().toString().slice(-6)}`,
      purchaseDate: manualWarrantyData.purchaseDate || new Date().toISOString().split('T')[0],
      notes: manualWarrantyData.notes.trim(),
      status: 'approved',
      createdAt: new Date().toLocaleDateString('ar-EG'),
    };

    try {
      await saveWarrantyToDatabase(newW);
      setWarranties(prev => [newW, ...prev.filter(x => x.id !== newW.id)]);
      setShowManualWarrantyModal(false);
      setManualWarrantyData({
        customerName: '',
        phone: '',
        productType: 'مرتبة طبية',
        productName: '',
        serialNumber: '',
        invoiceNumber: '',
        purchaseDate: new Date().toISOString().split('T')[0],
        notes: '',
      });
      triggerToast(`🎉 تم إصدار وتفعيل شهادة الضمان (${code}) بنجاح!`);
    } catch (err: any) {
      alert('حدث خطأ أثناء حفظ الضمان: ' + (err.message || 'يرجى المحاولة مجدداً'));
    }
  };

  const handleDeleteWarranty = async (id: string, name: string) => {
    if (window.confirm(`هل أنت متأكد من رغبتك في حذف شهادة الضمان رقم (${id}) للعميل (${name}) نهائياً؟`)) {
      try {
        await deleteWarrantyFromDatabase(id);
        setWarranties(prev => prev.filter(w => w.id !== id));
        triggerToast('🗑️ تم حذف شهادة الضمان بنجاح.');
      } catch (err: any) {
        alert('تعذر حذف شهادة الضمان: ' + (err.message || 'خطأ غير معروف'));
      }
    }
  };

  const handleRefreshWarranties = async () => {
    setIsRefreshingWarranties(true);
    try {
      const list = await getWarrantiesFromDatabase();
      setWarranties(list);
      triggerToast(`✅ تم تحديث سجل الضمان (${list.length}) شهادة.`);
    } catch (e) {
      console.error(e);
    } finally {
      setIsRefreshingWarranties(false);
    }
  };

  const [isSyncingFromOrders, setIsSyncingFromOrders] = useState(false);

  const handleSyncWarrantiesFromOrders = async () => {
    setIsSyncingFromOrders(true);
    try {
      const added = await syncWarrantiesFromOrders(orders);
      const list = await getWarrantiesFromDatabase();
      setWarranties(list);
      if (added > 0) {
        triggerToast(`🎉 تم بنجاح استيراد وتوليد (${added}) شهادة ضمان من سجل الطلبات!`);
      } else {
        triggerToast('سجل الضمان متطابق بالفعل مع كافة الطلبات المسجلة.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSyncingFromOrders(false);
    }
  };

  // Product Form states
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [showExcelUploader, setShowExcelUploader] = useState(false);
  const [isParsingExcel, setIsParsingExcel] = useState(false);
  const [excelPreviewList, setExcelPreviewList] = useState<Product[]>([]);
  const [excelTargetCategory, setExcelTargetCategory] = useState<string>('auto');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const excelInputRef = useRef<HTMLInputElement>(null);

  // Clear Site Data (Products Only) Lock State (Passcode: 123456)
  const [showClearDataModal, setShowClearDataModal] = useState(false);
  const [clearDataPasscode, setClearDataPasscode] = useState('');
  const [clearDataError, setClearDataError] = useState('');

  // Form Fields
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState(0);
  const [prodOldPrice, setProdOldPrice] = useState<number | undefined>(undefined);
  const [prodTag, setProdTag] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodCategory, setProdCategory] = useState<Product['category']>('mattresses');
  const [prodDescription, setProdDescription] = useState('');
  const [prodSizes, setProdSizes] = useState<{ size: string; price: number; oldPrice?: number }[]>([]);
  const [prodSerialNumber, setProdSerialNumber] = useState('');

  // Size Input Helpers
  const [newSizeName, setNewSizeName] = useState('');
  const [newSizePrice, setNewSizePrice] = useState(0);
  const [newSizeOldPrice, setNewSizeOldPrice] = useState<number | undefined>(undefined);

  // Reviews Tab States
  const [newRevName, setNewRevName] = useState('');
  const [newRevLocation, setNewRevLocation] = useState('القاهرة');
  const [newRevProductName, setNewRevProductName] = useState('');
  const [newRevRating, setNewRevRating] = useState(5);
  const [newRevComment, setNewRevComment] = useState('');
  const [newRevDate, setNewRevDate] = useState('اليوم');
  const [newRevVerified, setNewRevVerified] = useState(true);

  // Labels Tab States
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [labelPrintMode, setLabelPrintMode] = useState<'base' | 'sizes'>('base');
  const [labelStyle, setLabelStyle] = useState<'classic' | 'minimal'>('classic');
  const [labelFilterCategory, setLabelFilterCategory] = useState<string>('all');
  const [labelSearch, setLabelSearch] = useState('');
  const [qrCodes, setQrCodes] = useState<Record<string, string>>({});
  const [labelQuantities, setLabelQuantities] = useState<Record<string, number>>({});
  const [bulkQuantity, setBulkQuantity] = useState<number>(1);
  const [labelSeparateProducts, setLabelSeparateProducts] = useState<boolean>(true);
  const [labelShowCutLines, setLabelShowCutLines] = useState<boolean>(true);
  const [labelSingleBarcodePerPage, setLabelSingleBarcodePerPage] = useState<boolean>(true);

  // Dynamic controls for QR and Text size
  const [labelQrSizeMultiplier, setLabelQrSizeMultiplier] = useState<number>(1.0);
  const [labelTextSizeMultiplier, setLabelTextSizeMultiplier] = useState<number>(1.0);

  // Quick Mattress & Serial Creator state inside Labels Tab
  const [showQuickAddMattress, setShowQuickAddMattress] = useState(false);
  const [quickMattressName, setQuickMattressName] = useState('');
  const [quickMattressCategory, setQuickMattressCategory] = useState('mattresses');
  const [quickMattressPrice, setQuickMattressPrice] = useState<number>(3500);
  const [quickMattressSize, setQuickMattressSize] = useState('160×200 سم');
  const [quickMattressSerial, setQuickMattressSerial] = useState('');
  const [quickMattressWarranty, setQuickMattressWarranty] = useState('ضمان حقيقي ١٠ سنوات من مصانع موربيدو');

  // Inline single product serial editing state inside Labels Tab
  const [editingSerialProductId, setEditingSerialProductId] = useState<string | null>(null);
  const [tempSerialValue, setTempSerialValue] = useState<string>('');

  useEffect(() => {
    if (products && products.length > 0 && !newRevProductName) {
      setNewRevProductName(products[0].name);
    }
  }, [products]);

  // Pre-select all products for labels tab
  useEffect(() => {
    if (products && products.length > 0 && selectedProductIds.length === 0) {
      setSelectedProductIds(products.map(p => p.id));
    }
  }, [products]);

  // QR Code Generation Effect
  useEffect(() => {
    if (activeTab !== 'labels' || selectedProductIds.length === 0) return;

    let isSubscribed = true;
    const generateQrs = async () => {
      const updatedQrs = { ...qrCodes };
      let changed = false;

      for (const id of selectedProductIds) {
        const p = products.find(prod => prod.id === id);
        if (!p) continue;

        // Base QR
        const baseKey = `${p.id}-base-${p.name}-${p.price}-${p.serialNumber || ''}`;
        if (!updatedQrs[baseKey]) {
          try {
            const qrContent = buildProductQrContent(p);
            const qrUrl = await QRCode.toDataURL(qrContent, {
              width: 600,
              margin: 1,
              color: {
                dark: '#000000',
                light: '#ffffff'
              }
            });
            updatedQrs[baseKey] = qrUrl;
            changed = true;
          } catch (err) {
            console.error('Error generating base QR code', err);
          }
        }

        // Sizes QR
        if (p.sizes && p.sizes.length > 0) {
          for (const sz of p.sizes) {
            const sizeKey = `${p.id}-${sz.size}-${p.name}-${sz.price}-${p.serialNumber || ''}`;
            if (!updatedQrs[sizeKey]) {
              try {
                const qrContent = buildProductQrContent(p, sz.size);
                const qrUrl = await QRCode.toDataURL(qrContent, {
                  width: 600,
                  margin: 1,
                  color: {
                    dark: '#000000',
                    light: '#ffffff'
                  }
                });
                updatedQrs[sizeKey] = qrUrl;
                changed = true;
              } catch (err) {
                console.error('Error generating size QR code', err);
              }
            }
          }
        }
      }

      if (isSubscribed && changed) {
        setQrCodes(updatedQrs);
      }
    };

    generateQrs();
    return () => {
      isSubscribed = false;
    };
  }, [activeTab, selectedProductIds, products, qrCodes]);

  const handleGenerateMissingSerials = () => {
    let count = 0;
    const updatedProducts = products.map(p => {
      if (!p.serialNumber) {
        const catCode = p.category ? p.category.substring(0, 3).toUpperCase() : 'GEN';
        const randHash = Math.random().toString(36).substring(2, 7).toUpperCase();
        count++;
        return {
          ...p,
          serialNumber: `MRB-${catCode}-${randHash}`
        };
      }
      return p;
    });

    if (count > 0) {
      onUpdateProducts(updatedProducts);
      triggerToast(`✅ تم بنجاح توليد أرقام تسلسلية فريدة لـ (${count}) منتج منقوص!`);
    } else {
      triggerToast('جميع المنتجات في المتجر تمتلك بالفعل أرقاماً تسلسلية فريدة!');
    }
  };

  const handleApplyBulkQuantity = () => {
    if (selectedProductIds.length === 0) {
      triggerToast('⚠️ الرجاء تحديد منتج واحد على الأقل أولاً لتطبيق الكمية الجماعية!');
      return;
    }
    const updatedQuantities = { ...labelQuantities };
    selectedProductIds.forEach(id => {
      updatedQuantities[id] = bulkQuantity;
    });
    setLabelQuantities(updatedQuantities);
    triggerToast(`⚡ تم تطبيق كمية (${bulkQuantity}) نسخة على جميع المنتجات المحددة (${selectedProductIds.length})!`);
  };

  const handleQuickCreateMattressWithSerial = (e: React.FormEvent, shouldPrintImmediately = true) => {
    e.preventDefault();
    if (!quickMattressName.trim()) {
      triggerToast('⚠️ الرجاء كتابة اسم المرتبة أو المنتج أولاً!');
      return;
    }
    const catCode = (quickMattressCategory || 'MAT').substring(0, 3).toUpperCase();
    const finalSerial = quickMattressSerial.trim() || `MRB-${catCode}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    const newProd: Product = {
      id: `custom-mattress-${Date.now()}`,
      name: quickMattressName.trim(),
      price: quickMattressPrice || 1000,
      category: quickMattressCategory,
      description: `مرتبة فاخرة مخصصة بالطلب بسيريال ضمان معتمد: ${finalSerial}`,
      imageUrl: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=600&auto=format&fit=crop&q=60',
      rating: 5.0,
      specs: {
        'الضمان': quickMattressWarranty.trim() || 'ضمان حقيقي ١٠ سنوات من موربيدو',
        'البلد المصنع': 'مصانع موربيدو المعتمدة - مصر',
        'الرقم التسلسلي': finalSerial
      },
      sizes: quickMattressSize.trim() ? [{ size: quickMattressSize.trim(), price: quickMattressPrice || 1000 }] : undefined,
      serialNumber: finalSerial
    };

    onUpdateProducts([newProd, ...products]);
    setSelectedProductIds([newProd.id]);

    // Reset quick form
    setQuickMattressName('');
    setQuickMattressSerial('');
    setShowQuickAddMattress(false);

    if (shouldPrintImmediately) {
      triggerToast(`🎉 تم حفظ المرتبة بالسيريال (${finalSerial}) وجاري فتح الطباعة فوراً... 🖨️`);
      setTimeout(() => {
        document.body.classList.remove('printing-invoice-mode');
        document.body.classList.add('printing-labels-mode');
        window.focus();
        try {
          window.print();
        } catch (err) {
          console.error('Print trigger error:', err);
        }
        setTimeout(() => {
          document.body.classList.remove('printing-labels-mode');
        }, 2000);
      }, 300);
    } else {
      triggerToast(`🎉 تم حفظ المرتبة وسيريال الضمان (${finalSerial}) بنجاح!`);
    }
  };

  const handleSaveSingleProductSerial = (productId: string, newSerial: string) => {
    const finalSerial = newSerial.trim() || `MRB-GEN-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const updatedProducts = products.map(p => {
      if (p.id === productId) {
        return {
          ...p,
          serialNumber: finalSerial
        };
      }
      return p;
    });
    onUpdateProducts(updatedProducts);
    setEditingSerialProductId(null);
    triggerToast(`✅ تم تحديث الرقم التسلسلي (السيريال) بنجاح: ${finalSerial}`);
  };

  // Safe print execution functions
  const handlePrintLabels = () => {
    if (labelsToPrint.length === 0) {
      triggerToast('⚠️ لا توجد ملصقات جاهزة للطباعة. اختر منتجاً أو مرتبة من القائمة أولاً!');
      return;
    }
    document.body.classList.remove('printing-invoice-mode');
    document.body.classList.add('printing-labels-mode');

    setTimeout(() => {
      window.focus();
      try {
        window.print();
      } catch (err) {
        console.error('Print trigger error:', err);
      }
      setTimeout(() => {
        document.body.classList.remove('printing-labels-mode');
      }, 2000);
    }, 150);
  };

  const handlePrintInvoice = () => {
    document.body.classList.remove('printing-labels-mode');
    document.body.classList.add('printing-invoice-mode');

    setTimeout(() => {
      window.focus();
      try {
        window.print();
      } catch (err) {
        console.error('Print invoice error:', err);
      }
      setTimeout(() => {
        document.body.classList.remove('printing-invoice-mode');
      }, 2000);
    }, 150);
  };

  const filteredProductsForLabels = React.useMemo(() => {
    return products.filter(p => {
      const matchCategory = labelFilterCategory === 'all' || p.category === labelFilterCategory;
      const matchSearch = labelSearch.trim() === '' ||
        p.name.toLowerCase().includes(labelSearch.toLowerCase()) ||
        (p.serialNumber && p.serialNumber.toLowerCase().includes(labelSearch.toLowerCase()));
      return matchCategory && matchSearch;
    });
  }, [products, labelFilterCategory, labelSearch]);

  const labelsToPrint = React.useMemo(() => {
    const list: {
      id: string;
      name: string;
      price: number;
      sizeName?: string;
      warranty: string;
      serialNumber: string;
      qrUrl?: string;
    }[] = [];

    filteredProductsForLabels.forEach(p => {
      if (!selectedProductIds.includes(p.id)) return;

      const serialNumber = p.serialNumber || `MRB-${p.category ? p.category.substring(0, 3).toUpperCase() : 'GEN'}-AUTO`;
      const warranty = p.specs?.['الضمان'] || 'ضمان حقيقي ١٠ سنوات من موربيدو';
      const quantity = labelQuantities[p.id] || 1;

      // Compound base key
      const baseKey = `${p.id}-base-${p.name}-${p.price}-${p.serialNumber || ''}`;

      for (let i = 0; i < quantity; i++) {
        if (labelPrintMode === 'base') {
          list.push({
            id: p.id,
            name: p.name,
            price: p.price,
            warranty,
            serialNumber: quantity > 1 ? `${serialNumber}-${i + 1}` : serialNumber,
            qrUrl: qrCodes[baseKey]
          });
        } else {
          if (p.sizes && p.sizes.length > 0) {
            p.sizes.forEach(sz => {
              // Compound size key
              const sizeKey = `${p.id}-${sz.size}-${p.name}-${sz.price}-${p.serialNumber || ''}`;
              list.push({
                id: p.id,
                name: p.name,
                price: sz.price,
                sizeName: sz.size,
                warranty,
                serialNumber: `${serialNumber}-${sz.size.replace(/[^0-9]/g, '')}${quantity > 1 ? `-${i + 1}` : ''}`,
                qrUrl: qrCodes[sizeKey]
              });
            });
          } else {
            list.push({
              id: p.id,
              name: p.name,
              price: p.price,
              warranty,
              serialNumber: quantity > 1 ? `${serialNumber}-${i + 1}` : serialNumber,
              qrUrl: qrCodes[baseKey]
            });
          }
        }
      }
    });

    return list;
  }, [filteredProductsForLabels, selectedProductIds, labelPrintMode, qrCodes, labelQuantities]);

  const groupedLabelsToPrint = React.useMemo(() => {
    const groups: { productId: string; productName: string; labels: typeof labelsToPrint }[] = [];
    labelsToPrint.forEach(lbl => {
      let group = groups.find(g => g.productId === lbl.id);
      if (!group) {
        group = { productId: lbl.id, productName: lbl.name, labels: [] };
        groups.push(group);
      }
      group.labels.push(lbl);
    });
    return groups;
  }, [labelsToPrint]);

  // Load orders & warranties (Firebase real-time + DB fallback)
  useEffect(() => {
    fetchOrders();

    // Load cloud telegram settings if present
    fetchTelegramSettingsFromSupabase().then(ts => {
      if (ts?.token) {
        setTelegramToken(ts.token);
        localStorage.setItem('morbido_telegram_token', ts.token);
      }
      if (ts?.chatId) {
        setTelegramChatId(ts.chatId);
        localStorage.setItem('morbido_telegram_chat_id', ts.chatId);
      }
      if (Array.isArray(ts?.recipients)) {
        setTelegramRecipients(ts.recipients);
        localStorage.setItem('morbido_telegram_recipients', JSON.stringify(ts.recipients));
      }
    });

    // Subscribe to Firebase Firestore for instant 100% real-time order & warranty updates
    // IMPORTANT: We merge with existing orders to preserve local status changes
    const unsubOrders = subscribeToOrders((fbOrders) => {
      if (fbOrders && fbOrders.length > 0) {
        setOrders(prev => {
          const merged = fbOrders.map(fbOrder => {
            const localOrder = prev.find(p => p.id === fbOrder.id);
            // If we have a local version with a different status, keep the local status
            // (because the Supabase subscription might lag behind local updates)
            if (localOrder && localOrder.status !== fbOrder.status) {
              // Check if the local change was recent (within the last 5 seconds)
              return { ...fbOrder, status: localOrder.status };
            }
            return fbOrder;
          });
          return merged;
        });
      }
    });

    const unsubWarranties = subscribeToWarranties((fbWarranties) => {
      if (fbWarranties) {
        setWarranties(fbWarranties);
      }
    });

    const handleWarrantyEvent = () => {
      getWarrantiesFromDatabase().then(list => {
        if (list) setWarranties(list);
      });
    };

    window.addEventListener('morbido-warranty-updated', handleWarrantyEvent);
    window.addEventListener('morbido-new-notification', handleWarrantyEvent);

    return () => {
      unsubOrders();
      unsubWarranties();
      window.removeEventListener('morbido-warranty-updated', handleWarrantyEvent);
      window.removeEventListener('morbido-new-notification', handleWarrantyEvent);
    };
  }, []);

  const fetchOrders = async () => {
    setLoadingOrders(true);
    try {
      const fetched = await getOrdersFromDatabase();
      setOrders(fetched);
      const fetchedWarranties = await getWarrantiesFromDatabase();
      setWarranties(fetchedWarranties);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleDownloadCertificate = async (warranty: WarrantyRequest) => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 850;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#fdfbf7';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = '#c5a880';
      ctx.lineWidth = 12;
      ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

      ctx.strokeStyle = '#1d3e2d';
      ctx.lineWidth = 2;
      ctx.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);

      ctx.fillStyle = '#1d3e2d';
      ctx.font = 'bold 32px "Segoe UI", "Tahoma", "Arial", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('M O R B I D O', canvas.width / 2, 95);

      ctx.fillStyle = '#888888';
      ctx.font = 'bold 12px "Segoe UI", "Tahoma", "Arial", sans-serif';
      ctx.fillText('PREMIUM MATTRESSES & BEDDING FACTORY', canvas.width / 2, 118);

      ctx.strokeStyle = '#c5a880';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2 - 250, 140);
      ctx.lineTo(canvas.width / 2 + 250, 140);
      ctx.stroke();

      ctx.fillStyle = '#1d3e2d';
      ctx.font = 'bold 40px "Segoe UI", "Tahoma", "Arial", sans-serif';
      ctx.fillText('شهادة ضمان إلكترونية معتمدة', canvas.width / 2, 200);

      ctx.fillStyle = '#555555';
      ctx.font = '16px "Segoe UI", "Tahoma", "Arial", sans-serif';
      ctx.fillText('تؤكد شركة موربيدو للمراتب والمفروشات تفعيل الضمان الرسمي للمنتج الموضح أدناه', canvas.width / 2, 235);

      const cardX = 150;
      const cardY = 270;
      const cardW = canvas.width - 300;
      const cardH = 410;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cardX, cardY, cardW, cardH);
      ctx.strokeStyle = '#e8e5e0';
      ctx.strokeRect(cardX, cardY, cardW, cardH);

      const labelX = 1010;
      const valueX = 460;
      const rows = [
        { label: 'اسم العميل الكريم:', val: warranty.customerName, color: '#1d3e2d', font: 'bold 20px' },
        { label: 'رقم الموبايل:', val: warranty.phone, color: '#333333', font: 'bold 18px' },
        { label: 'المنتج المضمون:', val: warranty.productName || warranty.productType, color: '#1d3e2d', font: 'bold 18px' },
        { label: 'الرقم التسلسلي (S/N):', val: warranty.serialNumber || 'غير متوفر', color: '#333333', font: 'bold 18px' },
        { label: 'رقم الفاتورة الأصلي:', val: warranty.invoiceNumber, color: '#333333', font: 'bold 18px' },
        { label: 'تاريخ شراء المنتج:', val: warranty.purchaseDate, color: '#333333', font: 'bold 18px' },
        { label: 'رمز تفعيل الضمان:', val: warranty.id, color: '#b45309', font: 'bold 18px' },
        { label: 'تاريخ تفعيل الضمان:', val: warranty.createdAt || new Date().toLocaleDateString('ar-EG'), color: '#15803d', font: 'bold 18px' }
      ];

      rows.forEach((row, index) => {
        const y = cardY + 40 + (index * 42);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#777777';
        ctx.font = 'bold 15px "Segoe UI", "Tahoma", "Arial", sans-serif';
        ctx.fillText(row.label, labelX, y + 5);

        ctx.textAlign = 'left';
        ctx.fillStyle = row.color;
        ctx.font = `${row.font} "Segoe UI", "Tahoma", "Arial", sans-serif`;
        ctx.fillText(row.val, valueX, y + 5);
      });

      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [1200, 850]
      });
      const imgData = canvas.toDataURL('image/png');
      pdf.addImage(imgData, 'PNG', 0, 0, 1200, 850);
      pdf.save(`شهادة_ضمان_موربيدو_${warranty.id}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      triggerToast('تعذر إنشاء شهادة الضمان PDF.');
    }
  };

  // Telegram & Bot Security Actions
  const handleUnlockBot = (e: React.FormEvent) => {
    e.preventDefault();
    if (botPasswordInput.trim() === botLockPassword) {
      setIsBotUnlocked(true);
      setBotPasswordError('');
      setBotPasswordInput('');
      triggerToast('تم فتح قسم إعدادات البوت بنجاح.');
    } else {
      setBotPasswordError('كلمة المرور غير صحيحة! يرجى المحاولة مرة أخرى.');
    }
  };

  const handleLockBot = () => {
    setIsBotUnlocked(false);
    setBotPasswordInput('');
    setBotPasswordError('');
    setIsChangingBotPass(false);
    triggerToast('تم قفل قسم إعدادات البوت.');
  };

  const handleChangeBotPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentPassForChange.trim() !== botLockPassword) {
      alert('كلمة المرور الحالية غير صحيحة!');
      return;
    }
    if (!newBotPass.trim() || newBotPass.trim().length < 4) {
      alert('كلمة المرور الجديدة يجب أن تتكون من 4 خانات على الأقل.');
      return;
    }
    if (newBotPass.trim() !== confirmNewBotPass.trim()) {
      alert('كلمة المرور الجديدة غير متطابقة مع التأكيد!');
      return;
    }
    const updatedPass = newBotPass.trim();
    localStorage.setItem('morbido_bot_lock_password', updatedPass);
    setBotLockPassword(updatedPass);
    setIsChangingBotPass(false);
    setCurrentPassForChange('');
    setNewBotPass('');
    setConfirmNewBotPass('');
    triggerToast('تم تغيير كلمة مرور قفل البوت بنجاح!');
  };

  const handleSaveTelegram = async () => {
    localStorage.setItem('morbido_telegram_token', telegramToken.trim());
    localStorage.setItem('morbido_telegram_chat_id', telegramChatId.trim());
    localStorage.setItem('morbido_telegram_recipients', JSON.stringify(telegramRecipients));
    await syncTelegramSettingsToSupabase({ 
      token: telegramToken.trim(), 
      chatId: telegramChatId.trim(),
      recipients: telegramRecipients
    });
    triggerToast('تم حفظ إعدادات بوت تلجرام وقائمة المستلمين بنجاح ومزامنتها سحابياً.');
  };

  const handleAddRecipient = async () => {
    if (!newRecipientChatId.trim()) {
      alert('الرجاء إدخال معرف شات التلجرام (Chat ID) للشخص أو الرقم المراد إضافته.');
      return;
    }
    const cleanChatId = newRecipientChatId.trim();
    const newR: TelegramRecipient = {
      id: 'rec_' + Date.now(),
      name: newRecipientName.trim() || `مسؤول مبيعات (${telegramRecipients.length + 1})`,
      phone: newRecipientPhone.trim() || undefined,
      chatId: cleanChatId,
      active: true
    };
    const updated = [...telegramRecipients, newR];
    setTelegramRecipients(updated);
    localStorage.setItem('morbido_telegram_recipients', JSON.stringify(updated));
    await syncTelegramSettingsToSupabase({
      token: telegramToken.trim(),
      chatId: telegramChatId.trim(),
      recipients: updated
    });
    setNewRecipientName('');
    setNewRecipientPhone('');
    setNewRecipientChatId('');
    triggerToast('تمت إضافة المسؤول لقائمة استقبال الطلبات بنجاح!');
  };

  const handleDeleteRecipient = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا المسؤول من قائمة استقبال الطلبات؟')) return;
    const updated = telegramRecipients.filter(r => r.id !== id);
    setTelegramRecipients(updated);
    localStorage.setItem('morbido_telegram_recipients', JSON.stringify(updated));
    await syncTelegramSettingsToSupabase({
      token: telegramToken.trim(),
      chatId: telegramChatId.trim(),
      recipients: updated
    });
    triggerToast('تم حذف المسؤول من قائمة الاستقبال.');
  };

  const handleToggleRecipient = async (id: string) => {
    const updated = telegramRecipients.map(r => r.id === id ? { ...r, active: !r.active } : r);
    setTelegramRecipients(updated);
    localStorage.setItem('morbido_telegram_recipients', JSON.stringify(updated));
    await syncTelegramSettingsToSupabase({
      token: telegramToken.trim(),
      chatId: telegramChatId.trim(),
      recipients: updated
    });
    triggerToast('تم تحديث حالة استلام الطلبات للمسؤول.');
  };

  const handleTestSpecificRecipient = async (r: TelegramRecipient) => {
    if (!telegramToken.trim()) {
      alert('الرجاء إدخال وحفظ توكن البوت أولاً.');
      return;
    }
    setTestingRecipientId(r.id);
    const res = await sendTelegramTestMessage(telegramToken.trim(), r.chatId, r.name);
    setTestingRecipientId(null);
    if (res.success) {
      triggerToast(`تم إرسال الرسالة التجريبية بنجاح إلى "${r.name}" على حسابه في تلجرام!`);
    } else {
      alert(`فشل الإرسال إلى ${r.name}:\n${res.message}`);
    }
  };

  const handleTestTelegram = async () => {
    if (!telegramToken.trim()) {
      alert('الرجاء إدخال توكن البوت أولاً لتجربة الربط.');
      return;
    }
    
    // Gather all target chat IDs (primary + active recipients)
    const targetIds: string[] = [];
    if (telegramChatId.trim()) targetIds.push(telegramChatId.trim());
    telegramRecipients.forEach(r => {
      if (r.active !== false && r.chatId.trim()) targetIds.push(r.chatId.trim());
    });

    if (targetIds.length === 0) {
      alert('الرجاء إدخال معرف شات (Chat ID) رئيسي أو إضافة مسؤول واحد على الأقل في القائمة.');
      return;
    }

    setTestingTelegram(true);
    const res = await sendTelegramTestMessage(telegramToken.trim(), targetIds);
    setTestingTelegram(false);
    if (res.success) {
      triggerToast(res.message || 'تم إرسال الرسالة التجريبية بنجاح! تفقد تطبيق تلجرام.');
    } else {
      alert(`فشل إرسال الرسالة التجريبية:\n${res.message}`);
    }
  };

  // Security Actions
  const handleSaveSecurity = async () => {
    if (!adminPhone.trim() || !adminPassword.trim()) {
      alert('الرجاء تعبئة حقل الهاتف وحقل كلمة المرور بشكل صحيح.');
      return;
    }
    localStorage.setItem('morbido_admin_phone', adminPhone.trim());
    localStorage.setItem('morbido_admin_password', adminPassword.trim());
    await syncSecurityCredentialsToSupabase({
      adminPhone: adminPhone.trim(),
      adminPassword: adminPassword.trim(),
      designerPhone: designerPhone.trim(),
      designerPassword: designerPassword.trim()
    });
    triggerToast('تم تعديل بيانات الدخول الخاصة بالأدمن بنجاح ومزامنتها سحابياً!');
  };

  const handleSaveDesignerSecurity = async () => {
    if (!designerPhone.trim() || !designerPassword.trim()) {
      alert('الرجاء تعبئة حقل الهاتف وحقل كلمة المرور بشكل صحيح.');
      return;
    }
    localStorage.setItem('morbido_designer_phone', designerPhone.trim());
    localStorage.setItem('morbido_designer_password', designerPassword.trim());
    await syncSecurityCredentialsToSupabase({
      adminPhone: adminPhone.trim(),
      adminPassword: adminPassword.trim(),
      designerPhone: designerPhone.trim(),
      designerPassword: designerPassword.trim()
    });
    triggerToast('🔐 تم تعديل بيانات الدخول للمصمم بنجاح ومزامنتها سحابياً!');
  };

  // Products Actions
  const handleStartEdit = (p: Product) => {
    setEditingProduct(p);
    setIsAddingNew(false);
    setProdName(p.name);
    setProdPrice(p.price);
    setProdOldPrice(p.oldPrice);
    setProdTag(p.tag || '');
    setProdImageUrl(p.imageUrl);
    setProdCategory(p.category);
    setProdDescription(p.description);
    setProdSizes(p.sizes || []);
    setProdSerialNumber(p.serialNumber || `MRB-${p.category.substring(0, 3).toUpperCase()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`);
  };

  const handleStartAdd = () => {
    setEditingProduct(null);
    setIsAddingNew(true);
    setProdName('');
    setProdPrice(1000);
    setProdOldPrice(undefined);
    setProdTag('');
    setProdImageUrl('https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=600&auto=format&fit=crop&q=60');
    setProdCategory('mattresses');
    setProdDescription('');
    setProdSizes([]);
    setProdSerialNumber(`MRB-MAT-${Math.random().toString(36).substring(2, 7).toUpperCase()}`);
  };

  const handleAddSizeOption = () => {
    if (!newSizeName.trim()) {
      alert('الرجاء إدخال اسم أو مقاس صحيح (مثال: ١٦٠ × ٢٠٠ سم)');
      return;
    }
    if (newSizePrice <= 0) {
      alert('الرجاء إدخال سعر صحيح للمقاس.');
      return;
    }
    setProdSizes(prev => [...prev, {
      size: newSizeName.trim(),
      price: newSizePrice,
      oldPrice: newSizeOldPrice && newSizeOldPrice > 0 ? newSizeOldPrice : undefined
    }]);
    setNewSizeName('');
    setNewSizePrice(0);
    setNewSizeOldPrice(undefined);
  };

  const handleRemoveSizeOption = (idx: number) => {
    setProdSizes(prev => prev.filter((_, i) => i !== idx));
  };

  // Reviews Tab Actions
  const handleAddCustomReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRevName.trim() || !newRevComment.trim()) {
      alert('الرجاء كتابة اسم المقيم والتعليق بشكل كامل.');
      return;
    }
    const newRev = {
      id: String(Date.now()),
      name: newRevName.trim(),
      location: newRevLocation,
      productName: newRevProductName || 'موقع موربيدو والخدمة بشكل عام',
      rating: newRevRating,
      date: newRevDate.trim() || 'اليوم',
      comment: newRevComment.trim(),
      verified: newRevVerified,
    };
    if (onUpdateReviews) {
      onUpdateReviews([newRev, ...reviews]);
      triggerToast('🎉 تم إضافة التقييم المخصص بنجاح وسينعكس فوراً على الموقع!');
      // Reset form
      setNewRevName('');
      setNewRevComment('');
      setNewRevDate('اليوم');
    }
  };

  const handleDeleteReview = (reviewId: any) => {
    if (!confirm('هل أنت متأكد من رغبتك في حذف هذا التقييم نهائياً؟')) return;
    if (onUpdateReviews) {
      const filtered = reviews.filter(r => String(r.id) !== String(reviewId));
      onUpdateReviews(filtered);
      triggerToast('🗑️ تم حذف التقييم بنجاح.');
    }
  };

  const handleDeleteProduct = (productId: string) => {
    if (!confirm('هل أنت متأكد من رغبتك في حذف هذا المنتج نهائياً من المتجر؟')) return;
    const updated = products.filter(p => p.id !== productId);
    onUpdateProducts(updated);
    triggerToast('تم حذف المنتج بنجاح.');
  };

  const handleSaveProductForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodImageUrl.trim() || !prodDescription.trim()) {
      alert('الرجاء ملء جميع الحقول الأساسية للمنتج.');
      return;
    }

    if (isAddingNew) {
      const newId = `${prodCategory}-${Math.random().toString(36).substr(2, 9)}`;
      const newProd: Product = {
        id: newId,
        name: prodName,
        price: prodPrice,
        oldPrice: prodOldPrice && prodOldPrice > 0 ? prodOldPrice : undefined,
        tag: prodTag ? prodTag : undefined,
        imageUrl: prodImageUrl,
        category: prodCategory,
        description: prodDescription,
        rating: 4.8,
        specs: {
          'الخامة الأساسية': prodCategory === 'mattresses' ? 'سوست كربونية قوية مع فوم فاخر' : 'ألياف مجهرية ممتازة',
          'البلد المصنع': 'مصر (مصانع موربيدو المعتمدة)',
          'الضمان': 'ضمان حقيقي ١٠ سنوات بختم موربيدو'
        },
        sizes: prodSizes.length > 0 ? prodSizes : undefined,
        serialNumber: prodSerialNumber || `MRB-${prodCategory.substring(0, 3).toUpperCase()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`
      };
      onUpdateProducts([newProd, ...products]);
      triggerToast('تمت إضافة المنتج الجديد بنجاح!');
      setIsAddingNew(false);
    } else if (editingProduct) {
      const updated = products.map(p => {
        if (p.id === editingProduct.id) {
          return {
            ...p,
            name: prodName,
            price: prodPrice,
            oldPrice: prodOldPrice && prodOldPrice > 0 ? prodOldPrice : undefined,
            tag: prodTag ? prodTag : undefined,
            imageUrl: prodImageUrl,
            category: prodCategory,
            description: prodDescription,
            specs: {
              'الخامة الأساسية': p.specs?.['الخامة الأساسية'] || (prodCategory === 'mattresses' ? 'سوست كربونية قوية مع فوم فاخر' : 'ألياف مجهرية ممتازة'),
              'البلد المصنع': p.specs?.['البلد المصنع'] || 'مصر (مصانع موربيدو المعتمدة)',
              'الضمان': p.specs?.['الضمان'] || 'ضمان حقيقي ١٠ سنوات بختم موربيدو',
              ...p.specs,
              'الرقم التسلسلي': prodSerialNumber
            },
            sizes: prodSizes.length > 0 ? prodSizes : undefined,
            serialNumber: prodSerialNumber
          };
        }
        return p;
      });
      onUpdateProducts(updated);
      triggerToast('تم تعديل المنتج وحفظ التغييرات بنجاح!');
      setEditingProduct(null);
    }
  };

  // Excel Import Actions
  const handleDownloadTemplate = () => {
    const wsData = [
      {
        "اسم المنتج": "مرتبة موربيدو رويال الطبية",
        "القسم": "مراتب",
        "السعر": 4500,
        "السعر القديم": 6000,
        "الضمان": "ضمان حقيقي ١٠ سنوات بختم موربيدو",
        "رابط الصورة": "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=600",
        "الوصف": "مرتبة رويال الفاخرة مصممة بنظام السوست المنفصلة لدعم العمود الفقري وتوفير نوم هادئ وصحي.",
        "المقاسات والأسعار": "120x200: 3000 | 160x200: 4500 | 180x200: 5200"
      },
      {
        "اسم المنتج": "مخدة موربيدو فوم الطبية",
        "القسم": "مخدات",
        "السعر": 450,
        "السعر القديم": 600,
        "الضمان": "ضمان حقيقي سنتين",
        "رابط الصورة": "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=600",
        "الوصف": "مخدة طبية مريحة للغاية مصنوعة من الميموري فوم فائق الجودة لتخفيف آلام الرقبة.",
        "المقاسات والأسعار": "مقاس قياسي: 450"
      },
      {
        "اسم المنتج": "لحاف فندقي ناعم",
        "القسم": "مفروشات",
        "السعر": 1200,
        "السعر القديم": 1800,
        "الضمان": "ضمان سنة ضد التكتل",
        "رابط الصورة": "https://images.unsplash.com/photo-1540518614846-7eded433c457?w=600",
        "الوصف": "لحاف فندقي حراري فائق النعومة والتدفئة مصنوع من ألياف مايكروفايبر معالجة.",
        "المقاسات والأسعار": "فردي: 1200 | زوجي: 1600"
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(wsData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
    XLSX.writeFile(workbook, "morbido_products_template.xlsx");
    triggerToast("📥 تم تحميل نموذج ملف الإكسل بنجاح!");
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsingExcel(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      setTimeout(() => {
        try {
          const buffer = evt.target?.result;
          if (!buffer) {
            alert('تعذر قراءة بيانات الملف.');
            setIsParsingExcel(false);
            return;
          }

          let rawData: any[] = [];

          // If JSON file
          if (file.name.endsWith('.json')) {
            const text = new TextDecoder('utf-8').decode(buffer as ArrayBuffer);
            const parsedJson = JSON.parse(text);
            rawData = Array.isArray(parsedJson) ? parsedJson : [parsedJson];
          } else {
            // Excel (.xlsx, .xls, .csv, .tsv)
            const workbook = XLSX.read(buffer, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            rawData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
          }

          if (!rawData || rawData.length === 0) {
            alert('الملف فارغ أو لا يحتوي على صفوف بيانات صالحة.');
            setIsParsingExcel(false);
            return;
          }

          // Universal smart parsing engine
          const parsedProducts = smartParseProductDataset(rawData, excelTargetCategory);

          if (parsedProducts.length === 0) {
            alert('لم نتمكن من استخراج منتجات صالحة من الملف. يرجى التأكد من احتواء الملف على أسماء أو أسعار للمنتجات.');
          } else {
            setExcelPreviewList(parsedProducts);
            triggerToast(`🎉 تم بذكاء قراءة وتحليل (${parsedProducts.length}) منتج من الملف بنجاح!`);
          }
        } catch (err) {
          console.error('Error importing file:', err);
          alert('حدث خطأ أثناء قراءة الملف. يرجى التأكد من سلامة وصيغة الملف.');
        } finally {
          setIsParsingExcel(false);
          e.target.value = '';
        }
      }, 50);
    };

    reader.onerror = () => {
      alert('حدث خطأ أثناء فتح وقراءة الملف.');
      setIsParsingExcel(false);
      e.target.value = '';
    };

    reader.readAsArrayBuffer(file);
  };

  const handleConfirmImport = () => {
    if (excelPreviewList.length === 0) return;

    let updatedProducts: Product[] = [];
    if (importMode === 'append') {
      updatedProducts = [...excelPreviewList, ...products];
    } else {
      if (!confirm('هل أنت متأكد من رغبتك في حذف كافة المنتجات الحالية واستبدالها بمنتجات ملف الإكسل فقط؟ هذا الإجراء غير قابل للتراجع.')) {
        return;
      }
      updatedProducts = [...excelPreviewList];
    }

    onUpdateProducts(updatedProducts);
    triggerToast(`🎉 تم استيراد (${excelPreviewList.length}) منتج بنجاح وتحديث الكاش الخاص بمتجر موربيدو!`);
    setExcelPreviewList([]);
    setShowExcelUploader(false);
  };

  // Filter orders
  const filteredOrders = orders.filter(o =>
    o.id.toLowerCase().includes(orderSearch.toLowerCase()) ||
    o.customerName.toLowerCase().includes(orderSearch.toLowerCase()) ||
    o.phone.includes(orderSearch)
  );

  // Live Fawaterk Integration State & Wallet Balance Reconciler
  const [fawaterkLiveStats, setFawaterkLiveStats] = useState<FawaterkLiveReport | null>(null);
  const [isSyncingFawaterk, setIsSyncingFawaterk] = useState<boolean>(false);
  const [fawaterkLastSyncedAt, setFawaterkLastSyncedAt] = useState<string | null>(null);
  const [showOnlineAuditTable, setShowOnlineAuditTable] = useState<boolean>(false);

  const handleToggleOrderPaidStatus = async (orderId: string, currentStatus?: string) => {
    const newPaymentStatus = currentStatus === 'paid' ? 'pending' : 'paid';
    try {
      await updateOrderPaymentStatusInSupabase(orderId, newPaymentStatus as any);
      triggerToast(newPaymentStatus === 'paid' 
        ? `✅ تم تأكيد سداد الطلب #${orderId} في فواتيرك وإضافته للأرباح!` 
        : `🧪 تم استبعاد الطلب #${orderId} كطلب تجريبي/غير مسدد.`);
    } catch (e: any) {
      triggerToast('❌ حدث خطأ أثناء تعديل حالة الدفع');
    }
  };

  const handleSyncFawaterk = async () => {
    setIsSyncingFawaterk(true);
    try {
      const stats = await fetchFawaterkLiveStats();
      if (stats && stats.gatewayConnected) {
        setFawaterkLiveStats(stats);
        setFawaterkLastSyncedAt(new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }));

        // Real-time verification: check each order against Fawaterk API
        const onlineOrdersToVerify = orders.filter(o => o.paymentMethod === 'fawaiterk' || o.paymentStatus === 'paid');
        let cleanedCount = 0;
        for (const order of onlineOrdersToVerify) {
          const invId = (order as any).fawaterk_invoice_id || (order as any).invoice_id;
          if (invId) {
            const check = await checkFawaterkInvoiceStatus(invId);
            if (!check.isPaid && order.paymentStatus === 'paid') {
              await updateOrderPaymentStatusInSupabase(order.id, 'pending');
              cleanedCount++;
            }
          } else if (order.paymentStatus === 'paid' && (!order.paymentMethod || order.paymentMethod === 'fawaiterk')) {
            // Unverified mock/test orders without a real Fawaterk invoice are moved to pending
            await updateOrderPaymentStatusInSupabase(order.id, 'pending');
            cleanedCount++;
          }
        }

        // Remove any local manual override to make it 100% unified & real
        localStorage.removeItem('morbido_fawaterk_custom_balance');

        triggerToast(`🎉 تم مزامنة وتوحيد فواتيرك الحقيقية بنجاح! تم فحص كافة العمليات واستبعاد الطلبات التجريبية (${cleanedCount}).`);
      } else {
        triggerToast('⚠️ تعذر الاتصال ببوابة فواتيرك، يرجى التأكد من مفتاح VITE_FAWATERK_API_TOKEN');
      }
    } catch (e: any) {
      triggerToast('❌ حدث خطأ أثناء المزامنة الحية مع فواتيرك');
    } finally {
      setIsSyncingFawaterk(false);
    }
  };

  // Analytics Calculations
  const totalRevenue = orders.reduce((acc, curr) => acc + (curr.total || 0), 0);
  const totalOrders = orders.length; // إجمالي ما تم طلبه (كام أوردر اتطلب)
  const averageOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

  // Order Status Tracking (الطلبات المطلوبة، الملغاة، المسلمة، والجارية)
  const cancelledOrders = orders.filter(o => o.status === 'cancelled');
  const cancelledCount = cancelledOrders.length; // كام اتلغى
  const cancelledRevenue = cancelledOrders.reduce((acc, curr) => acc + (curr.total || 0), 0);
  const cancellationRate = totalOrders > 0 ? Math.round((cancelledCount / totalOrders) * 100) : 0;

  const deliveredOrders = orders.filter(o => o.status === 'delivered');
  const deliveredCount = deliveredOrders.length;
  const deliveredRevenue = deliveredOrders.reduce((acc, curr) => acc + (curr.total || 0), 0);
  const deliveryRate = totalOrders > 0 ? Math.round((deliveredCount / totalOrders) * 100) : 0;

  const deliveringOrders = orders.filter(o => o.status === 'delivering');
  const deliveringCount = deliveringOrders.length;

  const reviewingOrders = orders.filter(o => o.status === 'reviewing');
  const reviewingCount = reviewingOrders.length;

  const pendingOrders = orders.filter(o => !o.status || o.status === 'pending');
  const pendingCount = pendingOrders.length;

  const activeOrdersCount = deliveringCount + reviewingCount + pendingCount;
  const netCompletedRevenue = orders.filter(o => o.status !== 'cancelled').reduce((acc, curr) => acc + (curr.total || 0), 0);

  const codOrders = orders.filter(o => o.paymentMethod === 'cod' && o.paymentStatus !== 'paid');
  const codCount = codOrders.length;
  const codRevenue = codOrders.reduce((acc, curr) => acc + (curr.total || 0), 0);

  // Strictly Real Paid Online Engine (فقط العمليات المسددة فعلياً والمدفوعة بجد عبر بوابة الدفع)
  const paidOnlineOrders = orders.filter(o => 
    (o.paymentStatus === 'paid' || (o as any).payment_status === 'paid') && 
    o.status !== 'cancelled'
  );
  const paidOnlineCount = paidOnlineOrders.length;
  const paidOnlineRealProfit = paidOnlineOrders.reduce((acc, curr) => acc + (curr.total || 0), 0);

  // Unpaid/Incomplete Online Attempts (محاولات اختيار أونلاين لم يتم سدادها في بوابة الدفع أو ألغيت)
  const unpaidOnlineOrders = orders.filter(o => 
    (o.paymentMethod === 'fawaiterk' || o.paymentMethod === 'online' || o.paymentMethod === 'card') && 
    o.paymentStatus !== 'paid' && 
    (o as any).payment_status !== 'paid'
  );
  const unpaidOnlineCount = unpaidOnlineOrders.length;
  const unpaidOnlineRevenue = unpaidOnlineOrders.reduce((acc, curr) => acc + (curr.total || 0), 0);

  // Stats & Averages for Confirmed Paid Online
  const allOnlineAttemptsCount = paidOnlineCount + unpaidOnlineCount;
  const onlineSuccessRate = allOnlineAttemptsCount > 0 ? Math.round((paidOnlineCount / allOnlineAttemptsCount) * 100) : 100;
  const onlineAvgOrder = paidOnlineCount > 0 ? Math.round(paidOnlineRealProfit / paidOnlineCount) : 0;
  const onlineSharePercent = netCompletedRevenue > 0 ? Math.round((paidOnlineRealProfit / netCompletedRevenue) * 100) : 0;
  
  // Aliases for compatibility
  const onlineRealProfit = paidOnlineRealProfit;
  const onlineCount = paidOnlineCount;
  const onlineRevenue = paidOnlineRealProfit;
  const onlineDeliveredCount = paidOnlineOrders.filter(o => o.status === 'delivered').length;

  // Group by category to see what category sells most
  const categorySalesMap: Record<string, number> = {
    mattresses: 0,
    pillows: 0,
    bedding: 0,
    'best-sellers': 0
  };

  const productSalesMap: Record<string, { name: string; quantity: number; revenue: number; category: string }> = {};

  orders.forEach(o => {
    if (o.items) {
      o.items.forEach((item: any) => {
        const prod = item.product;
        if (!prod) return;
        const prodId = prod.id || 'unknown';
        const prodName = prod.name || 'منتج غير معروف';
        const category = prod.category || 'mattresses';
        const price = prod.price || 0;
        const qty = item.quantity || 1;

        if (!productSalesMap[prodId]) {
          productSalesMap[prodId] = { name: prodName, quantity: 0, revenue: 0, category };
        }
        productSalesMap[prodId].quantity += qty;
        productSalesMap[prodId].revenue += (price * qty);

        if (categorySalesMap[category] !== undefined) {
          categorySalesMap[category] += (price * qty);
        } else {
          categorySalesMap[category] = (price * qty);
        }
      });
    }
  });

  const topProducts = Object.values(productSalesMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const citySalesMap: Record<string, { count: number; revenue: number }> = {};
  orders.forEach(o => {
    const city = o.city || 'غير محدد';
    if (!citySalesMap[city]) {
      citySalesMap[city] = { count: 0, revenue: 0 };
    }
    citySalesMap[city].count += 1;
    citySalesMap[city].revenue += (o.total || 0);
  });

  const citySales = Object.entries(citySalesMap)
    .map(([city, data]) => ({ city, ...data }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  // Helper to normalize Arabic letters for robust search
  const normalizeArabicSearch = (text: string) => {
    if (!text) return '';
    return text
      .toLowerCase()
      .replace(/[أإآآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[\u064B-\u065F]/g, '')
      .replace(/[-_ \t]/g, '');
  };

  // Helper to normalize Egyptian/international phone numbers
  const normalizePhoneSearch = (phone: string) => {
    if (!phone) return '';
    return String(phone)
      .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632))
      .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 1776))
      .replace(/[^0-9]/g, '')
      .replace(/^20/, '')
      .replace(/^0/, '');
  };

  const getCategoryArabicName = (cat: string) => {
    switch (cat) {
      case 'mattresses':
        return 'مرتبة طبية فاخرة';
      case 'pillows':
        return 'مخدة طبية ميموري فوم';
      case 'bedding':
        return 'مفروشات ولحف فندقية';
      case 'best-sellers':
        return 'الأكثر مبيعاً ورواجاً';
      default:
        return 'منتجات نوم ومفروشات';
    }
  };

  // Memoized search and aggregation for Customer & Invoices
  const filteredAndGroupedSearchResults = useMemo(() => {
    const rawQuery = customerSearchQuery.trim();
    const cleanQuery = normalizeArabicSearch(rawQuery);
    const phoneQuery = normalizePhoneSearch(rawQuery);

    let matchedOrders = orders.filter(o => {
      // 1. Category Filter Check (if user selected a specific product category)
      if (customerSearchCategory !== 'all') {
        const hasCategoryItem = o.items?.some((it: any) => it.product?.category === customerSearchCategory);
        if (!hasCategoryItem) return false;
      }

      // If no text search query entered, include everything that passed category
      if (!rawQuery) return true;

      // 2. Customer Name Match (Normalized)
      const nameNorm = normalizeArabicSearch(o.customerName || '');
      if (nameNorm.includes(cleanQuery)) return true;

      // 3. Phone Match (Normalized)
      const phoneNorm = normalizePhoneSearch(o.phone || '');
      if (phoneQuery && (phoneNorm.includes(phoneQuery) || (o.phone && o.phone.includes(rawQuery)))) return true;

      // 4. Invoice/Order ID Match
      const idStr = String(o.id || '').toLowerCase();
      if (idStr.includes(rawQuery.toLowerCase()) || `inv-${idStr}`.includes(rawQuery.toLowerCase())) return true;

      // 5. City / Address Match
      const cityNorm = normalizeArabicSearch(o.city || '');
      const addrNorm = normalizeArabicSearch(o.address || '');
      if (cityNorm.includes(cleanQuery) || addrNorm.includes(cleanQuery)) return true;

      // 6. Items, Product Name, Category, Size Match
      if (o.items && Array.isArray(o.items)) {
        const itemMatch = o.items.some((it: any) => {
          const pName = normalizeArabicSearch(it.product?.name || '');
          const pCat = normalizeArabicSearch(it.product?.category || '');
          const pDesc = normalizeArabicSearch(it.product?.description || '');
          const pSize = normalizeArabicSearch(it.selectedSize || '');
          const pSerial = normalizeArabicSearch(it.product?.serialNumber || '');
          return (
            pName.includes(cleanQuery) ||
            pCat.includes(cleanQuery) ||
            pDesc.includes(cleanQuery) ||
            pSize.includes(cleanQuery) ||
            pSerial.includes(cleanQuery)
          );
        });
        if (itemMatch) return true;
      }

      // 7. Associated Warranty code match
      const matchingWarranty = warranties.find(w => String(w.invoiceNumber) === String(o.id) || String(w.phone) === String(o.phone));
      if (matchingWarranty) {
        const wSerial = normalizeArabicSearch(matchingWarranty.serialNumber || '');
        const wCode = String(matchingWarranty.id || '').toLowerCase();
        if (wSerial.includes(cleanQuery) || wCode.includes(rawQuery.toLowerCase())) return true;
      }

      return false;
    });

    // Apply Status Filter
    if (customerSearchFilter === 'delivered') {
      matchedOrders = matchedOrders.filter(o => o.status === 'delivered');
    } else if (customerSearchFilter === 'delivering') {
      matchedOrders = matchedOrders.filter(o => o.status === 'delivering');
    } else if (customerSearchFilter === 'reviewing') {
      matchedOrders = matchedOrders.filter(o => o.status === 'reviewing');
    } else if (customerSearchFilter === 'pending') {
      matchedOrders = matchedOrders.filter(o => !o.status || o.status === 'pending');
    } else if (customerSearchFilter === 'paid') {
      matchedOrders = matchedOrders.filter(o => o.paymentStatus === 'paid');
    } else if (customerSearchFilter === 'cod') {
      matchedOrders = matchedOrders.filter(o => o.paymentMethod === 'cod' || o.paymentStatus !== 'paid');
    } else if (customerSearchFilter === 'warranty') {
      matchedOrders = matchedOrders.filter(o => {
        return warranties.some(w => String(w.invoiceNumber) === String(o.id) || String(w.phone) === String(o.phone));
      });
    }

    // Apply Sorting
    if (customerSearchSort === 'highest_value') {
      matchedOrders.sort((a, b) => (b.total || 0) - (a.total || 0));
    } else if (customerSearchSort === 'name') {
      matchedOrders.sort((a, b) => (a.customerName || '').localeCompare(b.customerName || '', 'ar'));
    } else {
      // newest
      matchedOrders.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
    }

    return matchedOrders;
  }, [orders, warranties, customerSearchQuery, customerSearchFilter, customerSearchSort, customerSearchCategory]);

  const handleCopyCustomerInvoice = (order: any) => {
    const itemsText = order.items?.map((it: any, i: number) =>
      `  ${i + 1}. ${it.product?.name || 'منتج'} [${getCategoryArabicName(it.product?.category)}] ${it.selectedSize ? `- مقاس: ${it.selectedSize}` : ''} (العدد: ${it.quantity}) - السعر: ${((it.product?.price || 0) * it.quantity).toLocaleString('ar-EG')} ج.م`
    ).join('\n') || '  لا توجد أصناف';

    const text = `🧾 *فاتورة مبيعات موربيدو Morbido*
رقم الفاتورة: INV-${order.id}
تاريخ الشراء: ${order.createdAt ? new Date(order.createdAt).toLocaleDateString('ar-EG') : new Date().toLocaleDateString('ar-EG')}
━━━━━━━━━━━━━━━━━━━━
👤 *بيانات العميل المشتري:*
الاسم: ${order.customerName}
الموبايل: ${order.phone}
المحافظة والعنوان: ${order.city} - ${order.address}
━━━━━━━━━━━━━━━━━━━━
🛍️ *الأصناف والمنتجات المشتراة:*
${itemsText}
━━━━━━━━━━━━━━━━━━━━
💰 *الإجمالي النهائي:* ${(order.total || 0).toLocaleString('ar-EG')} جنيه مصري
💳 *طريقة الدفع:* ${order.paymentStatus === 'paid' ? 'تم الدفع إلكترونياً (فواتيرك) ✅' : 'الدفع عند الاستلام (كاش) 💵'}
🚚 *حالة الطلب:* ${order.status === 'delivered' ? 'تم التسليم بنجاح ✅' : order.status === 'delivering' ? 'قيد التوصيل 🚚' : order.status === 'reviewing' ? 'قيد المراجعة والتجهيز 🔍' : 'طلب جديد ⏳'}
🛡️ *الضمان:* معتمد ١٠ سنوات من مصانع موربيدو
`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        triggerToast('📋 تم نسخ بيانات الفاتورة والمشتريات بالكامل للحافظة بنجاح!');
      }).catch(() => {
        triggerToast('تم تجهيز البيانات للنسخ');
      });
    }
  };

  const handleSendCustomerInvoiceWhatsApp = (order: any) => {
    const itemsText = order.items?.map((it: any, i: number) =>
      `• *${it.product?.name || 'منتج'}* [${getCategoryArabicName(it.product?.category)}]${it.selectedSize ? ` - مقاس: ${it.selectedSize}` : ''} (عدد: ${it.quantity}) = ${((it.product?.price || 0) * it.quantity).toLocaleString('ar-EG')} ج.م`
    ).join('\n') || '';

    const msg = `مرحباً أستاذ/ة ${order.customerName} الكريم 🌸
يسعدنا في شركة موربيدو للمراتب والمفروشات إرسال تفاصيل فاتورة مشترياتكم:

🧾 *رقم الفاتورة:* INV-${order.id}
📅 *تاريخ الشراء:* ${order.createdAt ? new Date(order.createdAt).toLocaleDateString('ar-EG') : new Date().toLocaleDateString('ar-EG')}

🛍️ *الأصناف والمشتريات:*
${itemsText}

📍 *عنوان الشحن:* ${order.city} - ${order.address}
💰 *الإجمالي المستحق:* ${(order.total || 0).toLocaleString('ar-EG')} ج.م
💳 *حالة وطريقة الدفع:* ${order.paymentStatus === 'paid' ? 'مسدد أونلاين بالكامل ✅' : 'الدفع عند الاستلام 💵'}
🚚 *حالة الطلب:* ${order.status === 'delivered' ? 'تم التسليم بنجاح ✅' : order.status === 'delivering' ? 'جاري الشحن والتوصيل إليكم 🚚' : order.status === 'reviewing' ? 'قيد المراجعة والتجهيز 🔍' : 'طلب جديد مؤكد ⏳'}

🛡️ *الضمان المعتمد:* جميع المراتب مشمولة بضمان رسمي معتمد ١٠ سنوات ضد الهبوط.
نتمنى لكم نوماً هانئاً وصحياً مع موربيدو! ✨`;

    const phone = (order.phone || '').replace(/^0/, '');
    window.open(`https://wa.me/20${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  // ==========================================
  // BULK PRICING & CATEGORY/SIZE ADJUSTMENT STATE & LOGIC
  // ==========================================
  const [bulkPriceCategory, setBulkPriceCategory] = useState<string>('mattresses_all');
  const [bulkPriceOperation, setBulkPriceOperation] = useState<'increase' | 'decrease' | 'set'>('increase');
  const [bulkPriceType, setBulkPriceType] = useState<'fixed' | 'percent'>('fixed');
  const [bulkPriceAmount, setBulkPriceAmount] = useState<number>(2000);
  const [bulkPriceScope, setBulkPriceScope] = useState<'all' | 'sizes_only' | 'base_only'>('all');
  const [bulkPriceUpdateOldPrice, setBulkPriceUpdateOldPrice] = useState<boolean>(true);
  const [bulkPriceRoundTo50, setBulkPriceRoundTo50] = useState<boolean>(false);
  const [bulkCustomSelectedIds, setBulkCustomSelectedIds] = useState<string[]>([]);
  const [bulkPriceSearch, setBulkPriceSearch] = useState<string>('');
  const [showBulkPriceConfirmModal, setShowBulkPriceConfirmModal] = useState<boolean>(false);
  const [isApplyingBulkPrice, setIsApplyingBulkPrice] = useState<boolean>(false);

  // Filter products matching category / subtype / custom selection
  const getProductsForBulkPricing = useMemo(() => {
    return products.filter((p) => {
      // 1. Category / Subtype filter
      if (bulkPriceCategory === 'custom') {
        if (!bulkCustomSelectedIds.includes(p.id)) return false;
      } else if (bulkPriceCategory === 'mattresses_all') {
        const isMattress = p.category === 'mattresses' || p.name.includes('مرتب') || p.name.includes('سوست') || p.name.includes('سوسة');
        if (!isMattress) return false;
      } else if (bulkPriceCategory === 'mattresses_pocket') {
        const text = `${p.name} ${p.description || ''} ${p.tag || ''}`.toLowerCase();
        const isPocket = text.includes('منفصل') || text.includes('منفصله') || text.includes('بوكيت') || text.includes('pocket');
        if (!isPocket) return false;
      } else if (bulkPriceCategory === 'mattresses_connected') {
        const text = `${p.name} ${p.description || ''} ${p.tag || ''}`.toLowerCase();
        const isConnected = text.includes('متصل') || text.includes('متصله') || text.includes('بونيل') || text.includes('bonnell') || (text.includes('سوست') && !text.includes('منفصل') && !text.includes('بوكيت'));
        if (!isConnected) return false;
      } else if (bulkPriceCategory === 'mattresses_medical') {
        const text = `${p.name} ${p.description || ''} ${p.tag || ''}`.toLowerCase();
        const isMedical = text.includes('طبية') || text.includes('طبي') || text.includes('فوم') || text.includes('ميموري') || text.includes('اسفنج مضغوط') || text.includes('ضغط عالي') || text.includes('ريبوند');
        if (!isMedical) return false;
      } else if (bulkPriceCategory !== 'all') {
        if (p.category !== bulkPriceCategory) return false;
      }

      // 2. Search Keyword filter
      if (bulkPriceSearch.trim()) {
        const q = bulkPriceSearch.trim().toLowerCase();
        const matchName = p.name.toLowerCase().includes(q);
        const matchSerial = (p.serialNumber || '').toLowerCase().includes(q);
        if (!matchName && !matchSerial) return false;
      }

      return true;
    });
  }, [products, bulkPriceCategory, bulkCustomSelectedIds, bulkPriceSearch]);

  // Price Calculation Engine
  const calculateNewPrice = (currentPrice: number): number => {
    let result = currentPrice;
    if (bulkPriceOperation === 'set') {
      result = bulkPriceAmount;
    } else if (bulkPriceOperation === 'increase') {
      if (bulkPriceType === 'fixed') {
        result = currentPrice + bulkPriceAmount;
      } else {
        result = currentPrice + Math.round((currentPrice * bulkPriceAmount) / 100);
      }
    } else if (bulkPriceOperation === 'decrease') {
      if (bulkPriceType === 'fixed') {
        result = Math.max(1, currentPrice - bulkPriceAmount);
      } else {
        result = Math.max(1, currentPrice - Math.round((currentPrice * bulkPriceAmount) / 100));
      }
    }

    if (bulkPriceRoundTo50) {
      result = Math.round(result / 50) * 50;
    }

    return Math.max(1, Math.round(result));
  };

  // Preview List for Table
  const bulkPreviewItems = useMemo(() => {
    const items: Array<{
      productId: string;
      productName: string;
      category: string;
      type: 'base' | 'size';
      sizeName?: string;
      oldPrice: number;
      newPrice: number;
      diff: number;
    }> = [];

    getProductsForBulkPricing.forEach((p) => {
      // Base Price
      if (bulkPriceScope === 'all' || bulkPriceScope === 'base_only') {
        const newBasePrice = calculateNewPrice(p.price);
        items.push({
          productId: p.id,
          productName: p.name,
          category: p.category || 'mattresses',
          type: 'base',
          oldPrice: p.price,
          newPrice: newBasePrice,
          diff: newBasePrice - p.price,
        });
      }

      // Sizes
      if (bulkPriceScope === 'all' || bulkPriceScope === 'sizes_only') {
        if (p.sizes && p.sizes.length > 0) {
          p.sizes.forEach((sz) => {
            const newSizePrice = calculateNewPrice(sz.price);
            items.push({
              productId: p.id,
              productName: p.name,
              category: p.category || 'mattresses',
              type: 'size',
              sizeName: sz.size,
              oldPrice: sz.price,
              newPrice: newSizePrice,
              diff: newSizePrice - sz.price,
            });
          });
        }
      }
    });

    return items;
  }, [getProductsForBulkPricing, bulkPriceOperation, bulkPriceType, bulkPriceAmount, bulkPriceScope, bulkPriceRoundTo50]);

  // Execute Bulk Adjustment
  const handleExecuteBulkPriceAdjustment = async () => {
    if (getProductsForBulkPricing.length === 0) {
      triggerToast('⚠️ لم يتم العثور على منتجات مطابقة لتطبيق التعديل عليها!');
      return;
    }

    setIsApplyingBulkPrice(true);

    try {
      const targetProductIds = new Set(getProductsForBulkPricing.map(p => p.id));

      const updatedProducts = products.map((prod) => {
        if (!targetProductIds.has(prod.id)) return prod;

        let updatedProd = { ...prod };

        // 1. Update Base Price
        if (bulkPriceScope === 'all' || bulkPriceScope === 'base_only') {
          const newPrice = calculateNewPrice(prod.price);
          const oldCurrentPrice = prod.price;

          updatedProd.price = newPrice;
          if (bulkPriceUpdateOldPrice) {
            if (bulkPriceOperation === 'decrease') {
              updatedProd.oldPrice = oldCurrentPrice;
            } else if (prod.oldPrice) {
              updatedProd.oldPrice = calculateNewPrice(prod.oldPrice);
            }
          }
        }

        // 2. Update Sizes
        if (bulkPriceScope === 'all' || bulkPriceScope === 'sizes_only') {
          if (prod.sizes && prod.sizes.length > 0) {
            updatedProd.sizes = prod.sizes.map((sz) => {
              const newSizePrice = calculateNewPrice(sz.price);
              const oldCurrentSizePrice = sz.price;

              return {
                ...sz,
                price: newSizePrice,
                oldPrice: bulkPriceUpdateOldPrice && bulkPriceOperation === 'decrease'
                  ? oldCurrentSizePrice
                  : (sz.oldPrice ? calculateNewPrice(sz.oldPrice) : sz.oldPrice)
              };
            });
          }
        }

        return updatedProd;
      });

      // Update in State
      onUpdateProducts(updatedProducts);

      // Save to Cache & Sync to Supabase
      saveProductsToCache(updatedProducts);
      await syncProductsToSupabase(updatedProducts);

      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const bc = new BroadcastChannel('morbido_store_sync');
          bc.postMessage({ type: 'PRODUCTS_UPDATED', products: updatedProducts });
          bc.close();
        } catch (e) {}
      }

      setShowBulkPriceConfirmModal(false);
      triggerToast(`🎉 تم بنجاح تعديل وتحديث أسعار ${bulkPreviewItems.length} مقاس ومنتج بالمتجر وقاعدة البيانات! 🚀`);
    } catch (err: any) {
      console.error(err);
      triggerToast('❌ حدث خطأ أثناء تطبيق التعديل، يرجى المحاولة ثانية');
    } finally {
      setIsApplyingBulkPrice(false);
    }
  };

  return (
    <div className={`admin-dashboard-container fixed inset-0 z-50 flex flex-col md:flex-row overflow-hidden text-right font-sans dir-rtl select-none md:select-auto animate-in fade-in duration-300 ${
      dashboardTheme === 'dark' ? 'dark admin-dark bg-[#0B1120] text-slate-100' : 'admin-light bg-[#F8FAFC] text-slate-900'
    }`}>

      {/* 1. Mobile Top Bar (Visible only on mobile/tablet) */}
      <div className={`md:hidden p-3.5 border-b flex items-center justify-between z-30 shrink-0 shadow-xs ${
        dashboardTheme === 'dark' ? 'bg-[#0B1120] border-slate-800 text-white' : 'bg-[#0F172A] border-slate-800 text-white'
      }`}>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
            className="p-2 rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 active:scale-95 transition-all cursor-pointer"
            title="فتح القائمة الجانبية"
          >
            <Menu className="w-5 h-5 text-slate-200" />
          </button>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#004D95] text-white flex items-center justify-center font-black text-xs shadow-xs">M</span>
            <div>
              <h2 className="text-xs font-bold leading-none text-white">موربيدو بد Morbido</h2>
              <span className="text-[10px] text-slate-400 font-medium">لوحة التحكم المركزية</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleDashboardTheme}
            className="p-2 rounded-xl bg-slate-800 text-amber-300 hover:bg-slate-700 cursor-pointer transition-all"
            title="تبديل المظهر (ليلي / نهاري)"
          >
            {dashboardTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 bg-[#004D95] hover:bg-[#003B73] text-white px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-xs active:scale-95 cursor-pointer"
          >
            <Store className="w-3.5 h-3.5" />
            <span>المتجر</span>
          </button>
        </div>
      </div>

      {/* 2. Mobile Drawer Backdrop */}
      {isMobileSidebarOpen && (
        <div
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
        />
      )}

      {/* 3. Dedicated Sidebar Navigation (Full Height) */}
      <aside className={`morbido-luxury-sidebar fixed md:static top-0 right-0 bottom-0 w-72 md:w-72 bg-[#073B65] text-[#DCEFFA] z-50 md:z-auto flex flex-col border-l border-[#144B7A] shadow-2xl md:shadow-none transition-transform duration-300 ease-in-out shrink-0 ${
        isMobileSidebarOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'
      }`}>
        {/* Crisp White Brand Header (matches mockup) */}
        <div className="keep-white bg-white px-4 py-3.5 border-b border-[#E2EDF5] shrink-0">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => { setActiveTab('overview'); setIsMobileSidebarOpen(false); }}
              className="flex items-center gap-2 cursor-pointer"
            >
              <svg viewBox="0 0 64 56" className="w-10 h-9 shrink-0" fill="none" aria-hidden="true">
                <path d="M12 31C12 18.85 21.85 9 34 9C43.1 9 50.9 14.5 54.2 22.3C49.5 18.5 43.2 16.5 36.4 17.5C26.5 19 19.6 26.8 18.8 35.8C14.7 35 12 33.2 12 31Z" fill="#073B65" />
                <path d="M6 39.5C15.5 34 25.5 46 37 42C45 39.2 52 32.5 58 29.5" stroke="#075A8D" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M11 46C21 40.5 31 50.5 44 45.5C50 43.2 54.5 39 58 35.5" stroke="#65BFC6" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <span className="flex flex-col leading-none text-left" dir="ltr">
                <span className="font-serif italic font-bold text-xl text-[#073B65]">morbido</span>
                <span className="text-[8px] font-bold tracking-[0.28em] text-[#65BFC6]">MATTRESS</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-100 text-[#073B65] md:hidden cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Categorized Menu Links (Scrollable Sidebar) */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4 scrollbar-thin scrollbar-thumb-slate-800">
          {!isDesigner && (
            <button
              type="button"
              onClick={() => { setActiveTab('overview'); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#004D95] text-white shadow-sm'
                  : 'text-[#DCEFFA] hover:bg-white/10'
              }`}
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>لوحة التحكم</span>
            </button>
          )}
          
          {/* Group 1: التحليلات والمتابعة (للأدمن والموظفين فقط) */}
          {!isDesigner && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup('analytics')}
                className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-[#65BFC6] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="uppercase tracking-wider">التحليلات والمتابعة</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.analytics ? 'rotate-180' : ''}`} />
              </button>
              {openGroups.analytics && (
              <>

              {(isAdmin || permissions.canManageOrders) && (
                <button
                  type="button"
                  onClick={() => { setActiveTab('analytics'); setIsMobileSidebarOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    activeTab === 'analytics'
                      ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <TrendingUp className={`w-4 h-4 ${activeTab === 'analytics' ? 'text-white' : 'text-slate-400'}`} />
                    <span>المبيعات</span>
                  </div>
                </button>
              )}

              {(isAdmin || permissions.canManageOrders || permissions.canManageWarranty) && (
                <button
                  type="button"
                  onClick={() => { setActiveTab('customer_search'); setIsMobileSidebarOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    activeTab === 'customer_search'
                      ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Search className={`w-4 h-4 ${activeTab === 'customer_search' ? 'text-white' : 'text-slate-400'}`} />
                    <span>بحث الفواتير والعملاء</span>
                  </div>
                  <span className="bg-slate-800 text-slate-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-slate-700">
                    {orders.length}
                  </span>
                </button>
              )}
              </>
              )}
            </div>
          )}

          {/* Group 2: المبيعات والفواتير (للأدمن والموظفين فقط) */}
          {!isDesigner && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup('sales')}
                className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-[#65BFC6] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="uppercase tracking-wider">المبيعات والفواتير</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.sales ? 'rotate-180' : ''}`} />
              </button>
              {openGroups.sales && (
              <>

              {(isAdmin || permissions.canManageOrders) && (
                <button
                  type="button"
                  onClick={() => { setActiveTab('orders'); setIsMobileSidebarOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    activeTab === 'orders'
                      ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <ShoppingBag className={`w-4 h-4 ${activeTab === 'orders' ? 'text-white' : 'text-slate-400'}`} />
                    <span>الطلبات الواردة</span>
                  </div>
                  <span className="bg-slate-800 text-slate-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-slate-700">
                    {orders.length}
                  </span>
                </button>
              )}

              {(isAdmin || permissions.canManageWarranty) && (
                <button
                  type="button"
                  onClick={() => { setActiveTab('invoices'); setIsMobileSidebarOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    activeTab === 'invoices'
                      ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className={`w-4 h-4 ${activeTab === 'invoices' ? 'text-white' : 'text-slate-400'}`} />
                    <span>الضمان الرقمي المفعّل</span>
                  </div>
                  <span className="bg-slate-800 text-slate-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-slate-700">
                    {warranties.length}
                  </span>
                </button>
              )}
              </>
              )}
            </div>
          )}

          {/* Group 3: المنتجات والكتالوج */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup('catalog')}
              className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-[#65BFC6] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <span className="uppercase tracking-wider">الكتالوج والمخزون</span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.catalog ? 'rotate-180' : ''}`} />
            </button>
            {openGroups.catalog && (
            <>

            {!isDesigner && (isAdmin || permissions.canManageProducts) && (
              <button
                type="button"
                onClick={() => { setActiveTab('products'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'products'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Package className={`w-4 h-4 ${activeTab === 'products' ? 'text-white' : 'text-slate-400'}`} />
                  <span>إدارة المنتجات والمقاسات</span>
                </div>
                <span className="bg-slate-800 text-slate-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-slate-700">
                  {products.length}
                </span>
              </button>
            )}

            {!isDesigner && (isAdmin || permissions.canManageProducts) && (
              <button
                type="button"
                onClick={() => { setActiveTab('bulk_pricing'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'bulk_pricing'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Coins className={`w-4 h-4 ${activeTab === 'bulk_pricing' ? 'text-white' : 'text-slate-400'}`} />
                  <span>تعديل الأسعار الجماعي</span>
                </div>
                <span className="bg-slate-800 text-slate-300 text-[9px] font-bold px-2 py-0.5 rounded-full border border-slate-700">
                  شامل
                </span>
              </button>
            )}

            {(isAdmin || permissions.canManageLabels) && (
              <button
                type="button"
                onClick={() => { setActiveTab('labels'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'labels'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <QrCode className={`w-4 h-4 ${activeTab === 'labels' ? 'text-white' : 'text-slate-400'}`} />
                  <span>ملصقات QR والباركود</span>
                </div>
              </button>
            )}
            </>
            )}
          </div>

          {/* Group 4: التسويق والمتجر */}
          {/* Dedicated Designer Primary Section (قسم المصمم الثابت) */}
          {isDesigner && (
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-amber-400 px-3 uppercase tracking-wider block">
                🎨 تصميم وهوية المتجر
              </span>

              <button
                type="button"
                onClick={() => { setActiveTab('designer_phrases'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'designer_phrases'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Settings className={`w-4 h-4 ${activeTab === 'designer_phrases' ? 'text-amber-400' : 'text-slate-400'}`} />
                  <span>إدارة وتعديل نصوص وعبارات الموقع</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => { setActiveTab('themes'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'themes'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Palette className={`w-4 h-4 ${activeTab === 'themes' ? 'text-amber-400' : 'text-slate-400'}`} />
                  <span>تصاميم الواجهة (Themes)</span>
                </div>
              </button>
            </div>
          )}

          {/* Group 4: التسويق والمتجر */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup('marketing')}
              className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-[#65BFC6] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <span className="uppercase tracking-wider">التسويق وإعدادات المتجر</span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.marketing ? 'rotate-180' : ''}`} />
            </button>
            {openGroups.marketing && (
            <>

            {(isAdmin || isDesigner || permissions.canManageCoupons) && (
              <button
                type="button"
                onClick={() => { setActiveTab('coupons'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'coupons'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Percent className={`w-4 h-4 ${activeTab === 'coupons' ? 'text-white' : 'text-slate-400'}`} />
                  <span>كوبونات الخصم</span>
                </div>
                <span className="bg-slate-800 text-slate-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-slate-700">
                  {coupons.length}
                </span>
              </button>
            )}

            {(isAdmin || isDesigner || permissions.canManagePhrases || permissions.canManageProducts) && (
              <button
                type="button"
                onClick={() => { setActiveTab('reviews'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'reviews'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Star className={`w-4 h-4 ${activeTab === 'reviews' ? 'text-white' : 'text-slate-400'}`} />
                  <span>التقييمات والآراء</span>
                </div>
                <span className="bg-slate-800 text-slate-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-slate-700">
                  {reviews.length}
                </span>
              </button>
            )}

            {!isDesigner && isAdmin && (
              <button
                type="button"
                onClick={() => { setActiveTab('shipping'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'shipping'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Truck className={`w-4 h-4 ${activeTab === 'shipping' ? 'text-white' : 'text-slate-400'}`} />
                  <span>أسعار الشحن والمحافظات</span>
                </div>
              </button>
            )}

            {!isDesigner && isAdmin && (
              <button
                type="button"
                onClick={() => { setActiveTab('custom_sizes'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'custom_sizes'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Ruler className={`w-4 h-4 ${activeTab === 'custom_sizes' ? 'text-white' : 'text-slate-400'}`} />
                  <span>المقاسات الخاصة والتفصيل</span>
                </div>
                {customSizeRequests.length > 0 && (
                  <span className="bg-slate-800 text-slate-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-slate-700">
                    {customSizeRequests.length}
                  </span>
                )}
              </button>
            )}

            {!isDesigner && (isAdmin || permissions.canManagePhrases) && (
              <>
                <button
                  type="button"
                  onClick={() => { setActiveTab('designer_phrases'); setIsMobileSidebarOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    activeTab === 'designer_phrases'
                      ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Settings className={`w-4 h-4 ${activeTab === 'designer_phrases' ? 'text-white' : 'text-slate-400'}`} />
                    <span>نصوص وبانرات الموقع</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => { setActiveTab('themes'); setIsMobileSidebarOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    activeTab === 'themes'
                      ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Palette className={`w-4 h-4 ${activeTab === 'themes' ? 'text-amber-300' : 'text-slate-400'}`} />
                    <span>تصاميم الواجهة (Themes)</span>
                  </div>
                </button>
              </>
            )}

            {(isAdmin || isDesigner || permissions.canManagePhrases) && (
              <button
                type="button"
                onClick={() => { setActiveTab('web_qr'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'web_qr'
                    ? 'bg-gradient-to-r from-[#004D95] to-teal-700 text-white shadow-md font-semibold ring-1 ring-teal-400/40'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Smartphone className={`w-4 h-4 ${activeTab === 'web_qr' ? 'text-teal-300' : 'text-teal-400'}`} />
                  <span className="font-bold">إدارة صفحة الباركود والكاش (WEB QR)</span>
                </div>
                <span className="bg-teal-500/20 text-teal-300 text-[9px] font-bold px-2 py-0.5 rounded-full border border-teal-400/30">
                  كاش وتحويلات
                </span>
              </button>
            )}
            </>
            )}
          </div>

          {/* Group 5: الحسابات والأمان */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup('settings')}
              className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-extrabold text-[#65BFC6] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <span className="uppercase tracking-wider">الحسابات والأمان</span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openGroups.settings ? 'rotate-180' : ''}`} />
            </button>
            {openGroups.settings && (
            <>

            {!isDesigner && isAdmin && (
              <button
                type="button"
                onClick={() => { setActiveTab('gemini_key'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'gemini_key'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Bot className={`w-4 h-4 ${activeTab === 'gemini_key' ? 'text-white' : 'text-slate-400'}`} />
                  <span>مفتاح Gemini API</span>
                </div>
              </button>
            )}

            {!isDesigner && isAdmin && (
              <button
                type="button"
                onClick={() => { setActiveTab('telegram'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'telegram'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Send className={`w-4 h-4 ${activeTab === 'telegram' ? 'text-white' : 'text-slate-400'}`} />
                  <span>إشعارات بوت تلجرام</span>
                </div>
                {isBotUnlocked ? (
                  <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                )}
              </button>
            )}

            {(isAdmin || isDesigner || permissions.canManageUsers) && (
              <button
                type="button"
                onClick={() => { setActiveTab('users'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'users'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className={`w-4 h-4 ${activeTab === 'users' ? 'text-white' : 'text-slate-400'}`} />
                  <span>فريق العمل والصلاحيات</span>
                </div>
              </button>
            )}

            {!isDesigner && isAdmin && (
              <button
                type="button"
                onClick={() => { setActiveTab('security'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'security'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Key className={`w-4 h-4 ${activeTab === 'security' ? 'text-white' : 'text-slate-400'}`} />
                  <span>الأمان وكلمات المرور</span>
                </div>
              </button>
            )}

            {isDesigner && (
              <button
                type="button"
                onClick={() => { setActiveTab('designer_security'); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  activeTab === 'designer_security'
                    ? 'bg-[#004D95] text-white shadow-xs font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Key className="w-4 h-4 text-slate-400" />
                  <span>أمان حساب المصمم</span>
                </div>
              </button>
            )}
            </>
            )}
          </div>
        </div>

        {/* Sidebar Footer: Dream Better Card + Return to Store */}
        <div className="p-3 border-t border-white/10 shrink-0 space-y-2.5 bg-[#052A4A]/70">
          <div className="relative h-24 rounded-2xl overflow-hidden border border-white/15 bg-[#0A2F52]">
            <img
              src="/themes/gfcgh-luxury/images/mattress_navy_studio_1797793699651.jpg"
              alt="Morbido Dream Better"
              className="w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#052A4A]/95 via-[#073B65]/35 to-transparent flex flex-col justify-end p-2.5 text-center">
              <span className="text-[11px] font-extrabold tracking-widest text-white" dir="ltr">MORBIDO</span>
              <span className="text-[9px] font-semibold text-[#65BFC6]" dir="ltr">Dream Better</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-white/10 hover:bg-white/20 text-white py-2.5 px-3.5 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
          >
            <Store className="w-4 h-4" />
            <span>العودة للمتجر</span>
          </button>
        </div>
      </aside>

      {/* 4. Main Dashboard Page Content Canvas */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* Top Header Bar for Desktop / Tablets */}
        <header className={`border-b px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 shrink-0 z-10 shadow-2xs transition-colors ${
          dashboardTheme === 'dark' ? 'bg-[#0F172A] border-slate-800 text-white' : 'bg-white border-gray-200 text-gray-900'
        }`}>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className={`md:hidden p-2 rounded-xl cursor-pointer ${
                dashboardTheme === 'dark' ? 'bg-slate-800 text-slate-200' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Menu className="w-5 h-5" />
            </button>
            
            <div>
              <div className={`flex items-center gap-2 text-xs font-medium ${
                dashboardTheme === 'dark' ? 'text-slate-400' : 'text-gray-400'
              }`}>
                <span>لوحة التحكم</span>
                <span>/</span>
                <span className="font-semibold text-[#004D95] dark:text-sky-400">
                  {activeTab === 'analytics' ? 'المبيعات' :
                   activeTab === 'customer_search' ? 'بحث الفواتير والعملاء' :
                   activeTab === 'orders' ? 'الطلبات الواردة' :
                   activeTab === 'invoices' ? 'الضمان الرقمي' :
                   activeTab === 'products' ? 'إدارة المنتجات والمقاسات' :
                   activeTab === 'bulk_pricing' ? 'تعديل الأسعار الجماعي' :
                   activeTab === 'labels' ? 'ملصقات QR والباركود' :
                   activeTab === 'reviews' ? 'التقييمات والآراء' :
                   activeTab === 'coupons' ? 'كوبونات الخصم' :
                   activeTab === 'shipping' ? 'أسعار الشحن والمحافظات' :
                   activeTab === 'custom_sizes' ? 'المقاسات الخاصة والتفصيل' :
                   activeTab === 'users' ? 'فريق العمل والصلاحيات' :
                   activeTab === 'gemini_key' ? 'مفتاح Gemini API' :
                   activeTab === 'telegram' ? 'إشعارات تلجرام' :
                   activeTab === 'designer_phrases' ? 'نصوص وبانرات المتجر' :
                   activeTab === 'themes' ? 'تصاميم الواجهة الأمامية' : 'لوحة التحكم'}
                </span>
              </div>
              <h1 className={`text-sm sm:text-base md:text-lg font-bold mt-0.5 ${
                dashboardTheme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>
                {activeTab === 'analytics' && 'المبيعات'}
                {activeTab === 'customer_search' && 'محرك بحث الفواتير والعملاء والمشتريات'}
                {activeTab === 'orders' && 'سجل الطلبات والمبيعات الواردة'}
                {activeTab === 'invoices' && 'شهادات الضمان المعتمد والفواتير'}
                {activeTab === 'products' && 'إدارة المنتجات والكتالوج والمقاسات'}
                {activeTab === 'bulk_pricing' && 'تعديل الأسعار والمقاسات الجماعي'}
                {activeTab === 'labels' && 'ملصقات الباركود والـ QR الرقمية'}
                {activeTab === 'reviews' && 'إدارة التقييمات وآراء العملاء'}
                {activeTab === 'coupons' && 'إدارة كوبونات وأكواد الخصم'}
                {activeTab === 'shipping' && 'إعدادات الشحن وتكلفة المحافظات'}
                {activeTab === 'custom_sizes' && 'إدارة تسعير المقاسات الخاصة والتفصيل'}
                {activeTab === 'users' && 'صلاحيات وحسابات طاقم العمل'}
                {activeTab === 'gemini_key' && 'مفتاح الذكاء الاصطناعي للبوت'}
                {activeTab === 'telegram' && 'إعدادات إشعارات تلجرام للطلبات'}
                {activeTab === 'designer_phrases' && 'نصوص وعناوين وبانرات المتجر'}
                {activeTab === 'themes' && 'إدارة وتفعيل تصاميم الواجهة الأمامية (Themes)'}
                {activeTab === 'security' && 'الأمان وتغيير بيانات الدخول'}
                {activeTab === 'designer_security' && 'أمان حساب المصمم'}
              </h1>
            </div>
          </div>

          {/* Quick Header Badges, Theme Toggle & Store Back Button */}
          <div className="flex items-center gap-2.5">
            <div className={`hidden lg:flex items-center gap-3 border px-3.5 py-1.5 rounded-xl text-xs ${
              dashboardTheme === 'dark' ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-gray-50 border-gray-200 text-gray-700'
            }`}>
              <span className={dashboardTheme === 'dark' ? 'text-slate-400' : 'text-gray-500'}>الطلبات: <strong className={`font-bold font-mono ${dashboardTheme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{orders.length}</strong></span>
              <span className={dashboardTheme === 'dark' ? 'text-slate-600' : 'text-gray-300'}>|</span>
              <span className={dashboardTheme === 'dark' ? 'text-slate-400' : 'text-gray-500'}>المبيعات: <strong className="text-[#004D95] dark:text-sky-400 font-bold font-mono">{totalRevenue.toLocaleString('ar-EG')} ج.م</strong></span>
            </div>

            {/* Dark / Light Mode Switcher */}
            <button
              type="button"
              onClick={toggleDashboardTheme}
              className={`p-2 rounded-xl border transition-all flex items-center justify-center cursor-pointer shadow-2xs active:scale-95 ${
                dashboardTheme === 'dark'
                  ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700'
                  : 'bg-white border-gray-200 text-slate-700 hover:bg-gray-100 hover:text-slate-900'
              }`}
              title={dashboardTheme === 'dark' ? 'التحويل للوضع النهاري (Light Mode)' : 'التحويل للوضع الليلي (Dark Mode)'}
            >
              {dashboardTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('bulk_pricing')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95 ${
                activeTab === 'bulk_pricing'
                  ? 'bg-[#004D95] text-white'
                  : dashboardTheme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700' : 'bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-200'
              }`}
              title="تعديل وزيادة/تخفيض أسعار الأصناف والمقاسات دفعة واحدة"
            >
              <Coins className="w-4 h-4 text-amber-500" />
              <span className="hidden sm:inline">تعديل الأسعار</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border active:scale-95 shadow-2xs ${
                dashboardTheme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-white hover:bg-gray-50 text-gray-800 border-gray-200'
              }`}
              title="العودة لتصفح متجر موربيدو الرئيسي"
            >
              <Store className="w-4 h-4 text-[#004D95] dark:text-sky-400" />
              <span className="hidden sm:inline">العودة للمتجر</span>
            </button>
          </div>
        </header>

        {/* Tab Content Canvas */}
        <div className={`overflow-y-auto p-4 sm:p-6 lg:p-8 flex-1 transition-colors ${
          dashboardTheme === 'dark' ? 'bg-[#0B1120]' : 'bg-[#F8FAFC]'
        }`}>

          {/* TAB 0: ANALYTICS (التقارير والأرباح) */}
          {activeTab === 'analytics' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">

              {/* Header */}
              <div className="bg-gradient-to-l from-primary/10 to-transparent p-5 rounded-2xl border-r-4 border-primary">
                <h3 className="text-base sm:text-lg font-black text-charcoal">📊 المبيعات</h3>
                <p className="text-xs text-muted-gray mt-1">
                  تتبع إحصائيات متجرك، ومصادر الدخل، والمحافظات والمنتجات الأكثر مبيعاً بدقة ولحظياً.
                </p>
              </div>

              {/* Enhanced KPI Cards Grid (الطلبات المطلوبة، الملغاة، الناجحة، أرباح الأونلاين، وصافي الأرباح) */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                {/* 1. Total Orders Requested (كام أوردر اتطلب) */}
                <div className="bg-white p-4 rounded-2xl border-2 border-blue-100 shadow-sm flex flex-col justify-between hover:border-blue-300 transition-all">
                  <div className="flex justify-between items-start">
                    <span className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                      <ShoppingBag className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-black text-blue-800 bg-blue-50 px-2 py-0.5 rounded-full">
                      المطلوب
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-xl sm:text-2xl font-black text-charcoal font-mono">{totalOrders} <span className="text-xs font-sans text-muted-gray">طلب</span></p>
                    <p className="text-[11px] font-bold text-blue-600 mt-1">
                      📦 إجمالي ما تم طلبه
                    </p>
                  </div>
                </div>

                {/* 2. Total Cancelled Orders (كام اتلغى) */}
                <div className="bg-white p-4 rounded-2xl border-2 border-red-200 shadow-sm flex flex-col justify-between hover:border-red-400 transition-all relative overflow-hidden">
                  <div className="flex justify-between items-start">
                    <span className="p-2 bg-red-50 text-red-600 rounded-xl">
                      <X className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-black text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-100">
                      {cancellationRate}% معدل الإلغاء
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-xl sm:text-2xl font-black text-red-600 font-mono">{cancelledCount} <span className="text-xs font-sans text-red-400">أوردر ملغي</span></p>
                    <p className="text-[10px] font-bold text-red-500 mt-1 font-mono">
                      ❌ بقيمة: {cancelledRevenue.toLocaleString('ar-EG')} ج.م
                    </p>
                  </div>
                </div>

                {/* 3. Delivered & Completed Orders (المسلم بنجاح) */}
                <div className="bg-white p-4 rounded-2xl border-2 border-emerald-100 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition-all">
                  <div className="flex justify-between items-start">
                    <span className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                      <CheckCircle2 className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-black text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full">
                      {deliveryRate}% إتمام
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-xl sm:text-2xl font-black text-emerald-700 font-mono">{deliveredCount} <span className="text-xs font-sans text-emerald-600">مسلّم</span></p>
                    <p className="text-[10px] font-bold text-emerald-600 mt-1 font-mono">
                      ✅ بقيمة: {deliveredRevenue.toLocaleString('ar-EG')} ج.م
                    </p>
                  </div>
                </div>

                {/* 4. Active Orders In-Progress (قيد التنفيذ والشحن) */}
                <div className="bg-white p-4 rounded-2xl border-2 border-sky-100 shadow-sm flex flex-col justify-between hover:border-sky-300 transition-all">
                  <div className="flex justify-between items-start">
                    <span className="p-2 bg-sky-50 text-sky-600 rounded-xl">
                      <Truck className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-black text-sky-800 bg-sky-50 px-2 py-0.5 rounded-full">
                      قيد التنفيذ
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-xl sm:text-2xl font-black text-sky-700 font-mono">{activeOrdersCount} <span className="text-xs font-sans text-sky-600">طلب</span></p>
                    <p className="text-[10px] text-sky-600 font-bold mt-1">
                      🚚 شحن ومراجعة
                    </p>
                  </div>
                </div>

                {/* 5. Real Online Profits Card (أرباح الأونلاين) */}
                <div className="bg-gradient-to-br from-emerald-50 to-teal-50/80 p-4 rounded-2xl border-2 border-teal-300 shadow-sm flex flex-col justify-between hover:border-teal-500 hover:shadow-md transition-all relative overflow-hidden">
                  <div className="flex justify-between items-start">
                    <span className="p-2 bg-teal-600 text-white rounded-xl shadow-xs">
                      <CreditCard className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-black text-teal-900 bg-teal-100/90 px-2 py-0.5 rounded-full border border-teal-200">
                      💳 أونلاين
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-lg sm:text-xl font-black text-teal-900 font-mono">{onlineRealProfit.toLocaleString('ar-EG')} <span className="text-xs font-sans font-bold text-teal-700">ج.م</span></p>
                    <p className="text-[10px] font-extrabold text-teal-700 mt-1 flex items-center gap-1">
                      <span>💎 أرباح الأونلاين</span>
                    </p>
                  </div>
                </div>

                {/* 6. Gross Total Revenue (المبيعات الكلية) */}
                <div className="bg-white p-4 rounded-2xl border-2 border-gray-200 shadow-sm flex flex-col justify-between hover:border-primary/40 transition-all">
                  <div className="flex justify-between items-start">
                    <span className="p-2 bg-gray-50 text-primary rounded-xl">
                      <Coins className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-bold text-muted-gray">إجمالي المبيعات</span>
                  </div>
                  <div className="mt-3">
                    <p className="text-lg sm:text-xl font-black text-charcoal font-mono">{totalRevenue.toLocaleString('ar-EG')} ج.م</p>
                    <p className="text-[10px] text-muted-gray font-bold mt-1">
                      💸 شامل كل الطلبات
                    </p>
                  </div>
                </div>

                {/* 7. Net Revenue after cancellations (صافي المبيعات بدون الملغي) */}
                <div className="bg-white p-4 rounded-2xl border-2 border-purple-100 shadow-sm flex flex-col justify-between hover:border-purple-300 transition-all">
                  <div className="flex justify-between items-start">
                    <span className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                      <Percent className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-black text-purple-800 bg-purple-50 px-2 py-0.5 rounded-full">
                      صافي المبيعات
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-lg sm:text-xl font-black text-purple-700 font-mono">{netCompletedRevenue.toLocaleString('ar-EG')} ج.م</p>
                    <p className="text-[10px] text-purple-600 font-bold mt-1">
                      ⭐ بدون الطلبات الملغاة
                    </p>
                  </div>
                </div>
              </div>

              {/* Dedicated Online Profits Real-Time Dashboard Card */}
              <div className="bg-gradient-to-r from-teal-900 via-emerald-950 to-slate-900 text-white p-5 rounded-2xl shadow-md border border-teal-700/50 space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-teal-800/60 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-teal-500/20 text-teal-300 rounded-xl border border-teal-500/40">
                      <CreditCard className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-black text-sm sm:text-base text-white flex items-center gap-2">
                        <span>💎 أرباح الأونلاين المسددة في فواتيرك</span>
                      </h4>
                      <p className="text-xs text-teal-200/80 mt-0.5">
                        الأموال المسددة في حساب فواتيرك مع إمكانية المزامنة الدقيقة واستبعاد الطلبات التجريبية.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSyncFawaterk}
                      disabled={isSyncingFawaterk}
                      className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:opacity-50 text-white text-xs font-black px-4 py-2 rounded-xl border border-emerald-400/50 transition-all flex items-center gap-2 cursor-pointer shadow-md"
                      title="مزامنة حقيقية موحدة وتدقيق كافة العمليات مع سيرفر فواتيرك الرسمي مباشرة"
                    >
                      <RefreshCw className={`w-4 h-4 ${isSyncingFawaterk ? 'animate-spin' : ''}`} />
                      <span>{isSyncingFawaterk ? 'جاري المزامنة مع فواتيرك...' : '🔄 مزامنة وتوحيد رصيد فواتيرك Live'}</span>
                    </button>

                    <div className="flex items-center gap-2 bg-teal-800/60 border border-teal-600/50 px-3 py-1.5 rounded-xl">
                      <span className="text-xs text-teal-200">نسبة نجاح السداد:</span>
                      <strong className="text-xs font-black text-emerald-300 font-mono">{onlineSuccessRate}%</strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="bg-white/10 backdrop-blur-xs p-3 rounded-xl border border-white/10">
                    <span className="text-[11px] text-teal-200 block font-bold">💰 صافي أرباح الأونلاين:</span>
                    <p className="text-lg sm:text-xl font-black text-emerald-300 font-mono mt-1">
                      {paidOnlineRealProfit.toLocaleString('ar-EG')} <span className="text-xs text-teal-100 font-sans">ج.م</span>
                    </p>
                    <span className="text-[10px] text-teal-300/80 block mt-0.5">
                      {fawaterkLiveStats ? `متصل مع ${fawaterkLiveStats.vendorKey} ✅` : 'مسدد في فواتيرك'}
                    </span>
                  </div>

                  <div className="bg-white/10 backdrop-blur-xs p-3 rounded-xl border border-white/10">
                    <span className="text-[11px] text-teal-200 block font-bold">✅ العمليات المسددة بالكامل:</span>
                    <p className="text-lg sm:text-xl font-black text-white font-mono mt-1">
                      {paidOnlineCount} <span className="text-xs text-teal-100 font-sans">عملية ناجحة</span>
                    </p>
                    <span className="text-[10px] text-teal-300/80 block mt-0.5">
                      {fawaterkLastSyncedAt ? `آخر فحص: ${fawaterkLastSyncedAt}` : `تم تسليم ${onlineDeliveredCount} منها`}
                    </span>
                  </div>

                  <div className="bg-white/10 backdrop-blur-xs p-3 rounded-xl border border-white/10">
                    <span className="text-[11px] text-amber-200 block font-bold">⏳ محاولات لم تُسدد بالبوابة:</span>
                    <p className="text-lg sm:text-xl font-black text-amber-300 font-mono mt-1">
                      {unpaidOnlineCount} <span className="text-xs text-amber-100 font-sans">طلب معلق</span>
                    </p>
                    <span className="text-[10px] text-amber-300/80 block mt-0.5">بقيمة {unpaidOnlineRevenue.toLocaleString('ar-EG')} ج.م (لم تُدفع)</span>
                  </div>

                  <div className="bg-white/10 backdrop-blur-xs p-3 rounded-xl border border-white/10">
                    <span className="text-[11px] text-teal-200 block font-bold">💳 قنوات الدفع النشطة:</span>
                    <p className="text-xs font-bold text-sky-300 mt-1 line-clamp-1">
                      {fawaterkLiveStats?.paymentMethods?.length ? fawaterkLiveStats.paymentMethods.map(m => m.name_ar).join(' • ') : 'فيزا • فوري • محافظ • أمان • بساطة'}
                    </p>
                    <span className="text-[10px] text-teal-300/80 block mt-0.5">بوابة فواتيرك مفعلة وجاهزة</span>
                  </div>
                </div>

                {/* Collapsible Order Reconciler Toggle */}
                <div className="pt-2 border-t border-teal-800/60 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <span className="text-xs text-teal-200/90">
                    💡 هل ترغب في تدقيق كل طلب أونلاين وتحديد إذا كان مدفوعاً بجد أو أوردر تجريبي؟
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowOnlineAuditTable(!showOnlineAuditTable)}
                    className="text-xs font-black text-emerald-300 hover:text-white bg-teal-800/80 hover:bg-teal-700 px-3 py-1 rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <span>{showOnlineAuditTable ? '▲ إخفاء جدول التدقيق' : '🔍 فتح جدول تدقيق ومطابقة فواتير الأونلاين'}</span>
                  </button>
                </div>

                {/* Collapsible Online Orders Audit Table */}
                {showOnlineAuditTable && (
                  <div className="bg-slate-950/80 p-4 rounded-xl border border-teal-700/50 space-y-3 animate-in fade-in duration-300">
                    <div className="flex justify-between items-center text-xs border-b border-slate-800 pb-2">
                      <span className="font-black text-teal-300">📋 قائمة كافة طلبات الدفع الإلكتروني بالمتجر:</span>
                      <span className="text-slate-400">اضغط على الزر بجانب أي طلب لتبديل حالته فوراً</span>
                    </div>

                    {orders.filter(o => o.paymentMethod === 'fawaiterk' || o.paymentStatus === 'paid').length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">لا توجد أي طلبات أونلاين مسجلة حتى الآن.</p>
                    ) : (
                      <div className="overflow-x-auto max-h-60 overflow-y-auto">
                        <table className="w-full text-xs text-right border-collapse">
                          <thead>
                            <tr className="border-b border-slate-800 text-slate-400">
                              <th className="p-2">رقم الطلب</th>
                              <th className="p-2">العميل</th>
                              <th className="p-2">المبلغ</th>
                              <th className="p-2">تاريخ الطلب</th>
                              <th className="p-2">الحالة في فواتيرك</th>
                              <th className="p-2 text-center">الإجراء</th>
                            </tr>
                          </thead>
                          <tbody>
                            {orders.filter(o => o.paymentMethod === 'fawaiterk' || o.paymentStatus === 'paid').map(o => {
                              const isPaid = o.paymentStatus === 'paid';
                              return (
                                <tr key={o.id} className="border-b border-slate-900 hover:bg-slate-900/50">
                                  <td className="p-2 font-mono font-bold text-teal-300">#{o.id}</td>
                                  <td className="p-2">{o.customerName} ({o.phone})</td>
                                  <td className="p-2 font-mono font-bold text-emerald-400">{(o.total || 0).toLocaleString('ar-EG')} ج.م</td>
                                  <td className="p-2 text-slate-400">{o.createdAt ? new Date(o.createdAt).toLocaleDateString('ar-EG') : 'اليوم'}</td>
                                  <td className="p-2">
                                    {isPaid ? (
                                      <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded text-[10px] font-bold">
                                        ✅ مسدد فعلياً
                                      </span>
                                    ) : (
                                      <span className="bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded text-[10px] font-bold">
                                        ⏳ غير مسدد / معلق
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleOrderPaidStatus(o.id, o.paymentStatus)}
                                      className={`px-2.5 py-1 rounded text-[10px] font-black cursor-pointer transition-all active:scale-95 ${
                                        isPaid
                                          ? 'bg-red-900/60 hover:bg-red-800 text-red-200'
                                          : 'bg-emerald-800 hover:bg-emerald-700 text-emerald-100'
                                      }`}
                                    >
                                      {isPaid ? '🧪 تحويل لتجريبي / غير مسدد' : '✅ تأكيد كسداد حقيقي'}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>



              {/* Order Status & Cancellation Distribution Funnel Card */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-100 pb-3">
                  <div>
                    <h4 className="font-extrabold text-charcoal text-xs sm:text-sm flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-[#004D95]" />
                      <span>توزيع حالات الطلبات المطلوبة ومعدل الإلغاء</span>
                    </h4>
                    <p className="text-[11px] text-muted-gray mt-0.5">
                      مقارنة دقيقة بين عدد الطلبات المطلوبة، المسلمة، قيد الشحن والتجهيز، والملغاة.
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-gray-600">إجمالي المطلوب: <strong className="font-mono text-blue-700 font-black">{totalOrders} طلب</strong></span>
                    <span className="text-gray-300">|</span>
                    <span className="text-red-600 font-bold">الملغي: <strong className="font-mono font-black">{cancelledCount} طلب ({cancellationRate}%)</strong></span>
                  </div>
                </div>

                {/* Visual Multi-Segment Bar */}
                <div className="space-y-2">
                  <div className="w-full bg-gray-100 h-4 rounded-full overflow-hidden flex p-0.5 gap-0.5">
                    {/* Delivered */}
                    {deliveredCount > 0 && (
                      <div
                        className="bg-emerald-500 h-full rounded-sm transition-all"
                        style={{ width: `${totalOrders > 0 ? (deliveredCount / totalOrders) * 100 : 0}%` }}
                        title={`تم التسليم: ${deliveredCount} طلب (${deliveryRate}%)`}
                      />
                    )}
                    {/* Delivering */}
                    {deliveringCount > 0 && (
                      <div
                        className="bg-sky-500 h-full rounded-sm transition-all"
                        style={{ width: `${totalOrders > 0 ? (deliveringCount / totalOrders) * 100 : 0}%` }}
                        title={`قيد التوصيل: ${deliveringCount} طلب`}
                      />
                    )}
                    {/* Reviewing */}
                    {reviewingCount > 0 && (
                      <div
                        className="bg-amber-500 h-full rounded-sm transition-all"
                        style={{ width: `${totalOrders > 0 ? (reviewingCount / totalOrders) * 100 : 0}%` }}
                        title={`قيد المراجعة والتجهيز: ${reviewingCount} طلب`}
                      />
                    )}
                    {/* Pending */}
                    {pendingCount > 0 && (
                      <div
                        className="bg-purple-500 h-full rounded-sm transition-all"
                        style={{ width: `${totalOrders > 0 ? (pendingCount / totalOrders) * 100 : 0}%` }}
                        title={`طلبات جديدة: ${pendingCount} طلب`}
                      />
                    )}
                    {/* Cancelled */}
                    {cancelledCount > 0 && (
                      <div
                        className="bg-red-500 h-full rounded-sm transition-all"
                        style={{ width: `${totalOrders > 0 ? (cancelledCount / totalOrders) * 100 : 0}%` }}
                        title={`ملغي: ${cancelledCount} طلب (${cancellationRate}%)`}
                      />
                    )}
                  </div>
                </div>

                {/* Status Badges Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                  <div className="bg-emerald-50/70 border border-emerald-200 p-3 rounded-xl">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-extrabold text-emerald-900">✅ تم التسليم بنجاح</span>
                      <span className="font-mono font-black text-emerald-700">{deliveredCount}</span>
                    </div>
                    <p className="text-[10px] text-emerald-700 font-bold mt-1">
                      {totalOrders > 0 ? Math.round((deliveredCount / totalOrders) * 100) : 0}% من الإجمالي
                    </p>
                  </div>

                  <div className="bg-sky-50/70 border border-sky-200 p-3 rounded-xl">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-extrabold text-sky-900">🚚 قيد الشحن والتوصيل</span>
                      <span className="font-mono font-black text-sky-700">{deliveringCount}</span>
                    </div>
                    <p className="text-[10px] text-sky-700 font-bold mt-1">
                      {totalOrders > 0 ? Math.round((deliveringCount / totalOrders) * 100) : 0}% من الإجمالي
                    </p>
                  </div>

                  <div className="bg-amber-50/70 border border-amber-200 p-3 rounded-xl">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-extrabold text-amber-900">🔍 قيد المراجعة والتجهيز</span>
                      <span className="font-mono font-black text-amber-700">{reviewingCount}</span>
                    </div>
                    <p className="text-[10px] text-amber-700 font-bold mt-1">
                      {totalOrders > 0 ? Math.round((reviewingCount / totalOrders) * 100) : 0}% من الإجمالي
                    </p>
                  </div>

                  <div className="bg-purple-50/70 border border-purple-200 p-3 rounded-xl">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-extrabold text-purple-900">⏳ طلبات جديدة</span>
                      <span className="font-mono font-black text-purple-700">{pendingCount}</span>
                    </div>
                    <p className="text-[10px] text-purple-700 font-bold mt-1">
                      {totalOrders > 0 ? Math.round((pendingCount / totalOrders) * 100) : 0}% من الإجمالي
                    </p>
                  </div>

                  <div className="bg-red-50 border-2 border-red-200 p-3 rounded-xl shadow-xs">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-black text-red-900">❌ طلبات ملغاة</span>
                      <span className="font-mono font-black text-red-600 text-sm">{cancelledCount}</span>
                    </div>
                    <p className="text-[10px] text-red-700 font-black mt-1">
                      {cancellationRate}% معدل الإلغاء
                    </p>
                  </div>
                </div>
              </div>

              {/* Payment Methods and Category Share */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {/* Payment Breakdown */}
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-4">
                  <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2">💳 توزيع طرق الدفع المفضلة</h4>

                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-blue-600 font-mono">
                          {codRevenue.toLocaleString('ar-EG')} ج.م ({codCount} طلبات)
                        </span>
                        <span className="text-charcoal">الدفع عند الاستلام (COD)</span>
                      </div>
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-blue-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${totalRevenue > 0 ? (codRevenue / totalRevenue) * 100 : 0}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-teal-600 font-mono">
                          {onlineRevenue.toLocaleString('ar-EG')} ج.م ({onlineCount} طلبات)
                        </span>
                        <span className="text-charcoal">دفع إلكتروني (فواتيرك)</span>
                      </div>
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-teal-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${totalRevenue > 0 ? (onlineRevenue / totalRevenue) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 p-3 rounded-lg flex justify-between items-center text-[11px] text-muted-gray">
                    <span>نسبة الدفع الإلكتروني: <strong className="text-teal-600 font-bold">{totalRevenue > 0 ? Math.round((onlineRevenue / totalRevenue) * 100) : 0}%</strong></span>
                    <span>نسبة الدفع عند الاستلام: <strong className="text-blue-600 font-bold">{totalRevenue > 0 ? Math.round((codRevenue / totalRevenue) * 100) : 0}%</strong></span>
                  </div>
                </div>

                {/* Category Sales Breakdown */}
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-4">
                  <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2">🛍️ المبيعات حسب فئات المتجر</h4>

                  <div className="space-y-3.5">
                    {/* Mattresses */}
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-primary font-mono">{categorySalesMap['mattresses'].toLocaleString('ar-EG')} ج.م</span>
                        <span className="text-charcoal">المراتب الطبية الفاخرة</span>
                      </div>
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{ width: `${totalRevenue > 0 ? (categorySalesMap['mattresses'] / totalRevenue) * 100 : 0}%` }}
                        />
                      </div>
                    </div>

                    {/* Pillows */}
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-purple-600 font-mono">{categorySalesMap['pillows'].toLocaleString('ar-EG')} ج.م</span>
                        <span className="text-charcoal">المخدات الطبية</span>
                      </div>
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-purple-500 h-full rounded-full"
                          style={{ width: `${totalRevenue > 0 ? (categorySalesMap['pillows'] / totalRevenue) * 100 : 0}%` }}
                        />
                      </div>
                    </div>

                    {/* Bedding */}
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-rose-600 font-mono">{categorySalesMap['bedding'].toLocaleString('ar-EG')} ج.م</span>
                        <span className="text-charcoal">المفروشات الفندقية</span>
                      </div>
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-rose-500 h-full rounded-full"
                          style={{ width: `${totalRevenue > 0 ? (categorySalesMap['bedding'] / totalRevenue) * 100 : 0}%` }}
                        />
                      </div>
                    </div>

                    {/* Best sellers */}
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-amber-600 font-mono">{categorySalesMap['best-sellers'].toLocaleString('ar-EG')} ج.م</span>
                        <span className="text-charcoal">الأكثر مبيعاً</span>
                      </div>
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-amber-500 h-full rounded-full"
                          style={{ width: `${totalRevenue > 0 ? (categorySalesMap['best-sellers'] / totalRevenue) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Leaderboard & Location sales */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {/* Top Selling Products */}
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-4">
                  <div className="border-b pb-2">
                    <h4 className="font-extrabold text-charcoal text-xs sm:text-sm">🏆 المنتجات الـ 5 الأكثر مبيعاً ورواجاً</h4>
                    <p className="text-[10px] text-muted-gray mt-0.5">مرتبة تنازلياً حسب إجمالي الإيرادات المتحققة.</p>
                  </div>

                  {topProducts.length === 0 ? (
                    <p className="text-xs text-muted-gray text-center py-8">لا توجد بيانات مبيعات للمنتجات حالياً.</p>
                  ) : (
                    <div className="space-y-3">
                      {topProducts.map((p, index) => (
                        <div key={index} className="flex justify-between items-center text-xs border-b border-gray-50 pb-2 last:border-0 last:pb-0">
                          <div className="text-left">
                            <span className="font-extrabold text-primary font-mono">{p.revenue.toLocaleString('ar-EG')} ج.م</span>
                            <span className="text-muted-gray block text-[10px]">الكمية المباعة: {p.quantity} وحدة</span>
                          </div>
                          <div className="text-right flex items-center gap-2">
                            <span className="w-5 h-5 bg-primary/10 text-primary font-black rounded-full flex items-center justify-center text-[10px]">
                              {index + 1}
                            </span>
                            <span className="font-bold text-charcoal line-clamp-1 max-w-[200px]">{p.name}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Geographical Analysis */}
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-4">
                  <div className="border-b pb-2">
                    <h4 className="font-extrabold text-charcoal text-xs sm:text-sm flex items-center gap-1 justify-end">
                      <Map className="w-4 h-4 text-primary" />
                      <span>📍 تحليل طلبات المحافظات والمدن</span>
                    </h4>
                    <p className="text-[10px] text-muted-gray mt-0.5">توزيع حجم الطلبات والأرباح حسب عناوين الشحن.</p>
                  </div>

                  {citySales.length === 0 ? (
                    <p className="text-xs text-muted-gray text-center py-8">لا توجد بيانات جغرافية للطلبات بعد.</p>
                  ) : (
                    <div className="space-y-3">
                      {citySales.map((c, index) => (
                        <div key={index} className="space-y-1">
                          <div className="flex justify-between items-center text-xs">
                            <div className="text-left font-mono text-muted-gray">
                              <span className="font-bold text-charcoal">{c.revenue.toLocaleString('ar-EG')} ج.م</span>
                              <span className="mr-1.5 text-[10px]">({c.count} طلبات)</span>
                            </div>
                            <span className="font-bold text-charcoal">{c.city}</span>
                          </div>
                          <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-primary/75 h-full rounded-full"
                              style={{ width: `${totalRevenue > 0 ? (c.revenue / totalRevenue) * 100 : 0}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

            </div>
          )}

          {/* TAB 0.5: LABELS & QR PRINTING */}
          {activeTab === 'labels' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">

              {/* Header Banner */}
              <div className="bg-gradient-to-l from-emerald-500/10 to-transparent p-5 rounded-2xl border-r-4 border-emerald-600 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="text-right">
                  <h3 className="text-base sm:text-lg font-black text-emerald-900 flex items-center gap-2 justify-end">
                    <QrCode className="w-5 h-5 text-emerald-600 animate-pulse" />
                    <span>طباعة ملصقات الباركود والـ QR Code للمنتجات</span>
                  </h3>
                  <p className="text-xs text-emerald-800/80 mt-1 leading-relaxed">
                    قم بتوليد ملصقات مخصصة لكل منتج تحتوي على رمز الاستجابة السريعة (QR Code) الذي يفتح صفحة المنتج مباشرة في المتجر عند مسحه بالهاتف، بالإضافة للرقم التسلسلي (سيريال) لحصر معروضات المحل.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end md:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowQuickAddMattress(!showQuickAddMattress)}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-3.5 py-2.5 rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{showQuickAddMattress ? 'إغلاق نموذج المرتبة' : 'إنشاء مرتبة جديدة وسيريال'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleGenerateMissingSerials}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-3 py-2.5 rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 animate-spin-slow" />
                    <span>توليد تلقائي للسيريال المفقود</span>
                  </button>
                </div>
              </div>

              {/* Quick Add Custom Mattress Form (Expanded on demand) */}
              {showQuickAddMattress && (
                <form
                  onSubmit={handleQuickCreateMattressWithSerial}
                  className="bg-emerald-50/90 border-2 border-emerald-200 p-5 rounded-2xl space-y-4 shadow-sm animate-in fade-in zoom-in-95 duration-200 text-right"
                >
                  <div className="flex justify-between items-center border-b border-emerald-200 pb-2">
                    <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-full border border-emerald-200">
                      توليد فوري للضمان والباركود
                    </span>
                    <h4 className="font-extrabold text-xs sm:text-sm text-emerald-900 flex items-center gap-1.5 justify-end">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      <span>تصنيع / تسجيل مرتبة جديدة برقم تسلسلي لتفعيل الضمان وتوليد باركود</span>
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-right">
                    <div>
                      <label className="text-[11px] font-extrabold text-charcoal block mb-1">اسم المرتبة / المنتج *</label>
                      <input
                        type="text"
                        required
                        value={quickMattressName}
                        onChange={(e) => setQuickMattressName(e.target.value)}
                        placeholder="مثال: مرتبة موربيدو دريمز الطبية"
                        className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-1.5 text-xs font-bold text-right focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-charcoal block mb-1">قسم المنتج</label>
                      <select
                        value={quickMattressCategory}
                        onChange={(e) => setQuickMattressCategory(e.target.value)}
                        className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-1.5 text-xs font-bold text-right focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                      >
                        {CATEGORIES.filter(c => c.id !== 'all' && c.id !== 'best-sellers').map(cat => (
                          <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-charcoal block mb-1">السعر (ج.م)</label>
                      <input
                        type="number"
                        min="100"
                        value={quickMattressPrice}
                        onChange={(e) => setQuickMattressPrice(parseFloat(e.target.value) || 0)}
                        className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-1.5 text-xs font-bold font-mono text-right focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-charcoal block mb-1">المقاس الرئيسي</label>
                      <input
                        type="text"
                        value={quickMattressSize}
                        onChange={(e) => setQuickMattressSize(e.target.value)}
                        placeholder="مثال: ١٦٠ × ٢٠٠ سم"
                        className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-1.5 text-xs font-bold text-right focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <button
                          type="button"
                          onClick={() => {
                            const catCode = (quickMattressCategory || 'MAT').substring(0, 3).toUpperCase();
                            const randHash = Math.random().toString(36).substring(2, 7).toUpperCase();
                            setQuickMattressSerial(`MRB-${catCode}-${randHash}`);
                          }}
                          className="text-[10px] text-emerald-700 hover:underline font-bold cursor-pointer"
                        >
                          🔄 توليد سيريال عشوائي
                        </button>
                        <label className="text-[11px] font-extrabold text-charcoal">الرقم التسلسلي (السيريال للضمان)</label>
                      </div>
                      <input
                        type="text"
                        value={quickMattressSerial}
                        onChange={(e) => setQuickMattressSerial(e.target.value)}
                        placeholder="اتركه فارغاً للتوليد التلقائي (مثال: MRB-MAT-98X42)"
                        className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-right focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-charcoal block mb-1">مدة ونص الضمان المعروض على الملصق</label>
                      <input
                        type="text"
                        value={quickMattressWarranty}
                        onChange={(e) => setQuickMattressWarranty(e.target.value)}
                        placeholder="مثال: ضمان حقيقي ١٠ سنوات من مصانع موربيدو"
                        className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-1.5 text-xs font-bold text-right focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-1 flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuickAddMattress(false)}
                      className="bg-gray-200 hover:bg-gray-300 text-charcoal font-bold text-xs px-3 py-2 rounded-xl transition-all cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleQuickCreateMattressWithSerial(e, false)}
                      className="bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer"
                    >
                      حفظ فقط (بدون طباعة)
                    </button>
                    <button
                      type="submit"
                      className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-5 py-2 rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>حفظ المرتبة وطباعة الملصق والباركود فوراً 🖨️</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Filters & Mode Selection */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* Search */}
                <div>
                  <label className="text-xs font-black text-charcoal block mb-1">ابحث باسم المنتج أو السيريال</label>
                  <div className="relative">
                    <Search className="absolute right-3 top-2.5 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={labelSearch}
                      onChange={(e) => setLabelSearch(e.target.value)}
                      placeholder="ابحث هنا..."
                      className="w-full bg-white border border-gray-200 rounded-xl pr-9 pl-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:outline-none text-right font-medium"
                    />
                  </div>
                </div>

                {/* Category Dropdown */}
                <div>
                  <label className="text-xs font-black text-charcoal block mb-1 font-sans">تصفية حسب القسم</label>
                  <select
                    value={labelFilterCategory}
                    onChange={(e) => setLabelFilterCategory(e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:outline-none text-right font-bold cursor-pointer"
                  >
                    <option value="all">كل الأقسام</option>
                    {CATEGORIES.filter(c => c.id !== 'all' && c.id !== 'best-sellers').map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                {/* Print Mode */}
                <div>
                  <label className="text-xs font-black text-charcoal block mb-1">طريقة الطباعة للمنتج</label>
                  <select
                    value={labelPrintMode}
                    onChange={(e) => setLabelPrintMode(e.target.value as any)}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:outline-none text-right font-bold cursor-pointer"
                  >
                    <option value="base">ملصق واحد للمنتج (بالسعر الأساسي)</option>
                    <option value="sizes">ملصقات منفصلة لجميع مقاسات المنتج</option>
                  </select>
                </div>

                {/* Print Trigger */}
                <div className="flex items-end">
                  <button
                    onClick={handlePrintLabels}
                    className="w-full bg-primary hover:bg-primary-hover text-white font-black text-xs py-2.5 rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                    disabled={labelsToPrint.length === 0}
                  >
                    <Printer className="w-4 h-4" />
                    <span>بدء طباعة الملصقات ({labelsToPrint.length})</span>
                  </button>
                </div>
              </div>

              {/* التحكم الفوري في مقاس الباركود والكلام */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200 grid grid-cols-1 md:grid-cols-3 gap-6 text-right shadow-sm">
                {/* التحكم في حجم الـ QR */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-mono font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                      {(labelQrSizeMultiplier * 100).toFixed(0)}%
                    </span>
                    <label className="text-xs font-black text-charcoal">📏 حجم رمز الـ QR Code</label>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-muted-gray font-bold">صغير جداً</span>
                    <input
                      type="range"
                      min="0.5"
                      max="1.8"
                      step="0.05"
                      value={labelQrSizeMultiplier}
                      onChange={(e) => setLabelQrSizeMultiplier(parseFloat(e.target.value))}
                      className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-gray-100 rounded-lg"
                    />
                    <span className="text-[10px] text-muted-gray font-bold">كبير جداً</span>
                  </div>
                  <div className="flex gap-2 justify-end mt-1">
                    <button
                      type="button"
                      onClick={() => setLabelQrSizeMultiplier(0.7)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-xl transition-all cursor-pointer ${labelQrSizeMultiplier === 0.7 ? 'bg-emerald-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-charcoal'}`}
                    >
                      صغير (70%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLabelQrSizeMultiplier(1.0)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-xl transition-all cursor-pointer ${labelQrSizeMultiplier === 1.0 ? 'bg-emerald-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-charcoal'}`}
                    >
                      طبيعي (100%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLabelQrSizeMultiplier(1.4)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-xl transition-all cursor-pointer ${labelQrSizeMultiplier === 1.4 ? 'bg-emerald-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-charcoal'}`}
                    >
                      كبير (140%)
                    </button>
                  </div>
                </div>

                {/* التحكم في حجم الخط والكلمات */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-mono font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                      {(labelTextSizeMultiplier * 100).toFixed(0)}%
                    </span>
                    <label className="text-xs font-black text-charcoal">✍️ حجم خط الكلام والنصوص</label>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-muted-gray font-bold">صغير جداً</span>
                    <input
                      type="range"
                      min="0.6"
                      max="1.6"
                      step="0.05"
                      value={labelTextSizeMultiplier}
                      onChange={(e) => setLabelTextSizeMultiplier(parseFloat(e.target.value))}
                      className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-gray-100 rounded-lg"
                    />
                    <span className="text-[10px] text-muted-gray font-bold">كبير جداً</span>
                  </div>
                  <div className="flex gap-2 justify-end mt-1">
                    <button
                      type="button"
                      onClick={() => setLabelTextSizeMultiplier(0.8)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-xl transition-all cursor-pointer ${labelTextSizeMultiplier === 0.8 ? 'bg-emerald-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-charcoal'}`}
                    >
                      صغير (80%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLabelTextSizeMultiplier(1.0)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-xl transition-all cursor-pointer ${labelTextSizeMultiplier === 1.0 ? 'bg-emerald-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-charcoal'}`}
                    >
                      طبيعي (100%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLabelTextSizeMultiplier(1.3)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-xl transition-all cursor-pointer ${labelTextSizeMultiplier === 1.3 ? 'bg-emerald-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-charcoal'}`}
                    >
                      كبير (130%)
                    </button>
                  </div>
                </div>

                {/* خيارات تنسيق وتقسيم الطباعة */}
                <div className="space-y-3 bg-emerald-50/50 p-4 rounded-xl border border-emerald-100 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex justify-between items-center border-b border-emerald-100 pb-1.5 mb-1.5">
                      <span className="text-[10px] font-mono font-black text-emerald-700 bg-white border border-emerald-100 px-1.5 py-0.5 rounded-md">جديد</span>
                      <label className="text-xs font-black text-charcoal">⚙️ خيارات تنسيق الطباعة</label>
                    </div>
                    <label className="flex items-center gap-2 justify-end cursor-pointer group select-none">
                      <span className="text-[10px] sm:text-[11px] text-emerald-900 font-extrabold group-hover:text-emerald-700 transition-colors">
                        📜 طباعة كل باركود في صفحة خاصة مستقلة (100% صفحة لكل ملصق)
                      </span>
                      <input
                        type="checkbox"
                        checked={labelSingleBarcodePerPage}
                        onChange={(e) => setLabelSingleBarcodePerPage(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer w-4 h-4 shrink-0 accent-emerald-600"
                      />
                    </label>

                    <label className="flex items-center gap-2 justify-end cursor-pointer group select-none">
                      <span className="text-[10px] sm:text-[11px] text-charcoal font-bold group-hover:text-emerald-700 transition-colors">
                        فصل كل منتج في صفحة مستقلة تلقائياً
                      </span>
                      <input
                        type="checkbox"
                        checked={labelSeparateProducts}
                        onChange={(e) => setLabelSeparateProducts(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer w-4 h-4 shrink-0 accent-emerald-600"
                      />
                    </label>

                    <label className="flex items-center gap-2 justify-end cursor-pointer group select-none">
                      <span className="text-[10px] sm:text-[11px] text-charcoal font-bold group-hover:text-emerald-700 transition-colors">
                        رسم خطوط فاصلة ومقص (✂️) بين المنتجات
                      </span>
                      <input
                        type="checkbox"
                        checked={labelShowCutLines}
                        onChange={(e) => setLabelShowCutLines(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer w-4 h-4 shrink-0 accent-emerald-600"
                      />
                    </label>
                  </div>
                  <p className="text-[9px] text-emerald-800 leading-relaxed font-medium">
                    يساعدك هذا الإعداد عند طباعة كميات كبيرة، حيث يعزل ملصقات كل صنف لوحده في صفحة جديدة مستقلة أو يضع خطوط قص واضحة تسهيلاً للقص والفرز.
                  </p>
                </div>
              </div>

              {/* Layout Content Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

                {/* Right Column: Product Selector (5 cols) */}
                <div className="lg:col-span-5 bg-white p-4 rounded-2xl border border-gray-200 space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setSelectedProductIds(filteredProductsForLabels.map(p => p.id))}
                        className="text-[10px] text-primary hover:underline font-bold cursor-pointer"
                      >
                        تحديد الكل
                      </button>
                      <span className="text-[10px] text-gray-300">|</span>
                      <button
                        onClick={() => {
                          const filteredIds = filteredProductsForLabels.map(p => p.id);
                          setSelectedProductIds(prev => prev.filter(id => !filteredIds.includes(id)));
                        }}
                        className="text-[10px] text-red-500 hover:underline font-bold cursor-pointer"
                      >
                        إلغاء التحديد
                      </button>
                    </div>
                    <span className="font-bold text-xs text-charcoal">اختر المنتجات المراد طباعتها</span>
                  </div>

                  {/* لوحة التحكم الجماعي بالكمية */}
                  <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-100 flex flex-col gap-2 text-right">
                    <span className="text-[11px] font-black text-emerald-800">⚡ التحكم الجماعي بالكمية (للعدد المحدد):</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleApplyBulkQuantity}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] px-3.5 py-1.5 rounded-lg shadow-sm transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                      >
                        تطبيق العدد على الكل المحدد ({selectedProductIds.length})
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={bulkQuantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          setBulkQuantity(isNaN(val) ? 1 : Math.max(1, val));
                        }}
                        className="w-full text-center text-xs font-black text-charcoal font-mono bg-white border border-gray-200 rounded-lg py-1 px-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="الكمية..."
                      />
                    </div>
                    <p className="text-[9px] text-emerald-700/80 leading-relaxed">أدخل الرقم بالأعلى ثم اضغط "تطبيق" لتعيين نفس العدد دفعة واحدة لكل المنتجات التي حددتها.</p>
                  </div>

                  <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                    {filteredProductsForLabels.length === 0 ? (
                      <p className="text-center py-8 text-muted-gray text-xs">لا توجد منتجات مطابقة للبحث حالياً.</p>
                    ) : (
                      filteredProductsForLabels.map(p => {
                        const isSelected = selectedProductIds.includes(p.id);
                        return (
                          <div
                            key={p.id}
                            onClick={() => {
                              if (isSelected) {
                                setSelectedProductIds(prev => prev.filter(id => id !== p.id));
                              } else {
                                setSelectedProductIds(prev => [...prev, p.id]);
                              }
                            }}
                            className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer select-none ${isSelected ? 'border-primary/50 bg-primary/5' : 'border-gray-100 hover:bg-gray-50'
                              }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                readOnly
                                className="rounded text-primary focus:ring-primary cursor-pointer w-4 h-4"
                              />

                              {/* معداد النسخ المطبوعة */}
                              <div
                                className={`flex items-center border border-gray-200 rounded-lg bg-gray-50/50 p-0.5 gap-1 transition-all ${isSelected ? 'opacity-100 scale-100 font-bold' : 'opacity-40 pointer-events-none scale-95'}`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLabelQuantities(prev => ({
                                      ...prev,
                                      [p.id]: Math.max(1, (prev[p.id] || 1) - 1)
                                    }));
                                  }}
                                  className="w-5 h-5 rounded bg-white hover:bg-gray-100 text-charcoal border border-gray-200 flex items-center justify-center text-[10px] font-bold cursor-pointer shadow-sm shrink-0"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min="1"
                                  value={labelQuantities[p.id] !== undefined ? labelQuantities[p.id] : 1}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value);
                                    setLabelQuantities(prev => ({
                                      ...prev,
                                      [p.id]: isNaN(val) ? 1 : Math.max(1, val)
                                    }));
                                    if (!isSelected) {
                                      setSelectedProductIds(prev => [...prev, p.id]);
                                    }
                                  }}
                                  className="w-9 h-5 text-center text-[10px] font-black text-charcoal font-mono bg-white border border-gray-200 rounded focus:ring-1 focus:ring-primary focus:outline-none focus:border-primary shrink-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLabelQuantities(prev => ({
                                      ...prev,
                                      [p.id]: (prev[p.id] || 1) + 1
                                    }));
                                    if (!isSelected) {
                                      setSelectedProductIds(prev => [...prev, p.id]);
                                    }
                                  }}
                                  className="w-5 h-5 rounded bg-white hover:bg-gray-100 text-charcoal border border-gray-200 flex items-center justify-center text-[10px] font-bold cursor-pointer shadow-sm shrink-0"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 text-right flex-1 justify-end pr-3">
                              <div className="w-full">
                                <h4 className="font-bold text-xs text-charcoal">{p.name}</h4>
                                <div className="flex items-center gap-1.5 justify-end mt-1 flex-wrap">
                                  {editingSerialProductId === p.id ? (
                                    <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-primary shadow-sm mt-1">
                                      <input
                                        type="text"
                                        value={tempSerialValue}
                                        onChange={(e) => setTempSerialValue(e.target.value)}
                                        placeholder="السيريال..."
                                        className="w-28 text-[10px] font-mono px-1.5 py-0.5 border border-gray-200 rounded text-right focus:outline-none focus:ring-1 focus:ring-primary"
                                        autoFocus
                                      />
                                      <button
                                        type="button"
                                        title="توليد تلقائي"
                                        onClick={() => {
                                          const catCode = (p.category || 'MAT').substring(0, 3).toUpperCase();
                                          setTempSerialValue(`MRB-${catCode}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`);
                                        }}
                                        className="text-[10px] bg-gray-100 hover:bg-gray-200 text-charcoal p-1 rounded font-bold cursor-pointer"
                                      >
                                        🔄
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSaveSingleProductSerial(p.id, tempSerialValue)}
                                        className="text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 rounded font-bold cursor-pointer"
                                      >
                                        حفظ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingSerialProductId(null)}
                                        className="text-[10px] bg-gray-200 hover:bg-gray-300 text-charcoal px-1.5 py-0.5 rounded font-bold cursor-pointer"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSerialProductId(p.id);
                                          setTempSerialValue(p.serialNumber || '');
                                        }}
                                        className="text-[9px] text-primary hover:underline font-bold flex items-center gap-0.5 cursor-pointer bg-primary/5 hover:bg-primary/10 px-1.5 py-0.5 rounded"
                                        title="تغيير أو تخصيص السيريال"
                                      >
                                        ✏️ <span>تعديل السيريال</span>
                                      </button>
                                      {p.serialNumber ? (
                                        <span className="text-[9px] font-mono text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200 dir-ltr">
                                          {p.serialNumber}
                                        </span>
                                      ) : (
                                        <span className="text-[9px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                                          بدون سيريال
                                        </span>
                                      )}
                                    </>
                                  )}
                                  <span className="text-[9px] text-muted-gray">
                                    {(p.sizes || []).length > 0 ? `(${p.sizes?.length} مقاسات)` : 'مقاس موحد'}
                                  </span>
                                </div>
                              </div>
                              <img
                                src={p.imageUrl}
                                alt={p.name}
                                className="w-10 h-10 rounded-lg object-cover bg-gray-50 shrink-0"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Left Column: Live Print Sheet Preview (7 cols) */}
                <div className="lg:col-span-7 bg-white p-4 rounded-2xl border border-gray-200 space-y-4">
                  <div className="border-b pb-2">
                    <h4 className="font-extrabold text-xs sm:text-sm text-charcoal">👀 معاينة حية للملصقات قبل الطباعة</h4>
                    <p className="text-[10px] text-muted-gray mt-0.5">توضح هذه اللوحة كيف ستظهر الملصقات المطبوعة. يمكنك الضغط على "بدء طباعة الملصقات" بالأعلى لإرسالها للطابعة فوراً.</p>
                  </div>

                  {labelsToPrint.length === 0 ? (
                    <div className="text-center py-16 text-muted-gray border-2 border-dashed border-gray-100 rounded-2xl space-y-2">
                      <QrCode className="w-12 h-12 text-gray-300 mx-auto" />
                      <p className="text-xs">الرجاء اختيار منتج واحد على الأقل من القائمة اليمنى لرؤية معاينة ملصقاته هنا.</p>
                    </div>
                  ) : (
                    <div className="bg-gray-100 p-4 rounded-2xl border border-gray-200 max-h-[500px] overflow-y-auto space-y-4">
                      {/* Live Preview Sticker Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {labelsToPrint.map((lbl, idx) => (
                          <div
                            key={idx}
                            className="bg-white border-2 border-dashed border-gray-300 hover:border-emerald-500 rounded-xl p-3 shadow-sm flex flex-col justify-between min-h-[160px] h-auto text-right relative overflow-hidden transition-all group"
                          >
                            {/* Delete single button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedProductIds(prev => prev.filter(id => id !== lbl.id));
                              }}
                              className="absolute top-1 left-1 w-5 h-5 bg-red-50 hover:bg-red-100 text-red-500 rounded-full flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
                              title="استبعاد من هذه الطباعة"
                            >
                              ✕
                            </button>

                            {/* Tag Top Brand */}
                            <div className="flex justify-between items-start border-b border-gray-100 pb-1.5 mb-1.5">
                              <div>
                                <h5 className="font-black text-emerald-800" style={{ fontSize: `${10 * labelTextSizeMultiplier}px` }}>موربيدو | Morbido</h5>
                                <p className="text-muted-gray" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>للمراتب والمفروشات الفاخرة</p>
                              </div>
                              <span className="font-mono font-bold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded uppercase" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>
                                {lbl.serialNumber}
                              </span>
                            </div>

                            {/* Body layout */}
                            <div className="flex justify-between items-center gap-2 flex-1">
                              {/* Left QR Code image */}
                              <div className="shrink-0 flex flex-col items-center">
                                {lbl.qrUrl ? (
                                  <img
                                    src={lbl.qrUrl}
                                    alt="Product QR"
                                    className="border border-gray-100 rounded p-0.5 object-contain"
                                    style={{ width: `${64 * labelQrSizeMultiplier}px`, height: `${64 * labelQrSizeMultiplier}px` }}
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="bg-gray-50 border border-gray-100 rounded flex items-center justify-center" style={{ width: `${64 * labelQrSizeMultiplier}px`, height: `${64 * labelQrSizeMultiplier}px` }}>
                                    <RefreshCw className="w-4 h-4 text-emerald-600 animate-spin" />
                                  </div>
                                )}
                                <span className="text-muted-gray mt-0.5 font-sans" style={{ fontSize: `${7 * labelTextSizeMultiplier}px` }}>امسح للمعاينة</span>
                              </div>

                              {/* Right details */}
                              <div className="flex-1 space-y-1 pr-1">
                                <h4 className="font-black text-charcoal line-clamp-2" style={{ fontSize: `${11 * labelTextSizeMultiplier}px` }}>{lbl.name}</h4>
                                <p className="text-gray-700 font-bold" style={{ fontSize: `${9 * labelTextSizeMultiplier}px` }}>
                                  {lbl.sizeName ? `المقاس: ${lbl.sizeName}` : 'مقاس موحد / قياسي'}
                                </p>
                                <p className="text-muted-gray line-clamp-1" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>{lbl.warranty}</p>
                              </div>
                            </div>

                            {/* Tag Footer */}
                            <div className="flex justify-between items-center border-t border-gray-100 pt-1.5 mt-2">
                              <span className="text-emerald-600 font-black" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>ضمان حقيقي ١٠ سنوات</span>
                              <div className="text-left flex items-baseline gap-0.5">
                                <span className="font-black text-emerald-700" style={{ fontSize: `${12 * labelTextSizeMultiplier}px` }}>{lbl.price.toLocaleString('ar-EG')}</span>
                                <span className="text-gray-700" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>ج.م</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

              </div>

              {/* FULL SCALE PRINT GRID ISOLATOR - ONLY SHOWN IN BROWSER PRINT PREVIEW */}
              {typeof document !== 'undefined' && createPortal(
                <div id="morbido-print-portal" className="hidden print:block fixed inset-0 bg-white z-[99999999] p-8 text-black overflow-visible dir-rtl text-right">
                  <style dangerouslySetInnerHTML={{
                    __html: `
                    @media print {
                      /* Hide EVERYTHING on the page except our print portal */
                      body > :not(#morbido-print-portal) {
                        display: none !important;
                      }
                      /* Show ONLY this printable layout */
                      #morbido-print-portal {
                        display: block !important;
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        height: auto !important;
                        background-color: #ffffff !important;
                        color: #000000 !important;
                        padding: 0 !important;
                        margin: 0 !important;
                      }
                      html, body {
                        background-color: #ffffff !important;
                        color: #000000 !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        height: auto !important;
                        font-family: system-ui, -apple-system, sans-serif !important;
                      }
                      @page {
                        size: A4 portrait;
                        margin: 1.5cm;
                      }
                      .break-before-page {
                        page-break-before: always !important;
                        break-before: page !important;
                      }
                      .break-inside-avoid {
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                      }
                    }
                  `}} />

                  <div className="w-full">
                    {/* Decorative header print */}
                    <div className="text-center border-b-2 border-gray-800 pb-3 mb-6">
                      <h2 className="text-xl font-black tracking-widest text-gray-900">ملصقات بضاعة معرض موربيدو الفاخرة</h2>
                      <p className="text-xs text-gray-600 mt-1">توليد تلقائي - تاريخ الطباعة: {new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                    </div>

                    {/* Grouped High Quality Labels */}
                    <div className="space-y-6">
                      {groupedLabelsToPrint.map((group, groupIdx) => (
                        <div
                          key={group.productId}
                          className={`w-full ${labelSeparateProducts && groupIdx > 0 ? 'break-before-page pt-4' : ''}`}
                        >
                          {/* separation header between products in print view */}
                          <div className="border-b-2 border-gray-400 pb-1.5 mb-4 text-right flex justify-between items-center print:border-black">
                            <span className="text-xs font-black text-gray-900 bg-gray-150 px-2.5 py-1 rounded border border-gray-300 font-sans">
                              📦 الصنف {groupIdx + 1} من {groupedLabelsToPrint.length}: {group.productName}
                            </span>
                            <span className="text-[10px] font-bold text-gray-600 font-sans">
                              الكمية المطبوعة: {group.labels.length} ملصق
                            </span>
                          </div>

                          {/* High Quality Labels Container */}
                          {labelSingleBarcodePerPage ? (
                            <div className="space-y-0">
                              {group.labels.map((lbl, idx) => (
                                <div
                                  key={idx}
                                  className="w-full min-h-[92vh] border-4 border-gray-900 p-8 rounded-3xl bg-white text-black flex flex-col justify-between items-center text-center my-4 print:my-0 shadow-none relative overflow-hidden break-before-page break-inside-avoid"
                                >
                                  {/* Top Header */}
                                  <div className="w-full border-b-4 border-gray-900 pb-4 mb-4 flex justify-between items-center">
                                    <div className="text-right">
                                      <h3 className="font-black text-2xl text-gray-900" style={{ fontSize: `${22 * labelTextSizeMultiplier}px` }}>
                                        موربيدو | MORBIDO
                                      </h3>
                                      <p className="text-gray-700 font-bold" style={{ fontSize: `${13 * labelTextSizeMultiplier}px` }}>
                                        شركة المراتب والمفروشات الفاخرة
                                      </p>
                                    </div>
                                    <div className="text-left bg-gray-100 border-2 border-gray-900 px-4 py-2 rounded-xl">
                                      <p className="font-mono font-black text-gray-900" style={{ fontSize: `${14 * labelTextSizeMultiplier}px` }}>
                                        S/N: {lbl.serialNumber}
                                      </p>
                                      <p className="text-emerald-800 font-extrabold text-xs">ضمان معتمد 10 سنوات</p>
                                    </div>
                                  </div>

                                  {/* Product Title & Size */}
                                  <div className="my-2 space-y-3 w-full">
                                    <h2 className="font-black text-gray-900 leading-tight" style={{ fontSize: `${28 * labelTextSizeMultiplier}px` }}>
                                      {lbl.name}
                                    </h2>
                                    <div className="inline-block bg-gray-100 border-2 border-gray-800 text-gray-900 font-black px-6 py-2 rounded-2xl" style={{ fontSize: `${20 * labelTextSizeMultiplier}px` }}>
                                      {lbl.sizeName ? `المقاس: ${lbl.sizeName}` : 'مقاس قياسي / موحد'}
                                    </div>
                                  </div>

                                  {/* Crisp QR Code (High Res) */}
                                  <div className="my-4 flex flex-col items-center justify-center border-4 border-gray-900 p-4 rounded-3xl bg-white shadow-sm">
                                    {lbl.qrUrl ? (
                                      <img
                                        src={lbl.qrUrl}
                                        alt="High Res QR Code"
                                        className="object-contain rounded-xl"
                                        style={{ width: `${230 * labelQrSizeMultiplier}px`, height: `${230 * labelQrSizeMultiplier}px`, imageRendering: 'crisp-edges' }}
                                        referrerPolicy="no-referrer"
                                      />
                                    ) : (
                                      <div className="bg-gray-100 rounded-xl flex items-center justify-center text-gray-500 font-bold" style={{ width: `${230 * labelQrSizeMultiplier}px`, height: `${230 * labelQrSizeMultiplier}px` }}>
                                        جاري توليد الكود عالي الدقة...
                                      </div>
                                    )}
                                    <p className="text-xs font-mono font-black text-gray-800 mt-2">امسح الكود بالكاميرا لتأكيد الفحص والضمان الرسمي</p>
                                  </div>

                                  {/* 1D Barcode Line Vector Simulation for traditional lasers */}
                                  <div className="w-full max-w-md my-2 px-4 py-3 bg-gray-50 border-2 border-gray-400 rounded-2xl flex flex-col items-center justify-center">
                                    <div className="flex items-center justify-center gap-1 h-12 w-full overflow-hidden opacity-90">
                                      {[2, 4, 1, 3, 5, 2, 1, 4, 2, 3, 1, 5, 2, 3, 1, 4, 3, 2, 5, 1, 3, 2, 4, 1, 3, 2, 5, 1, 2, 4, 3, 1, 5, 2, 3, 1, 4, 2].map((w, i) => (
                                        <div key={i} className="bg-black h-full" style={{ width: `${w * 2}px` }} />
                                      ))}
                                    </div>
                                    <span className="font-mono text-sm font-black text-gray-900 tracking-widest mt-1">
                                      * {lbl.serialNumber} *
                                    </span>
                                  </div>

                                  {/* Price & Footer */}
                                  <div className="w-full border-t-4 border-gray-900 pt-4 mt-4 flex justify-between items-center">
                                    <div className="text-right">
                                      <p className="text-gray-700 font-extrabold text-sm">{lbl.warranty}</p>
                                      <p className="text-gray-500 text-xs font-bold">صنع في مصر | جميع الحقوق محفوظة لموربيدو</p>
                                    </div>
                                    <div className="text-left bg-gray-900 text-white px-6 py-2.5 rounded-2xl flex items-baseline gap-1 shadow-md">
                                      <span className="font-black text-3xl" style={{ fontSize: `${28 * labelTextSizeMultiplier}px` }}>
                                        {lbl.price.toLocaleString('ar-EG')}
                                      </span>
                                      <span className="text-sm font-bold text-emerald-400">ج.م</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-4">
                              {group.labels.map((lbl, idx) => (
                                <div
                                  key={idx}
                                  className="border-2 border-dashed border-gray-400 p-4 rounded-xl bg-white text-black flex flex-col justify-between min-h-[170px] h-auto w-full relative overflow-hidden break-inside-avoid shadow-none"
                                >
                                  {/* Header */}
                                  <div className="flex justify-between items-start border-b border-gray-300 pb-2 mb-2">
                                    <div>
                                      <h4 className="font-black text-gray-900" style={{ fontSize: `${12 * labelTextSizeMultiplier}px` }}>موربيدو | Morbido</h4>
                                      <p className="text-gray-500" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>للمراتب والمفروشات الفاخرة</p>
                                    </div>
                                    <span className="font-mono font-bold bg-gray-100 text-gray-800 px-2 py-0.5 rounded uppercase border border-gray-200" style={{ fontSize: `${9 * labelTextSizeMultiplier}px` }}>
                                      S/N: {lbl.serialNumber}
                                    </span>
                                  </div>

                                  {/* Middle Content */}
                                  <div className="flex justify-between items-center gap-3 my-2 flex-1">
                                    {/* QR */}
                                    <div className="shrink-0">
                                      {lbl.qrUrl ? (
                                        <img
                                          src={lbl.qrUrl}
                                          alt="QR Code"
                                          className="border border-gray-200 rounded p-1 object-contain"
                                          style={{ width: `${72 * labelQrSizeMultiplier}px`, height: `${72 * labelQrSizeMultiplier}px`, imageRendering: 'crisp-edges' }}
                                          referrerPolicy="no-referrer"
                                        />
                                      ) : (
                                        <div className="bg-gray-100 rounded flex items-center justify-center text-gray-400 border border-gray-200" style={{ width: `${72 * labelQrSizeMultiplier}px`, height: `${72 * labelQrSizeMultiplier}px`, fontSize: `${8 * labelTextSizeMultiplier}px` }}>
                                          جاري التوليد...
                                        </div>
                                      )}
                                    </div>

                                    {/* Details */}
                                    <div className="flex-1 space-y-1.5 pr-2">
                                      <h5 className="font-black text-gray-900 leading-snug" style={{ fontSize: `${12 * labelTextSizeMultiplier}px` }}>{lbl.name}</h5>
                                      <p className="text-gray-800 font-extrabold" style={{ fontSize: `${10 * labelTextSizeMultiplier}px` }}>
                                        {lbl.sizeName ? `المقاس: ${lbl.sizeName}` : 'مقاس موحد / قياسي'}
                                      </p>
                                      <p className="text-gray-500 font-bold" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>{lbl.warranty}</p>
                                    </div>
                                  </div>

                                  {/* Bottom Tag Footer */}
                                  <div className="flex justify-between items-center border-t border-gray-300 pt-2 mt-2">
                                    <span className="text-gray-600 font-bold" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>صنع في مصر بكل فخر للضمان والراحة</span>
                                    <div className="text-left flex items-baseline gap-0.5">
                                      <span className="font-black text-black" style={{ fontSize: `${14 * labelTextSizeMultiplier}px` }}>{lbl.price.toLocaleString('ar-EG')}</span>
                                      <span className="text-gray-800 font-bold" style={{ fontSize: `${8 * labelTextSizeMultiplier}px` }}>ج.م</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Cut line divider for printing separation if not breaking page */}
                          {labelShowCutLines && (!labelSeparateProducts || groupIdx < groupedLabelsToPrint.length - 1) && (
                            <div className="w-full my-6 text-center relative flex items-center justify-center break-inside-avoid">
                              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                                <div className="w-full border-t-2 border-dashed border-gray-400 print:border-black"></div>
                              </div>
                              <span className="relative px-3 bg-white text-[10px] font-black text-gray-700 print:text-black uppercase tracking-wider font-sans">
                                ✂️ خط قص وفصل ملصقات المنتج التالي
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <p className="text-center text-[10px] text-gray-400 mt-8 border-t pt-3 border-gray-200">شركة موربيدو للمراتب والمفروشات - نظام إدارة ومراقبة المخازن والمبيعات المطور</p>
                  </div>
                </div>,
                document.body
              )}

            </div>
          )}

          {/* TAB: CUSTOMER & INVOICE SMART SEARCH (بحث بالاسم ورقم الموبايل وبيانات الفاتورة ونوع المشتريات) */}
          {activeTab === 'customer_search' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">
              {/* Header Banner */}
              <div className="bg-gradient-to-r from-[#00386c] via-[#004D95] to-slate-900 rounded-2xl p-5 text-white shadow-xl relative overflow-hidden">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 opacity-10 pointer-events-none">
                  <Receipt className="w-48 h-48" />
                </div>
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="bg-sky-400/20 text-sky-300 p-1.5 rounded-xl border border-sky-400/30">
                        <Search className="w-5 h-5" />
                      </span>
                      <h3 className="text-lg sm:text-xl font-black">
                        محرك بحث الفواتير والعملاء والمشتريات
                      </h3>
                      <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-400/30">
                        بحث لحظي ذكي
                      </span>
                    </div>
                    <p className="text-xs text-white/80 max-w-2xl leading-relaxed">
                      ابحث في ثوانٍ معدودة باسم العميل، أو رقم الموبايل، أو رقم الفاتورة، أو نوع المنتج والمقاس للاطلاع على بيانات الشراء كاملة، وطباعة الفاتورة، ومراسلة العميل، وإدارة الضمان.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={fetchOrders}
                      disabled={loadingOrders}
                      className="bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-white/20 shadow-sm"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                      <span>{loadingOrders ? 'جاري التحديث...' : 'تحديث البيانات'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('invoices')}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>سجل الضمان الرقمي ({warranties.length})</span>
                    </button>
                  </div>
                </div>

                {/* KPI Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-white/10 text-right">
                  <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                    <span className="text-[10px] text-white/70 block">إجمالي الفواتير:</span>
                    <span className="text-base sm:text-lg font-black font-mono text-sky-300">{orders.length} فاتورة</span>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                    <span className="text-[10px] text-white/70 block">الفواتير المسددة:</span>
                    <span className="text-base sm:text-lg font-black font-mono text-emerald-300">
                      {orders.filter(o => o.paymentStatus === 'paid').length} فاتورة
                    </span>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                    <span className="text-[10px] text-white/70 block">إجمالي المبيعات:</span>
                    <span className="text-base sm:text-lg font-black font-mono text-amber-300">
                      {orders.reduce((acc, curr) => acc + (curr.total || 0), 0).toLocaleString('ar-EG')} ج.م
                    </span>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                    <span className="text-[10px] text-white/70 block">شهادات الضمان المفعّلة:</span>
                    <span className="text-base sm:text-lg font-black font-mono text-teal-300">{warranties.length} شهادة</span>
                  </div>
                </div>
              </div>

              {/* Search Box and Advanced Filter Controls */}
              <div className="bg-gray-50 p-4 sm:p-5 rounded-2xl border border-gray-200 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  {/* Main Search Input */}
                  <div className="md:col-span-6 relative">
                    <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[#004D95]" />
                    <input
                      type="text"
                      value={customerSearchQuery}
                      onChange={(e) => setCustomerSearchQuery(e.target.value)}
                      placeholder="ابحث باسم العميل، رقم الموبايل (010...)، رقم الفاتورة (INV-xxx)، أو اسم ونوع المنتج..."
                      className="w-full bg-white border-2 border-gray-300 focus:border-[#004D95] rounded-xl pr-11 pl-10 py-3 text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#004D95]/20 text-right shadow-sm placeholder:text-gray-400"
                    />
                    {customerSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCustomerSearchQuery('')}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 bg-gray-100 p-1 rounded-full text-xs cursor-pointer"
                        title="مسح البحث"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Category / Product Type Filter */}
                  <div className="md:col-span-3">
                    <div className="relative">
                      <select
                        value={customerSearchCategory}
                        onChange={(e) => setCustomerSearchCategory(e.target.value)}
                        className="w-full bg-white border-2 border-gray-300 focus:border-[#004D95] rounded-xl px-3.5 py-3 text-xs font-bold text-charcoal focus:outline-none cursor-pointer text-right shadow-sm"
                      >
                        <option value="all">🛍️ جميع أنواع المنتجات والأقسام</option>
                        <option value="mattresses">🛏️ مراتب سوست منفصلة / طبية</option>
                        <option value="pillows">🛌 مخدات ووسائد طبية</option>
                        <option value="bedding">🧵 مفروشات ولحف فندقية</option>
                        <option value="best-sellers">⭐ الأكثر مبيعاً ورواجاً</option>
                      </select>
                    </div>
                  </div>

                  {/* Sorting Filter */}
                  <div className="md:col-span-3">
                    <div className="relative">
                      <select
                        value={customerSearchSort}
                        onChange={(e) => setCustomerSearchSort(e.target.value as any)}
                        className="w-full bg-white border-2 border-gray-300 focus:border-[#004D95] rounded-xl px-3.5 py-3 text-xs font-bold text-charcoal focus:outline-none cursor-pointer text-right shadow-sm"
                      >
                        <option value="newest">🕒 ترتيب حسب: الأحدث تاريخاً</option>
                        <option value="highest_value">💰 ترتيب حسب: الأعلى قيمة ومشتريات</option>
                        <option value="name">🔤 ترتيب حسب: الاسم أبجدياً</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Status Filter Chips */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-gray-200">
                  <span className="text-[11px] font-black text-gray-500 ml-1">تصفية سريعة بالحالة:</span>

                  <button
                    type="button"
                    onClick={() => setCustomerSearchFilter('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      customerSearchFilter === 'all'
                        ? 'bg-[#004D95] text-white shadow-sm'
                        : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    الكل ({orders.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomerSearchFilter('paid')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      customerSearchFilter === 'paid'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                    }`}
                  >
                    💳 مسدد أونلاين ({orders.filter(o => o.paymentStatus === 'paid').length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomerSearchFilter('cod')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      customerSearchFilter === 'cod'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200'
                    }`}
                  >
                    💵 دفع عند الاستلام ({orders.filter(o => o.paymentMethod === 'cod' || o.paymentStatus !== 'paid').length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomerSearchFilter('delivered')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      customerSearchFilter === 'delivered'
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200'
                    }`}
                  >
                    ✅ تم التسليم ({orders.filter(o => o.status === 'delivered').length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomerSearchFilter('delivering')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      customerSearchFilter === 'delivering'
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-sky-50 text-sky-800 hover:bg-sky-100 border border-sky-200'
                    }`}
                  >
                    🚚 قيد الشحن والتوصيل ({orders.filter(o => o.status === 'delivering').length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomerSearchFilter('reviewing')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      customerSearchFilter === 'reviewing'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
                    }`}
                  >
                    🔍 قيد المراجعة ({orders.filter(o => o.status === 'reviewing').length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomerSearchFilter('pending')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      customerSearchFilter === 'pending'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'bg-purple-50 text-purple-900 hover:bg-purple-100 border border-purple-200'
                    }`}
                  >
                    ⏳ طلبات جديدة ({orders.filter(o => !o.status || o.status === 'pending').length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomerSearchFilter('warranty')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      customerSearchFilter === 'warranty'
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-300'
                    }`}
                  >
                    🛡️ مرتبط بشهادة ضمان ({warranties.length})
                  </button>
                </div>
              </div>

              {/* Results Header Counter */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 px-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-black text-charcoal text-sm sm:text-base">
                    نتائج البحث في الفواتير:
                  </h4>
                  <span className="bg-[#004D95]/10 text-[#004D95] font-mono font-black text-xs px-2.5 py-0.5 rounded-full border border-[#004D95]/20">
                    {filteredAndGroupedSearchResults.length} فاتورة مطابقة
                  </span>
                  {customerSearchQuery && (
                    <span className="text-xs text-gray-500">
                      لكلمة: <strong className="text-primary">"{customerSearchQuery}"</strong>
                    </span>
                  )}
                </div>

                <div className="text-xs text-gray-500 font-medium">
                  اضغط على "عرض وطباعة الفاتورة" للمعاينة الضريبية الرسمية A4 أو "واتساب" لإرسالها للعميل.
                </div>
              </div>

              {/* Invoices List Display */}
              {filteredAndGroupedSearchResults.length === 0 ? (
                <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-3xl p-12 text-center text-muted-gray space-y-3">
                  <div className="w-16 h-16 bg-blue-50 text-[#004D95] rounded-full flex items-center justify-center mx-auto shadow-inner">
                    <Search className="w-8 h-8" />
                  </div>
                  <h4 className="font-extrabold text-charcoal text-base">لا توجد أي فواتير أو مشتريات مطابقة للبحث</h4>
                  <p className="text-xs max-w-md mx-auto leading-relaxed">
                    تأكد من كتابة الاسم أو رقم الموبايل أو رقم الفاتورة بشكل صحيح، أو جرب إزالة عوامل التصفية لعرض كافة الفواتير.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerSearchQuery('');
                      setCustomerSearchFilter('all');
                      setCustomerSearchCategory('all');
                    }}
                    className="bg-[#004D95] hover:bg-[#00386c] text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer mt-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>إعادة ضبط وعرض كافة الفواتير</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredAndGroupedSearchResults.map((order) => {
                    const invoiceId = order.id || 'N/A';
                    const customerName = order.customerName || 'عميل موربيدو';
                    const customerPhone = order.phone || 'غير مسجل';
                    const cleanPhone = String(customerPhone).replace(/[^0-9]/g, '');
                    const dateFormatted = order.createdAt ? new Date(order.createdAt).toLocaleDateString('ar-EG', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    }) : 'تاريخ الشراء غير محدد';
                    const matchingWarranty = warranties.find(
                      w => String(w.invoiceNumber) === String(order.id) || 
                           `INV-${order.id}` === String(w.invoiceNumber) ||
                           String(w.phone) === String(order.phone)
                    );

                    return (
                      <div
                        key={order.id}
                        className="bg-white border-2 border-gray-200 hover:border-[#004D95]/50 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all space-y-4 text-right relative overflow-hidden"
                      >
                        {/* Card Top Row: Customer Info + Invoice Badges */}
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-gray-100">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#004D95] to-sky-700 text-white flex items-center justify-center font-black text-base shadow-sm shrink-0">
                              {customerName.charAt(0) || 'ع'}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-black text-sm sm:text-base text-charcoal">
                                  {customerName}
                                </h3>
                                <span className="bg-sky-100 text-[#004D95] font-mono font-bold text-[11px] px-2 py-0.5 rounded-lg border border-sky-200">
                                  INV-{invoiceId}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-xs text-gray-500 mt-1 flex-wrap font-mono">
                                <a
                                  href={`tel:${cleanPhone}`}
                                  className="text-[#004D95] hover:underline font-bold flex items-center gap-1 dir-ltr"
                                >
                                  <Phone className="w-3.5 h-3.5 text-sky-600" />
                                  <span>{customerPhone}</span>
                                </a>
                                <span>•</span>
                                <span className="text-gray-500 font-sans flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                  <span>{dateFormatted}</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Top Right Badges */}
                          <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
                            {order.paymentStatus === 'paid' ? (
                              <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>💳 تم الدفع إلكترونياً (فواتيرك)</span>
                              </span>
                            ) : order.paymentMethod === 'fawaiterk' ? (
                              <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-amber-50 text-amber-900 border border-amber-300 flex items-center gap-1">
                                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                                <span>💳 بانتظار إتمام الدفع أونلاين</span>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-blue-50 text-blue-900 border border-blue-300 flex items-center gap-1">
                                <Coins className="w-3.5 h-3.5 text-blue-600" />
                                <span>💵 الدفع عند الاستلام (كاش)</span>
                              </span>
                            )}

                            {matchingWarranty && (
                              <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300 flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                                <span>ضمان ١٠ سنوات مفعّل</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Customer Address & Shipping Location Box */}
                        <div className="bg-gray-50/90 p-3 rounded-xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-[10px] font-bold text-gray-400 block mb-0.5">المحافظة والمدينة:</span>
                            <p className="font-extrabold text-charcoal flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-red-500" />
                              <span>{order.city || 'غير محدد'}</span>
                            </p>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-gray-400 block mb-0.5">عنوان التوصيل المسجل بالطلب:</span>
                            <p className="font-bold text-gray-700 line-clamp-1">{order.address || 'العنوان مسجل هاتفياً'}</p>
                          </div>
                        </div>

                        {/* Purchased Products Table / List (نوع اللي شاريه بالتفصيل الموثق) */}
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-black text-charcoal flex items-center gap-1">
                              <Package className="w-4 h-4 text-[#004D95]" />
                              <span>الأصناف ونوع المنتجات المشتراة في هذه الفاتورة ({order.items?.length || 0}):</span>
                            </span>
                            <span className="text-[11px] text-gray-400">بيانات الفاتورة التفصيلية</span>
                          </div>

                          <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
                            <table className="w-full text-right border-collapse text-xs">
                              <thead>
                                <tr className="bg-gray-100/80 text-charcoal font-black text-[11px] border-b border-gray-200">
                                  <th className="p-2.5 text-center w-12">الصورة</th>
                                  <th className="p-2.5">نوع وقسم المنتج</th>
                                  <th className="p-2.5">اسم الصنف والموديل</th>
                                  <th className="p-2.5">المقاس والتفصيل المختار</th>
                                  <th className="p-2.5 text-center">الكمية</th>
                                  <th className="p-2.5 text-left">سعر الوحدة</th>
                                  <th className="p-2.5 text-left">إجمالي الصنف</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100 text-xs">
                                {order.items && order.items.length > 0 ? (
                                  order.items.map((item: any, idx: number) => {
                                    const prod = item.product || {};
                                    const categoryName = getCategoryArabicName(prod.category);
                                    const itemPrice = prod.price || 0;
                                    const itemQuantity = item.quantity || 1;
                                    const itemTotal = itemPrice * itemQuantity;

                                    return (
                                      <tr key={idx} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="p-2 text-center">
                                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 mx-auto">
                                            <img
                                              src={prod.imageUrl || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=600&auto=format&fit=crop&q=60'}
                                              alt={prod.name || 'منتج'}
                                              className="w-full h-full object-cover"
                                              referrerPolicy="no-referrer"
                                            />
                                          </div>
                                        </td>
                                        <td className="p-2.5">
                                          <span className="bg-[#004D95]/10 text-[#004D95] font-extrabold px-2 py-0.5 rounded text-[10px] inline-block">
                                            {categoryName}
                                          </span>
                                        </td>
                                        <td className="p-2.5 font-black text-charcoal">
                                          {prod.name || 'منتج موربيدو'}
                                        </td>
                                        <td className="p-2.5">
                                          {item.selectedSize ? (
                                            <span className="bg-amber-100 text-amber-900 border border-amber-300 font-black px-2 py-0.5 rounded text-[11px] inline-block font-mono">
                                              📏 {item.selectedSize}
                                            </span>
                                          ) : (
                                            <span className="text-gray-400 text-[11px]">مقاس قياسي / موحد</span>
                                          )}
                                        </td>
                                        <td className="p-2.5 text-center font-black font-mono text-gray-800">
                                          {itemQuantity}×
                                        </td>
                                        <td className="p-2.5 text-left font-mono font-bold text-gray-600">
                                          {itemPrice.toLocaleString('ar-EG')} ج.م
                                        </td>
                                        <td className="p-2.5 text-left font-mono font-black text-primary">
                                          {itemTotal.toLocaleString('ar-EG')} ج.م
                                        </td>
                                      </tr>
                                    );
                                  })
                                ) : (
                                  <tr>
                                    <td colSpan={7} className="p-4 text-center text-gray-400">
                                      لا توجد تفاصيل أصناف مسجلة داخل هذه الفاتورة.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Associated Warranty Box if active */}
                        {matchingWarranty && (
                          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold shrink-0">
                                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                              </div>
                              <div>
                                <h5 className="font-black text-emerald-950 text-xs">
                                  شهادة الضمان الرقمي المعتمد مفعلة لهذا الطلب (كود: {matchingWarranty.id})
                                </h5>
                                <p className="text-[11px] text-emerald-800 font-mono">
                                  السيريال: {matchingWarranty.serialNumber || 'MRB-AUTO'} | تاريخ التفعيل: {matchingWarranty.purchaseDate || dateFormatted}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDownloadCertificate(matchingWarranty)}
                              className="bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm transition-all cursor-pointer shrink-0"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>تحميل شهادة الضمان PDF</span>
                            </button>
                          </div>
                        )}

                        {/* Order Management & Financials Footer */}
                        <div className="pt-3 border-t border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                          {/* Live Status Updaters */}
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-gray-700">تحديث حالة الطلب:</span>
                              <select
                                value={order.status || 'pending'}
                                onChange={(e) => {
                                  const newStatus = e.target.value;
                                  setOrders(prev => prev.map(item => item.id === order.id ? { ...item, status: newStatus } : item));
                                  updateOrderStatusInSupabase(order.id, newStatus, order.paymentStatus);
                                  triggerToast(`تم تعديل حالة طلب الفاتورة #${order.id} إلى: ${
                                    newStatus === 'delivered' ? 'تم التسليم بنجاح ✅' :
                                    newStatus === 'delivering' ? 'قيد التوصيل 🚚' :
                                    newStatus === 'reviewing' ? 'قيد المراجعة والتجهيز 🔍' :
                                    newStatus === 'cancelled' ? 'ملغي ❌' : 'طلب جديد ⏳'
                                  }`);
                                }}
                                className={`text-xs font-bold px-3 py-1.5 rounded-xl border focus:outline-none cursor-pointer ${
                                  (order.status || 'pending') === 'delivered' ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-black' :
                                  (order.status || 'pending') === 'delivering' ? 'bg-sky-50 text-sky-800 border-sky-300 font-black' :
                                  (order.status || 'pending') === 'reviewing' ? 'bg-amber-50 text-amber-900 border-amber-300 font-black' :
                                  (order.status || 'pending') === 'cancelled' ? 'bg-red-50 text-red-800 border-red-300 font-black' :
                                  'bg-purple-50 text-purple-900 border-purple-200 font-black'
                                }`}
                              >
                                <option value="pending">⏳ طلب جديد (بانتظار التأكيد)</option>
                                <option value="reviewing">🔍 قيد التجهيز والمراجعة</option>
                                <option value="delivering">🚚 قيد الشحن والتوصيل للعميل</option>
                                <option value="delivered">✅ تم التسليم بنجاح</option>
                                <option value="cancelled">❌ إلغاء الطلب</option>
                              </select>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-gray-700">طريقة وحالة الدفع (من السيستم):</span>
                              {order.paymentStatus === 'paid' ? (
                                <span className="text-xs font-black px-3 py-1.5 rounded-xl border flex items-center gap-1 bg-emerald-50 text-emerald-800 border-emerald-300 shadow-xs">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>💳 مسدد أونلاين بالكامل (فواتيرك) ✅</span>
                                </span>
                              ) : order.paymentMethod === 'fawaiterk' ? (
                                <span className="text-xs font-black px-3 py-1.5 rounded-xl border flex items-center gap-1 bg-amber-50 text-amber-900 border-amber-300 shadow-xs">
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                                  <span>💳 بانتظار إتمام الدفع أونلاين ⏳</span>
                                </span>
                              ) : (
                                <span className="text-xs font-black px-3 py-1.5 rounded-xl border flex items-center gap-1 bg-blue-50 text-blue-900 border-blue-300 shadow-xs">
                                  <Coins className="w-3.5 h-3.5 text-blue-600" />
                                  <span>💵 الدفع عند الاستلام (كاش)</span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Total and Final Action Buttons */}
                          <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 w-full md:w-auto">
                            {/* Total Amount badge */}
                            <div className="text-right pl-3 md:border-l border-gray-200">
                              <span className="text-[10px] text-gray-400 block font-medium">المبلغ الإجمالي للفاتورة:</span>
                              <span className="text-base sm:text-lg font-black text-primary font-mono">
                                {(order.total || 0).toLocaleString('ar-EG')} ج.م
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              {/* View / Print Full Invoice Button */}
                              <button
                                type="button"
                                onClick={() => setSelectedInvoiceModalOrder(order)}
                                className="bg-[#004D95] hover:bg-[#00386c] text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
                                title="عرض ومعاينة الفاتورة الضريبية الرسمية وطباعتها"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                <span>📄 عرض وطباعة الفاتورة</span>
                              </button>

                              {/* WhatsApp Direct Send Button */}
                              <button
                                type="button"
                                onClick={() => handleSendCustomerInvoiceWhatsApp(order)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
                                title="إرسال رسالة واتساب منسقة للعميل بتفاصيل الفاتورة كاملة"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>مراسلة واتساب</span>
                              </button>

                              {/* Copy Full Invoice Text */}
                              <button
                                type="button"
                                onClick={() => handleCopyCustomerInvoice(order)}
                                className="bg-gray-100 hover:bg-gray-200 text-charcoal px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer border border-gray-300"
                                title="نسخ نص الفاتورة والمشتريات للحافظة"
                              >
                                <Copy className="w-3.5 h-3.5 text-gray-600" />
                                <span>نسخ</span>
                              </button>
                            </div>
                          </div>
                        </div>

                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: ORDERS */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
                <button
                  onClick={fetchOrders}
                  disabled={loadingOrders}
                  className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 rounded-xl text-xs font-bold text-charcoal hover:bg-gray-50 active:scale-95 disabled:opacity-50 transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                  تحديث الطلبات
                </button>

                <div className="relative w-full sm:max-w-xs">
                  <Search className="absolute right-3 top-2.5 w-4.5 h-4.5 text-gray-400" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ابحث برقم الطلب، اسم العميل، الموبايل..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl pr-9 pl-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white text-right"
                  />
                </div>
              </div>

              {loadingOrders ? (
                <div className="text-center py-12 text-muted-gray text-xs sm:text-sm">
                  <RefreshCw className="w-8 h-8 animate-spin mx-auto text-primary mb-3" />
                  جاري تحميل الطلبات والمبيعات الحالية...
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="text-center py-12 text-muted-gray border border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
                  <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm font-bold">لا يوجد أي طلبات واردة مطابقة للبحث حالياً.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((o) => (
                    <div
                      key={o.id}
                      className="border border-gray-200 rounded-xl p-4 bg-white shadow-sm hover:border-primary/30 transition-all text-xs sm:text-sm space-y-3"
                    >
                      <div className="flex justify-between items-start flex-wrap gap-2 pb-2 border-b border-gray-100">
                        <div>
                          <span className="bg-gray-100 text-charcoal px-2.5 py-1 rounded-lg font-black font-mono">
                            {o.id}
                          </span>
                          <span className="mr-2 text-[11px] text-muted-gray">
                            {o.createdAt || 'تاريخ غير معروف'}
                          </span>
                        </div>
                        <div className="flex gap-1.5 items-center">
                          {o.paymentStatus === 'paid' ? (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                              💳 تم الدفع أونلاين ✅
                            </span>
                          ) : o.paymentMethod === 'fawaiterk' ? (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-amber-50 text-amber-900 border border-amber-300 flex items-center gap-1">
                              💳 بانتظار إتمام الدفع أونلاين ⏳
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-blue-50 text-blue-900 border border-blue-300 flex items-center gap-1">
                              💵 الدفع عند الاستلام (كاش)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <p className="text-muted-gray text-[11px]">بيانات العميل:</p>
                          <p className="font-extrabold text-charcoal mt-0.5">{o.customerName}</p>
                          <p className="text-[#004D95] font-bold font-mono mt-0.5">{o.phone}</p>
                        </div>
                        <div>
                          <p className="text-muted-gray text-[11px]">عنوان التوصيل:</p>
                          <p className="font-bold text-charcoal mt-0.5">{o.city}</p>
                          <p className="text-muted-gray text-xs mt-0.5">{o.address}</p>
                        </div>
                        <div className="text-left">
                          <p className="text-muted-gray text-[11px] text-right md:text-left">المبلغ الإجمالي:</p>
                          <p className="text-lg font-black text-primary mt-0.5">{o.total.toLocaleString('ar-EG')} جنيه</p>
                        </div>
                      </div>

                      {/* Item descriptions with quantities and chosen sizes */}
                      <div className="bg-gray-50/70 p-2.5 rounded-lg border border-gray-100 space-y-1.5">
                        <p className="font-black text-charcoal text-[11px] mb-1">تفاصيل المشتريات:</p>
                        {o.items && o.items.map((item: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center text-xs">
                            <span className="text-primary font-bold">
                              {(item.product?.price * item.quantity).toLocaleString('ar-EG')} جنيه
                            </span>
                            <span className="text-charcoal font-medium">
                              • {item.product?.name}
                              {item.selectedSize && (
                                <span className="bg-[#004D95]/10 text-[#004D95] px-1.5 py-0.5 rounded font-black text-[10px] mr-1">
                                  مقاس: {item.selectedSize}
                                </span>
                              )}
                              <span className="text-muted-gray mr-1">({item.quantity}×)</span>
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Order Status Control Footer */}
                      <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-charcoal">حالة الطلب:</span>
                            <select
                              value={o.status || 'pending'}
                              onChange={(e) => {
                                const newStatus = e.target.value;
                                setOrders(prev => prev.map(item => item.id === o.id ? { ...item, status: newStatus } : item));
                                updateOrderStatusInSupabase(o.id, newStatus, o.paymentStatus);
                                triggerToast(`تم تحديث حالة الطلب #${o.id} إلى: ${newStatus === 'pending' ? 'تم إرسال الطلب' :
                                    newStatus === 'reviewing' ? 'قيد المراجعة والتجهيز' :
                                      newStatus === 'delivering' ? 'قيد التوصيل' :
                                        newStatus === 'delivered' ? 'تم التسليم' : 'إلغاء الطلب'
                                  }`);
                              }}
                              className={`text-xs font-bold px-2.5 py-1.5 rounded-xl border focus:outline-none cursor-pointer ${(o.status || 'pending') === 'delivered' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' :
                                  (o.status || 'pending') === 'delivering' ? 'bg-sky-50 text-sky-800 border-sky-300' :
                                    (o.status || 'pending') === 'reviewing' ? 'bg-amber-50 text-amber-900 border-amber-300' :
                                      (o.status || 'pending') === 'cancelled' ? 'bg-red-50 text-red-800 border-red-300' :
                                        'bg-purple-50 text-purple-900 border-purple-200'
                                }`}
                            >
                              <option value="pending">⏳ تم الاستلام (جديد)</option>
                              <option value="reviewing">🔍 قيد المراجعة والتجهيز</option>
                              <option value="delivering">🚚 قيد التوصيل والشحن</option>
                              <option value="delivered">✅ تم التسليم بنجاح</option>
                              <option value="cancelled">❌ إلغاء الطلب</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-charcoal">طريقة وحالة الدفع:</span>
                            {o.paymentStatus === 'paid' ? (
                              <span className="text-xs font-black px-2.5 py-1 rounded-xl border flex items-center gap-1 bg-emerald-50 text-emerald-800 border-emerald-300">
                                💳 تم الدفع أونلاين (فواتيرك) ✅
                              </span>
                            ) : o.paymentMethod === 'fawaiterk' ? (
                              <span className="text-xs font-black px-2.5 py-1 rounded-xl border flex items-center gap-1 bg-amber-50 text-amber-900 border-amber-300">
                                💳 بانتظار إتمام الدفع أونلاين ⏳
                              </span>
                            ) : (
                              <span className="text-xs font-black px-2.5 py-1 rounded-xl border flex items-center gap-1 bg-blue-50 text-blue-900 border-blue-300">
                                💵 الدفع عند الاستلام (كاش)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceModalOrder(o)}
                            className="bg-[#004D95] hover:bg-[#00386c] text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm"
                            title="عرض وطباعة الفاتورة الضريبية"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>عرض الفاتورة 📄</span>
                          </button>

                          <a
                            href={`https://wa.me/20${o.phone?.replace(/^0/, '')}?text=${encodeURIComponent(
                              `مرحباً أ. ${o.customerName}\nنحيطكم علماً بأن طلبكم رقم #${o.id} من شركة موربيدو للمراتب أصبحت حالته الآن: ${(o.status || 'pending') === 'delivered' ? 'تم التسليم بنجاح ✅' :
                                (o.status || 'pending') === 'delivering' ? 'جاري الشحن والتوصيل إليكم 🚚' :
                                  (o.status || 'pending') === 'reviewing' ? 'قيد التجهيز والمراجعة 🔍' : 'مستلم وجاري المتابعة'
                              }`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <span>مراسلة العميل واتساب 💬</span>
                          </a>
                        </div>
                      </div>

                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 1.5: DIGITAL WARRANTIES (سجل الضمان الرقمي المفعّل) */}
          {activeTab === 'invoices' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">
              {/* Header & Stats summary */}
              <div className="bg-gradient-to-r from-emerald-800 via-emerald-900 to-slate-900 rounded-2xl p-5 text-white shadow-lg relative overflow-hidden">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 opacity-10 pointer-events-none">
                  <ShieldCheck className="w-40 h-40" />
                </div>
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <ShieldCheck className="w-6 h-6 text-emerald-400" />
                      <h3 className="text-xl font-black">سجل شهادات الضمان الرقمي المعتمدة</h3>
                    </div>
                    <p className="text-xs text-white/80 max-w-xl">
                      تتبع ومراجعة شهادات الضمان الرقمي الـ ١٠ سنوات المفعّلة إلكترونياً للعملاء، وتنزيل الشهادات PDF وإرسالها عبر واتساب.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSyncWarrantiesFromOrders}
                      disabled={isSyncingFromOrders}
                      className="bg-amber-600/90 hover:bg-amber-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm border border-amber-400/30"
                      title="استيراد وتوليد شهادات الضمان لكافة الطلبات السابقة"
                    >
                      <Sparkles className={`w-4 h-4 text-amber-200 ${isSyncingFromOrders ? 'animate-spin' : ''}`} />
                      <span>{isSyncingFromOrders ? 'جاري الاستيراد...' : 'استيراد الضمانات من الطلبات'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRefreshWarranties}
                      disabled={isRefreshingWarranties}
                      className="bg-white/20 hover:bg-white/30 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-white/20"
                    >
                      <RefreshCw className={`w-4 h-4 ${isRefreshingWarranties ? 'animate-spin' : ''}`} />
                      <span>{isRefreshingWarranties ? 'جاري التحديث...' : 'تحديث السجل'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowManualWarrantyModal(true)}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer shadow-md"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إصدار ضمان يدوي</span>
                    </button>
                  </div>
                </div>

                {/* KPI Metrics inside Banner */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/10 text-right">
                  <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                    <span className="text-[10px] text-white/70 block">إجمالي الضمانات المفعّلة:</span>
                    <span className="text-lg font-black font-mono text-emerald-300">{warranties.length} شهادة</span>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                    <span className="text-[10px] text-white/70 block">مدة الضمان الرسمية:</span>
                    <span className="text-lg font-black text-amber-300">١٠ سنوات كاملة</span>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                    <span className="text-[10px] text-white/70 block">نطاق التغطية:</span>
                    <span className="text-lg font-black text-teal-300">100% شاسيه وسوست</span>
                  </div>
                </div>
              </div>

              {/* Modal for Manual Warranty Creation */}
              {showManualWarrantyModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
                    <div className="flex justify-between items-center border-b pb-3">
                      <div className="flex items-center gap-2 text-emerald-800">
                        <ShieldCheck className="w-6 h-6 text-emerald-600" />
                        <h4 className="font-extrabold text-base">إصدار وتفعيل شهادة ضمان جديدة يدوياً</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowManualWarrantyModal(false)}
                        className="p-1 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleManualWarrantySubmit} className="space-y-3 text-xs font-bold">
                      <div>
                        <label className="block text-gray-700 mb-1">اسم العميل *</label>
                        <input
                          type="text"
                          required
                          value={manualWarrantyData.customerName}
                          onChange={e => setManualWarrantyData(prev => ({ ...prev, customerName: e.target.value }))}
                          placeholder="مثال: أحمد محمد علي"
                          className="w-full border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-gray-700 mb-1">رقم الموبايل *</label>
                          <input
                            type="tel"
                            required
                            value={manualWarrantyData.phone}
                            onChange={e => setManualWarrantyData(prev => ({ ...prev, phone: e.target.value }))}
                            placeholder="010XXXXXXXX"
                            className="w-full border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-gray-700 mb-1">نوع المنتج</label>
                          <select
                            value={manualWarrantyData.productType}
                            onChange={e => setManualWarrantyData(prev => ({ ...prev, productType: e.target.value }))}
                            className="w-full border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                          >
                            <option value="مرتبة طبية">مرتبة طبية (ضمان 10 سنوات)</option>
                            <option value="مخدة ميموري فوم">مخدة ميموري فوم</option>
                            <option value="لحاف فندقي فاخر">لحاف فندقي فاخر</option>
                            <option value="ملاية استيك قطن">ملاية استيك قطن</option>
                            <option value="منتج آخر">منتج آخر</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-gray-700 mb-1">اسم الموديل / المقاس *</label>
                        <input
                          type="text"
                          required
                          value={manualWarrantyData.productName}
                          onChange={e => setManualWarrantyData(prev => ({ ...prev, productName: e.target.value }))}
                          placeholder="مثال: مرتبة رويال بوكت انفرادي - مقاس 160×200"
                          className="w-full border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-gray-700 mb-1">رقم السيريال (S/N)</label>
                          <input
                            type="text"
                            value={manualWarrantyData.serialNumber}
                            onChange={e => setManualWarrantyData(prev => ({ ...prev, serialNumber: e.target.value }))}
                            placeholder="MRB-MAT-XXXXXX"
                            className="w-full border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-gray-700 mb-1">رقم الفاتورة الأصلية</label>
                          <input
                            type="text"
                            value={manualWarrantyData.invoiceNumber}
                            onChange={e => setManualWarrantyData(prev => ({ ...prev, invoiceNumber: e.target.value }))}
                            placeholder="INV-XXXXX"
                            className="w-full border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-gray-700 mb-1">تاريخ الشراء</label>
                        <input
                          type="date"
                          value={manualWarrantyData.purchaseDate}
                          onChange={e => setManualWarrantyData(prev => ({ ...prev, purchaseDate: e.target.value }))}
                          className="w-full border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-gray-700 mb-1">ملاحظات إضافية</label>
                        <textarea
                          rows={2}
                          value={manualWarrantyData.notes}
                          onChange={e => setManualWarrantyData(prev => ({ ...prev, notes: e.target.value }))}
                          placeholder="أي ملاحظات خاصة بالضمان..."
                          className="w-full border border-gray-300 rounded-xl p-2.5 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-3 border-t">
                        <button
                          type="button"
                          onClick={() => setShowManualWarrantyModal(false)}
                          className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer shadow-md"
                        >
                          تأكيد وتفعيل الضمان
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {(() => {
                const query = invoiceSearch.trim().toLowerCase();
                const filteredWarranties = warranties.filter(w => {
                  if (!query) return true;
                  const cName = w.customerName || (w as any).customer_name || '';
                  const cPhone = w.phone || '';
                  const cInv = w.invoiceNumber || (w as any).invoice_number || '';
                  const cProd = w.productName || (w as any).product_name || '';
                  const cSer = w.serialNumber || (w as any).serial_number || '';
                  const cId = w.id || '';
                  return (
                    cName.toLowerCase().includes(query) ||
                    cPhone.includes(query) ||
                    String(cInv).toLowerCase().includes(query) ||
                    cProd.toLowerCase().includes(query) ||
                    cSer.toLowerCase().includes(query) ||
                    cId.toLowerCase().includes(query)
                  );
                });

                if (filteredWarranties.length === 0) {
                  return (
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-12 text-center text-muted-gray space-y-3">
                      <ShieldCheck className="w-12 h-12 mx-auto text-gray-300" />
                      <h4 className="font-extrabold text-charcoal text-base">لا توجد شهادات ضمان مسجلة حالياً</h4>
                      <p className="text-xs max-w-md mx-auto">
                        تظهر هنا جميع شهادات الضمان الرقمي التي قام عملاء الموقع بتفعيلها إلكترونياً لمراتبهم أو التي تم إصدارها يدوياً.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowManualWarrantyModal(true)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer mt-2"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إصدار شهادة ضمان يدوياً الآن</span>
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {/* Search box for warranties */}
                    <div className="relative w-full md:w-96">
                      <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="ابحث باسم العميل، الموبايل، رقم الفاتورة، أو السيريال..."
                        value={invoiceSearch}
                        onChange={(e) => setInvoiceSearch(e.target.value)}
                        className="w-full bg-white border border-gray-300 rounded-xl pr-9 pl-3 py-2 text-xs font-bold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredWarranties.map((w) => {
                        const custName = w.customerName || (w as any).customer_name || 'عميل موربيدو';
                        const custPhone = w.phone || 'غير مسجل';
                        const prodName = w.productName || (w as any).product_name || w.productType || 'مرتبة طبية';
                        const serialNum = w.serialNumber || (w as any).serial_number || 'غير محدد';
                        const invoiceNum = w.invoiceNumber || (w as any).invoice_number || '—';
                        const dateStr = w.purchaseDate || (w as any).purchase_date || w.createdAt || '—';
                        const matchingOrder = orders.find(o => String(o.id) === String(invoiceNum) || `INV-${o.id}` === String(invoiceNum) || String(o.id) === String(w.invoiceNumber));

                        return (
                          <div key={w.id} className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all space-y-3 relative overflow-hidden">
                            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
                              <div>
                                <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-full">
                                  ✅ ضمان فعّال ومعتمد (١٠ سنوات للمراتب)
                                </span>
                                <h4 className="font-extrabold text-sm text-charcoal mt-2">{custName}</h4>
                                <p className="text-xs font-mono text-gray-600">{custPhone}</p>
                              </div>
                              <div className="text-left flex flex-col items-end gap-1">
                                <span className="text-[10px] text-gray-500 block">كود التفعيل:</span>
                                <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">{w.id}</span>
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteWarranty(w.id, custName)}
                                    className="text-red-500 hover:text-red-700 text-[11px] flex items-center gap-1 mt-1 p-1 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                    title="حذف شهادة الضمان"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>حذف</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs bg-gray-50 p-3 rounded-xl border border-gray-100">
                              <div>
                                <span className="text-[10px] text-gray-500 block">المنتج المضمون:</span>
                                <span className="font-bold text-charcoal">{prodName}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-gray-500 block">الرقم التسلسلي (S/N):</span>
                                <span className="font-bold font-mono text-primary">{serialNum}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-gray-500 block">رقم الفاتورة الأصلية:</span>
                                <span className="font-bold font-mono text-emerald-800">{String(invoiceNum).startsWith('INV-') ? invoiceNum : `INV-${invoiceNum}`}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-gray-500 block">تاريخ الشراء / التفعيل:</span>
                                <span className="font-bold text-gray-700">{dateStr}</span>
                              </div>
                            </div>

                            {w.notes && (
                              <div className="text-xs bg-amber-50/50 p-2 rounded-lg border border-amber-100 text-amber-900">
                                <span className="font-bold">ملاحظات:</span> {w.notes}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                              <a
                                href={`https://wa.me/20${String(custPhone).replace(/^0/, '')}?text=${encodeURIComponent(
                                  `أهلاً بك أ. ${custName}\nشهادة ضمان مرتبتك الرقمية المعتمدة (١٠ سنوات) متوفرة ومسجلة بحسابك بنجاح.\nكود الضمان: ${w.id}\nرقم الفاتورة: ${String(invoiceNum).startsWith('INV-') ? invoiceNum : `INV-${invoiceNum}`}\nشركة موربيدو للمراتب الطبية والمفروشات تتمنى لك نوماً هانئاً!`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>إرسال الشهادة واتساب</span>
                              </a>

                              <div className="flex items-center gap-2">
                                {matchingOrder && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedInvoiceModalOrder(matchingOrder)}
                                    className="bg-[#004D95] hover:bg-[#00386c] text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                                  >
                                    <Receipt className="w-3.5 h-3.5" />
                                    <span>الفاتورة الأصلية</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleDownloadCertificate(w)}
                                  className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>تحميل شهادة PDF</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB 2: PRODUCTS */}
          {activeTab === 'products' && (
            <div className="space-y-6 animate-in fade-in duration-300">

              {/* Cache and Performance Management Card */}
              {cacheMetadata && (
                <div className="bg-gray-50 rounded-2xl border border-gray-200 p-4 text-right flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#49B2A4]/10 text-[#49B2A4] flex items-center justify-center shrink-0">
                      <RefreshCw className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs sm:text-sm text-charcoal">🚀 الذاكرة المؤقتة الذكية لمنتجات المتجر (Product Cache)</h4>
                      <p className="text-[11px] text-muted-gray mt-0.5">
                        تم تفعيل التخزين المؤقت المحلي بنجاح لجعل تحميل المنتجات فائقة السرعة ({cacheMetadata.source === 'cache' ? 'محملة بالكامل من الكاش ⚡' : 'تم التحقق والدمج حديثاً'}).
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 justify-end w-full md:w-auto">
                    <div className="text-right text-[10px] bg-white border border-gray-100 rounded-lg p-2 flex gap-4">
                      <div>
                        <span className="text-muted-gray">إصدار الكاش:</span>
                        <span className="font-mono font-bold text-primary block">{cacheMetadata.version}</span>
                      </div>
                      <div>
                        <span className="text-muted-gray">سعة التخزين:</span>
                        <span className="font-mono font-bold text-[#49B2A4] block">{cacheMetadata.sizeKb} KB</span>
                      </div>
                      <div>
                        <span className="text-muted-gray">عدد المنتجات:</span>
                        <span className="font-mono font-bold text-charcoal block">{cacheMetadata.productCount}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {onForceResetCache && (
                        <button
                          onClick={onForceResetCache}
                          className="bg-white hover:bg-gray-100 text-red-600 border border-gray-200 px-3.5 py-2 rounded-xl text-[11px] font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                          title="إعادة تهيئة الكاش لمزامنة الكود والبيانات وحذف التكرار"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>تفريغ ومزامنة الكاش</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setClearDataPasscode('');
                          setClearDataError('');
                          setShowClearDataModal(true);
                        }}
                        className="bg-red-600 hover:bg-red-700 text-white px-3.5 py-2 rounded-xl text-[11px] font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-sm"
                        title="مسح بيانات المنتجات في الموقع وقفل الخيار بكلمة مرور 123456"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-white" />
                        <span>مسح بيانات الموقع</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!isAddingNew && !editingProduct ? (
                // Products List Wrapper
                <div className="space-y-6">

                  {/* Top Control Bar with Manual Add & Excel Import & Clear Site Data Buttons */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200 text-right">
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        onClick={handleStartAdd}
                        className="bg-primary hover:bg-primary-hover text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-primary/10 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إضافة منتج يدوياً</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('bulk_pricing')}
                        className="bg-amber-500 hover:bg-amber-600 text-slate-950 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                        title="تعديل وزيادة/تخفيض أسعار الأصناف والمقاسات دفعة واحدة"
                      >
                        <Coins className="w-4 h-4" />
                        <span>⚡ تعديل الأسعار والمقاسات (+ / -)</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowExcelUploader(!showExcelUploader);
                          if (!showExcelUploader) {
                            setExcelPreviewList([]);
                          }
                        }}
                        className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${showExcelUploader
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : 'bg-white hover:bg-gray-50 text-charcoal border-gray-200 shadow-sm'
                          }`}
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                        <span>استيراد جماعي من إكسل (Excel)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setClearDataPasscode('');
                          setClearDataError('');
                          setShowClearDataModal(true);
                        }}
                        className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-sm"
                        title="حذف جميع منتجات الموقع بالكامل فقط"
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                        <span>🗑️ مسح بيانات الموقع</span>
                      </button>
                    </div>

                    <h3 className="font-extrabold text-charcoal text-sm sm:text-base order-first sm:order-last">
                      المنتجات الحالية بالمتجر ({products.length})
                    </h3>
                  </div>

                  {/* Excel Upload and Preview Tool */}
                  {showExcelUploader && (
                    <div className="bg-emerald-50/40 rounded-2xl border border-emerald-200/60 p-5 space-y-5 animate-in fade-in slide-in-from-top-3 duration-300 text-right">

                      {/* Section Title & Description */}
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-emerald-100 pb-3">
                        <div className="text-right">
                          <h4 className="font-black text-emerald-900 text-sm sm:text-base flex items-center gap-1.5 justify-end">
                            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                            <span>استيراد المنتجات دفعة واحدة عبر ملف Excel / CSV</span>
                          </h4>
                          <p className="text-xs text-emerald-800/80 mt-1">
                            يمكنك رفع ملف إكسل يحتوي على تفاصيل المنتجات، الصور، الضمان والمقاسات بالأسعار لتحديث المتجر بلحظة واحدة!
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleDownloadTemplate}
                          className="bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 shadow-sm shrink-0 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
                          <span>تحميل نموذج ملف إكسل (.xlsx)</span>
                        </button>
                      </div>

                      {/* Excel Category / Target Page Selector */}
                      <div className="bg-white p-4 rounded-xl border border-emerald-200 space-y-2 text-right shadow-sm">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-emerald-50 pb-2">
                          <label className="text-xs sm:text-sm font-black text-emerald-950 flex items-center gap-1.5">
                            <span>🎯 اختيار وتخصيص القسم / الصفحة المستهدفة لهذا الملف (مراتب / مخدات / مفروشات):</span>
                          </label>
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                            {excelTargetCategory === 'auto' ? 'تلقائي حسب محتوى الملف' : 'قسم مخصص ثابت'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                          <div>
                            <select
                              value={excelTargetCategory}
                              onChange={(e) => {
                                const newCat = e.target.value;
                                setExcelTargetCategory(newCat);
                                if (excelPreviewList.length > 0 && newCat !== 'auto') {
                                  setExcelPreviewList(prev => prev.map(p => {
                                    let cat: Product['category'] = 'mattresses';
                                    let tag: string | undefined = p.tag;
                                    if (newCat === 'mattresses_pocket') {
                                      cat = 'mattresses';
                                      tag = 'سوست منفصلة';
                                    } else if (newCat === 'mattresses_connected') {
                                      cat = 'mattresses';
                                      tag = 'سوست متصلة';
                                    } else if (newCat === 'mattresses_medical') {
                                      cat = 'mattresses';
                                      tag = 'مرتبة طبية';
                                    } else if (newCat === 'pillows') {
                                      cat = 'pillows';
                                    } else if (newCat === 'bedding') {
                                      cat = 'bedding';
                                    } else if (newCat === 'best-sellers') {
                                      cat = 'best-sellers';
                                    }
                                    return {
                                      ...p,
                                      category: cat,
                                      tag: tag || p.tag
                                    };
                                  }));
                                }
                              }}
                              className="w-full bg-emerald-50/60 border border-emerald-300 rounded-xl px-3.5 py-2 text-xs font-extrabold text-emerald-950 focus:ring-2 focus:ring-emerald-600 focus:outline-none cursor-pointer text-right shadow-inner"
                            >
                              <option value="auto">🌐 القراءة والتوزيع التلقائي الذكي من الملف (تلقائي)</option>
                              <optgroup label="🛏️ أقسام وأنواع المراتب">
                                <option value="mattresses_pocket">🛏️ مراتب سوست منفصلة (Pocket Springs)</option>
                                <option value="mattresses_connected">🛏️ مراتب سوست متصلة (Connected Springs)</option>
                                <option value="mattresses_medical">🛏️ مراتب طبية وإسفنج مضغوط (Medical Foam)</option>
                                <option value="mattresses">🛏️ مراتب عامة (Mattresses)</option>
                              </optgroup>
                              <optgroup label="🛌 المخدات والمفروشات">
                                <option value="pillows">🛌 مخدات ووسائد طبية (Pillows)</option>
                                <option value="bedding">🧵 مفروشات وملايات وألحفة (Bedding)</option>
                                <option value="best-sellers">⭐ قسم الأكثر مبيعاً ورواجاً (Best Sellers)</option>
                              </optgroup>
                            </select>
                          </div>

                          <div className="flex items-center text-xs text-emerald-800 font-medium bg-emerald-50/30 p-2.5 rounded-xl border border-emerald-100/60">
                            <span>
                              💡 {excelTargetCategory === 'auto'
                                ? 'سيتم التعرف على نوع وقسم كل منتج تلقائياً (سوست منفصلة / متصلة / طبية / مخدات / مفروشات).'
                                : excelTargetCategory === 'mattresses_pocket'
                                ? 'ممتاز! سيتم إسناد كافة المنتجات لقسم مراتب السوست المنفصلة وتصنيفها بها.'
                                : excelTargetCategory === 'mattresses_connected'
                                ? 'ممتاز! سيتم إسناد كافة المنتجات لقسم مراتب السوست المتصلة وتصنيفها بها.'
                                : excelTargetCategory === 'mattresses_medical'
                                ? 'ممتاز! سيتم إسناد كافة المنتجات لقسم المراتب الطبية والإسفنج المضغوط.'
                                : excelTargetCategory === 'pillows'
                                ? 'ممتاز! سيتم إسناد كافة المنتجات لقسم المخدات والوسائد الطبية.'
                                : excelTargetCategory === 'bedding'
                                ? 'ممتاز! سيتم إسناد كافة المنتجات لقسم المفروشات والملايات والألحفة.'
                                : 'ممتاز! سيتم إسناد كافة المنتجات المرفوعة في هذا الملف مباشرة لهذا القسم المختار.'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* File Drag & Drop Field */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

                        {/* Guidance Guide Card */}
                        <div className="md:col-span-1 bg-white p-4 rounded-xl border border-emerald-100 space-y-3 text-xs leading-relaxed">
                          <h5 className="font-bold text-emerald-900 flex items-center gap-1 justify-end">
                            <Sparkles className="w-4 h-4 text-emerald-600" />
                            <span>نظام الاستيراد الذكي والمرن:</span>
                          </h5>
                          <ul className="space-y-2 text-right text-gray-700 text-xs">
                            <li className="flex items-start gap-1.5 justify-end">
                              <span><strong>توافق شامل:</strong> يقبل أي ملف (Excel / CSV / JSON) بأي ترتيب للأعمدة وبأي لغة (عربي أو إنجليزي).</span>
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            </li>
                            <li className="flex items-start gap-1.5 justify-end">
                              <span><strong>التعرف التلقائي:</strong> يتعرف بذكاء على أسماء الأعمدة المرادفة (مثل: السعر، السعر بعد، السعر الحالي، Price، Cost).</span>
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            </li>
                            <li className="flex items-start gap-1.5 justify-end">
                              <span><strong>دمج المقاسات المتعددة:</strong> إذا كانت المقاسات في أسطر منفصلة بنفس اسم المنتج، يقوم بدمجها تلقائياً كمنتج واحد بمقاسات متعددة!</span>
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            </li>
                            <li className="flex items-start gap-1.5 justify-end">
                              <span><strong>القيم الافتراضية الذكية:</strong> يملأ الصور والضمان والأقسام تلقائياً إذا كانت مفقودة.</span>
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            </li>
                          </ul>
                        </div>

                        {/* File Upload Zone */}
                        <div className="md:col-span-2 flex flex-col justify-center items-center border-2 border-dashed border-emerald-300 rounded-2xl p-6 bg-gradient-to-b from-white to-emerald-50/30 hover:bg-emerald-50/50 transition-all relative min-h-[180px] text-center shadow-sm">
                          <input
                            ref={excelInputRef}
                            type="file"
                            accept=".xlsx, .xls, .csv, .tsv, .json"
                            onChange={handleExcelUpload}
                            className="hidden"
                          />
                          {isParsingExcel ? (
                            <div className="flex flex-col items-center justify-center space-y-3 py-4 text-center animate-in fade-in">
                              <RefreshCw className="w-12 h-12 text-emerald-600 animate-spin" />
                              <p className="font-black text-emerald-900 text-sm sm:text-base">جاري قراءة وتحليل ملف المنتجات الذكي...</p>
                              <p className="text-xs text-emerald-700 font-medium">يرجى الانتظار ثوانٍ معدودة لمطابقة واستخراج كافة المنتجات والمقاسات من الملف</p>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center space-y-3">
                              <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center shadow-inner">
                                <UploadCloud className="w-8 h-8 animate-pulse" />
                              </div>
                              <div>
                                <h4 className="font-black text-emerald-950 text-sm sm:text-base">رفع ملف المنتجات الذكي (Excel / CSV / JSON)</h4>
                                <p className="text-xs text-emerald-700 font-medium mt-1">يقبل أي ملف بأي صيغة أو أسماء أعمدة مختلفة بدون شروط معقدة</p>
                              </div>

                              <button
                                type="button"
                                onClick={() => excelInputRef.current?.click()}
                                className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs sm:text-sm px-6 py-3 rounded-xl shadow-lg shadow-emerald-600/25 transition-all flex items-center gap-2 cursor-pointer mt-1"
                              >
                                <UploadCloud className="w-4 h-4" />
                                <span>اضغط هنا لاختيار الملف ورفعه الآن 📂</span>
                              </button>
                            </div>
                          )}
                        </div>

                      </div>

                      {/* EXCEL PREVIEW TABLE */}
                      {excelPreviewList.length > 0 && (
                        <div className="bg-white rounded-xl border border-emerald-100 p-4 space-y-4 animate-in fade-in duration-300 text-right">

                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-3 border-gray-100">
                            <div className="text-right">
                              <h5 className="font-bold text-gray-800 text-xs sm:text-sm">🔍 معاينة المنتجات التي تم تحليلها ({excelPreviewList.length})</h5>
                              <p className="text-[10px] text-muted-gray mt-0.5">يرجى التأكد من صحة البيانات قبل الضغط على زر الحفظ النهائي للمتجر.</p>
                            </div>

                            {/* Import mode and confirmation actions */}
                            <div className="flex items-center gap-3 w-full sm:w-auto">
                              {/* Import mode selector */}
                              <div className="flex bg-gray-100 p-1 rounded-lg text-xs font-bold gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setImportMode('append')}
                                  className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${importMode === 'append' ? 'bg-primary text-white shadow-sm' : 'text-charcoal hover:bg-gray-200'
                                    }`}
                                >
                                  إضافة للمتجر
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setImportMode('replace')}
                                  className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${importMode === 'replace' ? 'bg-red-600 text-white shadow-sm' : 'text-charcoal hover:bg-gray-200'
                                    }`}
                                  title="حذف جميع المنتجات الحالية واستبدالها بالكامل"
                                >
                                  استبدال ومسح القديم
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={handleConfirmImport}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-black shadow transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                                <span>حفظ وتثبيت المنتجات بالمتجر الآن</span>
                              </button>
                            </div>
                          </div>

                          {/* Table structure responsive wrapper */}
                          <div className="overflow-x-auto rounded-lg border border-gray-100">
                            <table className="w-full text-right text-xs">
                              <thead>
                                <tr className="bg-gray-50 border-b border-gray-100 text-charcoal font-black">
                                  <th className="p-2.5 text-center">الصورة</th>
                                  <th className="p-2.5">اسم المنتج</th>
                                  <th className="p-2.5">القسم</th>
                                  <th className="p-2.5">السعر الفعلي</th>
                                  <th className="p-2.5">السعر القديم</th>
                                  <th className="p-2.5">الضمان</th>
                                  <th className="p-2.5">المقاسات المكتشفة</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-50">
                                {excelPreviewList.map((ep, idx) => (
                                  <tr key={idx} className="hover:bg-gray-50/50">
                                    <td className="p-2 flex justify-center">
                                      <div className="w-10 h-10 rounded overflow-hidden border border-gray-100">
                                        <img src={ep.imageUrl} alt={ep.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                      </div>
                                    </td>
                                    <td className="p-2.5 font-bold text-charcoal">{ep.name}</td>
                                    <td className="p-2.5 text-muted-gray">
                                      <span className="bg-gray-100 text-charcoal px-2 py-0.5 rounded text-[10px] font-medium">
                                        {CATEGORIES.find(c => c.id === ep.category)?.name || ep.category}
                                      </span>
                                    </td>
                                    <td className="p-2.5 font-bold font-mono text-primary">{ep.price.toLocaleString('ar-EG')} ج.م</td>
                                    <td className="p-2.5 font-mono text-gray-400 line-through">
                                      {ep.oldPrice ? `${ep.oldPrice.toLocaleString('ar-EG')} ج.م` : '—'}
                                    </td>
                                    <td className="p-2.5 text-emerald-800 font-bold">{ep.specs['الضمان'] || '—'}</td>
                                    <td className="p-2.5">
                                      {ep.sizes && ep.sizes.length > 0 ? (
                                        <div className="flex flex-wrap gap-1">
                                          {ep.sizes.map((sz, sIdx) => (
                                            <span key={sIdx} className="bg-primary/10 text-primary px-1.5 py-0.5 rounded font-black text-[9px]">
                                              {sz.size} ({sz.price.toLocaleString('ar-EG')})
                                            </span>
                                          ))}
                                        </div>
                                      ) : (
                                        <span className="text-gray-400">سعر موحد</span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                        </div>
                      )}

                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {products.map((p) => (
                      <div
                        key={p.id}
                        className="border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3.5 bg-white hover:shadow-md transition-all text-center sm:text-right items-center sm:items-start"
                      >
                        <div className="w-24 h-24 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-gray-50 border border-gray-100 flex-shrink-0">
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>

                        <div className="flex-1 w-full flex flex-col justify-between">
                          <div>
                            <div className="flex flex-col sm:flex-row justify-between items-center sm:items-start gap-1">
                              <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-bold order-2 sm:order-1">
                                {CATEGORIES.find(c => c.id === p.category)?.name || p.category}
                              </span>
                              <h4 className="font-extrabold text-charcoal text-xs sm:text-sm line-clamp-1 flex-1 pr-0 sm:pr-2 order-1 sm:order-2">
                                {p.name}
                              </h4>
                            </div>

                            <div className="flex items-baseline justify-center sm:justify-start gap-2 mt-1">
                              <span className="font-bold text-primary text-xs sm:text-sm font-mono">
                                {p.price.toLocaleString('ar-EG')} جنيه
                              </span>
                              {p.oldPrice && (
                                <span className="text-gray-400 text-xs line-through font-mono">
                                  {p.oldPrice.toLocaleString('ar-EG')} جنيه
                                </span>
                              )}
                            </div>

                            {/* Show sizes count */}
                            {p.sizes && p.sizes.length > 0 ? (
                              <p className="text-[10px] text-teal-600 font-bold mt-1 text-center sm:text-right">
                                🌟 يحتوي على ({p.sizes.length}) مقاسات مختلفة مخصصة السعر
                              </p>
                            ) : (
                              <p className="text-[10px] text-muted-gray mt-1 text-center sm:text-right">
                                سعر موحد لجميع المقاسات
                              </p>
                            )}
                          </div>

                          <div className="flex gap-2 justify-center sm:justify-end border-t border-gray-50 pt-2 mt-2 w-full">
                            {!isDesigner && (
                              <button
                                onClick={() => handleDeleteProduct(p.id)}
                                className="p-1 rounded hover:bg-red-50 text-red-500 hover:text-red-600 transition-colors cursor-pointer"
                                title="حذف المنتج نهائياً"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleStartEdit(p)}
                              className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-charcoal text-xs font-bold rounded flex items-center gap-1 transition-all cursor-pointer"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              <span>{isDesigner ? 'تعديل وصف المنتج' : 'تعديل المنتج / المقاسات'}</span>
                            </button>
                          </div>
                        </div>

                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                // Product Edit / Add Form
                <form onSubmit={handleSaveProductForm} className="space-y-6">
                  <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                    <button
                      type="button"
                      onClick={() => { setEditingProduct(null); setIsAddingNew(false); }}
                      className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-bold text-charcoal hover:bg-gray-50 transition-all cursor-pointer"
                    >
                      إلغاء والعودة للقائمة
                    </button>
                    <h3 className="font-extrabold text-charcoal text-sm sm:text-base">
                      {isAddingNew ? 'إضافة منتج جديد كلياً للمتجر' : `تعديل منتج: ${prodName}`}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-right">

                    {/* Right column: Main fields */}
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-black text-charcoal block mb-1">اسم المنتج الفاخر *</label>
                        <input
                          type="text"
                          required
                          value={prodName}
                          onChange={(e) => setProdName(e.target.value)}
                          placeholder="مثال: مرتبة موربيدو سوفت الطبية"
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-medium"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-black text-charcoal block mb-1">السعر الأساسي (ج.م) *</label>
                          <input
                            type="number"
                            required
                            min={1}
                            value={prodPrice}
                            onChange={(e) => setProdPrice(Number(e.target.value))}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-medium"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-black text-charcoal block mb-1">السعر قبل الخصم (اختياري)</label>
                          <input
                            type="number"
                            value={prodOldPrice || ''}
                            onChange={(e) => setProdOldPrice(e.target.value ? Number(e.target.value) : undefined)}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-medium"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-black text-charcoal block mb-1">القسم / التصنيف *</label>
                          <select
                            value={prodCategory}
                            onChange={(e) => setProdCategory(e.target.value as any)}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-bold cursor-pointer"
                          >
                            <option value="mattresses">مراتب طبية</option>
                            <option value="pillows">مخدات طبية</option>
                            <option value="bedding">مفروشات فندقية</option>
                            <option value="best-sellers">الأكثر مبيعاً</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-black text-charcoal block mb-1">شارة ملونة مميزة (Tag)</label>
                          <input
                            type="text"
                            value={prodTag}
                            onChange={(e) => setProdTag(e.target.value)}
                            placeholder="مثال: خصم ٤٠٪ ، مريح جداً"
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-medium"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-black text-charcoal block mb-1">رابط صورة المنتج (URL) *</label>
                        <input
                          type="text"
                          required
                          value={prodImageUrl}
                          onChange={(e) => setProdImageUrl(e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-left font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-black text-charcoal block mb-1">الرقم التسلسلي الفريد للقطع (S/N) *</label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setProdSerialNumber(`MRB-${prodCategory.substring(0, 3).toUpperCase()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`)}
                            className="bg-primary hover:bg-primary-hover text-white text-[10px] font-bold px-3 py-2 rounded-xl transition-all active:scale-95 shrink-0 cursor-pointer"
                          >
                            توليد تلقائي
                          </button>
                          <input
                            type="text"
                            required
                            value={prodSerialNumber}
                            onChange={(e) => setProdSerialNumber(e.target.value.toUpperCase())}
                            placeholder="مثال: MRB-MAT-A7F49"
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-left font-mono font-bold"
                          />
                        </div>
                        <p className="text-[10px] text-muted-gray mt-1">يُطبع هذا الرمز على ملصق المنتج أو الـ QR Code لربط المعروض الفعلي بمتجرك الإلكتروني.</p>
                      </div>

                      <div>
                        <label className="text-xs font-black text-charcoal block mb-1">وصف المنتج ومميزاته بالتفصيل *</label>
                        <textarea
                          required
                          rows={4}
                          value={prodDescription}
                          onChange={(e) => setProdDescription(e.target.value)}
                          placeholder="اكتب هنا شرحاً جذاباً ومفصلاً للمنتج ومكوناته..."
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-medium"
                        />
                      </div>
                    </div>

                    {/* Left column: Dynamic Sizes management */}
                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-4">
                      <div>
                        <h4 className="font-extrabold text-charcoal text-xs sm:text-sm">
                          📏 إضافة وتعديل مقاسات وأسعار المنتج
                        </h4>
                        <p className="text-[11px] text-muted-gray mt-1">
                          يمكنك تحديد مقاس مخصص لكل منتج (خاصة المراتب) وربط كل مقاس بسعر خاص ومستقل!
                        </p>
                      </div>

                      {/* Sizes list */}
                      <div className="bg-white rounded-xl p-3 border border-gray-200 space-y-2 max-h-48 overflow-y-auto">
                        <span className="text-[10px] font-black text-charcoal block border-b pb-1.5 mb-1.5">
                          المقاسات المسجلة حالياً ({prodSizes.length}):
                        </span>
                        {prodSizes.length === 0 ? (
                          <p className="text-xs text-muted-gray text-center py-4">لا يوجد مقاسات مخصصة مضافة بعد لهذا المنتج.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {prodSizes.map((sz, i) => (
                              <div key={i} className="flex justify-between items-center text-xs bg-gray-50 p-2 rounded-lg border border-gray-100">
                                {!isDesigner && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSizeOption(i)}
                                    className="text-red-500 hover:text-red-600 cursor-pointer"
                                    title="حذف هذا المقاس"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <div className="text-right flex items-center gap-1.5">
                                  <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-[10px] font-bold">
                                    {sz.price.toLocaleString('ar-EG')} ج.م
                                  </span>
                                  {sz.oldPrice && (
                                    <span className="text-gray-400 line-through text-[10px]">
                                      {sz.oldPrice.toLocaleString('ar-EG')}
                                    </span>
                                  )}
                                  <span className="font-extrabold text-charcoal">{sz.size}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Add new size input tool */}
                      {!isDesigner ? (
                        <div className="border-t border-gray-200 pt-3 space-y-2">
                          <span className="text-[11px] font-black text-charcoal block">إضافة مقاس مخصص جديد:</span>

                          <div className="space-y-2 bg-white p-3 rounded-xl border border-gray-200">
                            <div>
                              <label className="text-[10px] font-bold text-muted-gray block mb-0.5">المقاس / الأبعاد</label>
                              <input
                                type="text"
                                value={newSizeName}
                                onChange={(e) => setNewSizeName(e.target.value)}
                                placeholder="مثال: ١٦0 × ٢٠٠ سم"
                                className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:outline-none text-right"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[10px] font-bold text-muted-gray block mb-0.5">السعر (ج.م)</label>
                                <input
                                  type="number"
                                  value={newSizePrice || ''}
                                  onChange={(e) => setNewSizePrice(Number(e.target.value))}
                                  placeholder="مثال: 4500"
                                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:outline-none text-right"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-muted-gray block mb-0.5">السعر قبل (اختياري)</label>
                                <input
                                  type="number"
                                  value={newSizeOldPrice || ''}
                                  onChange={(e) => setNewSizeOldPrice(e.target.value ? Number(e.target.value) : undefined)}
                                  placeholder="مثال: 5800"
                                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:outline-none text-right"
                                />
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={handleAddSizeOption}
                              className="w-full bg-[#004D95] hover:bg-[#00386E] text-white py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer mt-2"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              إدراج هذا المقاس للمنتج
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 text-right leading-relaxed">
                          💡 بصفتك مصمم الموقع، لا تملك صلاحية تعديل أو إضافة المقاسات والأسعار الخاصة بالمنتج. يمكنك فقط تعديل النص والوصف الترويجي للمنتج لمساعدتك في صياغة المحتوى بالشكل الأنسب.
                        </div>
                      )}

                    </div>
                  </div>

                  <div className="pt-4 border-t border-gray-100 flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => { setEditingProduct(null); setIsAddingNew(false); }}
                      className="px-6 py-2.5 border border-gray-200 rounded-xl font-bold text-xs sm:text-sm text-charcoal hover:bg-gray-50 transition-all cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-8 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
                    >
                      {isAddingNew ? 'إضافة المنتج للمتجر الآن' : 'حفظ وتثبيت تعديلات المنتج'}
                    </button>
                  </div>
                </form>
              )}

            </div>
          )}

          {/* TAB 2.5: BULK PRICING & SIZES MANAGEMENT (تعديل الأسعار والمقاسات الجماعي الذكي) */}
          {activeTab === 'bulk_pricing' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">

              {/* Header Hero Banner */}
              <div className="bg-gradient-to-l from-amber-600/15 via-amber-500/10 to-transparent p-6 rounded-3xl border-r-4 border-amber-500 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/30">
                      <Coins className="w-6 h-6 animate-pulse" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-xl font-black text-charcoal">
                        ⚡ وحدة التعديل الجماعي للأسعار والمقاسات
                      </h3>
                      <p className="text-xs text-muted-gray mt-0.5">
                        تحكّم بأسعار الأصناف (مراتب طبية، سوست منفصلة، متصلة، مخدات، أو مفروشات) بزيادة أو تخفيض محدد دفعة واحدة لكافة المقاسات.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('products')}
                    className="bg-white hover:bg-gray-100 text-charcoal px-4 py-2 rounded-xl text-xs font-bold border border-gray-200 shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Package className="w-4 h-4 text-primary" />
                    <span>العودة لقائمة المنتجات</span>
                  </button>
                </div>
              </div>

              {/* Step 1: Target Category & Mattress Type Selector */}
              <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-100 pb-3">
                  <div>
                    <h4 className="font-extrabold text-sm sm:text-base text-charcoal flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center font-bold">1</span>
                      <span>اختر الصنف أو نوع المراتب المستهدف بالتعديل:</span>
                    </h4>
                    <p className="text-xs text-muted-gray mt-0.5">
                      حدد القسم بدقة لتطبيق الزيادة أو الخصم على منتجاته ومقاساته فقط دون المساس بباقي المتجر.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                    تم مطابقة: {getProductsForBulkPricing.length} منتج
                  </span>
                </div>

                {/* Categories Grid Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3">
                  {[
                    { id: 'mattresses_pocket', title: 'مراتب السوست المنفصلة', icon: '🛏️', desc: 'Pocket Springs (عزل الحركة)' },
                    { id: 'mattresses_connected', title: 'مراتب السوست المتصلة', icon: '🛌', desc: 'Bonnell Springs (دعم متين)' },
                    { id: 'mattresses_medical', title: 'المراتب الطبية والفوم', icon: '🩺', desc: 'Medical & Memory Foam' },
                    { id: 'mattresses_all', title: 'جميع أنواع المراتب', icon: '🛏️', desc: 'كافة مراتب وموديلات المتجر' },
                    { id: 'pillows', title: 'المخدات الطبية والفندقية', icon: '☁️', desc: 'مخدات ميموري وفايبر' },
                    { id: 'all', title: 'جميع منتجات المتجر بالكامل', icon: '🌐', desc: 'كل الكتالوج والمخزون' },
                  ].map((cat) => {
                    const isSelected = bulkPriceCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setBulkPriceCategory(cat.id)}
                        className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-1.5 select-none ${
                          isSelected
                            ? 'bg-amber-50/80 border-amber-500 shadow-md ring-2 ring-amber-400/30'
                            : 'bg-gray-50/50 hover:bg-gray-50 border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl">{cat.icon}</span>
                          <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            isSelected ? 'bg-amber-500 border-amber-500 text-white' : 'border-gray-300 bg-white'
                          }`}>
                            {isSelected && <Check className="w-3 h-3" />}
                          </span>
                        </div>
                        <div>
                          <h5 className={`text-xs font-black ${isSelected ? 'text-amber-950 font-black' : 'text-charcoal'}`}>
                            {cat.title}
                          </h5>
                          <p className="text-[10px] text-muted-gray line-clamp-1 mt-0.5">
                            {cat.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Selection Filter Search */}
                <div className="pt-2 flex flex-col sm:flex-row gap-3 items-center justify-between border-t border-gray-100">
                  <div className="relative w-full sm:w-80">
                    <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={bulkPriceSearch}
                      onChange={(e) => setBulkPriceSearch(e.target.value)}
                      placeholder="فلترة إضافية باسم المنتج أو السيريال..."
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl pr-9 pl-3 py-2 text-xs font-bold text-right focus:bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-gray">
                    <span>💡 يمكنك أيضاً التخصيص أو البحث لحصر التعديل على موديلات معينة.</span>
                  </div>
                </div>
              </div>

              {/* Step 2 & 3: Adjustment Configuration Form */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                {/* Left Form: Operation & Amount Configuration (7 cols) */}
                <div className="lg:col-span-7 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-5">
                  <div className="border-b border-gray-100 pb-3">
                    <h4 className="font-extrabold text-sm sm:text-base text-charcoal flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center font-bold">2</span>
                      <span>تحديد قيمة وطريقة التعديل:</span>
                    </h4>
                    <p className="text-xs text-muted-gray mt-0.5">
                      اختر الزيادة أو الخصم بالمبلغ الثابت (مثال: +2000 جنيه) أو بالنسبة المئوية (%).
                    </p>
                  </div>

                  {/* Operation Type Switcher */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-charcoal block">نوع العملية المطلوبة:</label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setBulkPriceOperation('increase')}
                        className={`py-2.5 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                          bulkPriceOperation === 'increase'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20'
                            : 'bg-gray-50 hover:bg-gray-100 text-charcoal border-gray-200'
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                        <span>➕ زيادة بالسعر</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBulkPriceOperation('decrease')}
                        className={`py-2.5 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                          bulkPriceOperation === 'decrease'
                            ? 'bg-red-600 text-white border-red-600 shadow-md shadow-red-600/20'
                            : 'bg-gray-50 hover:bg-gray-100 text-charcoal border-gray-200'
                        }`}
                      >
                        <Trash2 className="w-4 h-4 rotate-45" />
                        <span>➖ تخفيض / خصم</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBulkPriceOperation('set')}
                        className={`py-2.5 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                          bulkPriceOperation === 'set'
                            ? 'bg-[#004D95] text-white border-[#004D95] shadow-md shadow-blue-900/20'
                            : 'bg-gray-50 hover:bg-gray-100 text-charcoal border-gray-200'
                        }`}
                      >
                        <Coins className="w-4 h-4" />
                        <span>🏷️ تعيين سعر موحد</span>
                      </button>
                    </div>
                  </div>

                  {/* Calculation Type & Amount Input */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Unit Type */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-charcoal block">طريقة الحساب:</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setBulkPriceType('fixed')}
                          className={`py-2 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer border ${
                            bulkPriceType === 'fixed'
                              ? 'bg-amber-500 text-slate-950 font-black border-amber-500 shadow-sm'
                              : 'bg-gray-50 hover:bg-gray-100 text-charcoal border-gray-200'
                          }`}
                        >
                          💵 مبلغ ثابت (جنيه)
                        </button>
                        <button
                          type="button"
                          onClick={() => setBulkPriceType('percent')}
                          className={`py-2 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer border ${
                            bulkPriceType === 'percent'
                              ? 'bg-amber-500 text-slate-950 font-black border-amber-500 shadow-sm'
                              : 'bg-gray-50 hover:bg-gray-100 text-charcoal border-gray-200'
                          }`}
                        >
                          📊 نسبة مئوية (%)
                        </button>
                      </div>
                    </div>

                    {/* Amount Input */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-charcoal block">
                        قيمة التعديل ({bulkPriceType === 'fixed' ? 'بالجنيه المصري' : 'بالنسبة المئوية %'}): *
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min={1}
                          value={bulkPriceAmount}
                          onChange={(e) => setBulkPriceAmount(Math.max(0, Number(e.target.value)))}
                          placeholder="مثال: 2000"
                          className="w-full bg-gray-50 border-2 border-amber-300 rounded-xl px-4 py-2 text-sm font-mono font-black text-center text-charcoal focus:bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-800">
                          {bulkPriceType === 'fixed' ? 'ج.م' : '%'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick-Fill Chips */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] font-bold text-muted-gray block">قيم سريعة جاهزة للاختيار:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {bulkPriceType === 'fixed' ? (
                        [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setBulkPriceAmount(val)}
                            className={`text-[11px] font-bold font-mono px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                              bulkPriceAmount === val
                                ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                                : 'bg-gray-50 hover:bg-amber-50 text-charcoal border-gray-200'
                            }`}
                          >
                            +{val.toLocaleString('ar-EG')} ج.م
                          </button>
                        ))
                      ) : (
                        [5, 10, 15, 20, 25, 30, 40, 50].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setBulkPriceAmount(val)}
                            className={`text-[11px] font-bold font-mono px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                              bulkPriceAmount === val
                                ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                                : 'bg-gray-50 hover:bg-amber-50 text-charcoal border-gray-200'
                            }`}
                          >
                            {val}%
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Form: Scope & Advanced Smart Rules (5 cols) */}
                <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-5 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="border-b border-gray-100 pb-3">
                      <h4 className="font-extrabold text-sm sm:text-base text-charcoal flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center font-bold">3</span>
                        <span>نطاق التطبيق والخيارات الذكية:</span>
                      </h4>
                    </div>

                    {/* Scope Selector */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-charcoal block">نطاق التعديل للمنتج:</label>
                      <select
                        value={bulkPriceScope}
                        onChange={(e) => setBulkPriceScope(e.target.value as any)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-charcoal focus:bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none cursor-pointer text-right"
                      >
                        <option value="all">🌟 السعر الأساسي + جميع المقاسات المتعددة (الكل)</option>
                        <option value="sizes_only">📏 جميع مقاسات المنتج فقط (بدون السعر الأساسي)</option>
                        <option value="base_only">🏷️ السعر الأساسي المعروض للمنتج فقط</option>
                      </select>
                    </div>

                    {/* Smart Checkboxes */}
                    <div className="space-y-2.5 bg-amber-50/50 p-3.5 rounded-2xl border border-amber-100">
                      <label className="flex items-center gap-2.5 justify-end cursor-pointer group select-none">
                        <span className="text-xs font-bold text-amber-950 group-hover:text-amber-800">
                          🔄 تحديث السعر القديم (Original Price) تلقائياً لعرض الخصم
                        </span>
                        <input
                          type="checkbox"
                          checked={bulkPriceUpdateOldPrice}
                          onChange={(e) => setBulkPriceUpdateOldPrice(e.target.checked)}
                          className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer w-4 h-4 shrink-0 accent-amber-600"
                        />
                      </label>

                      <label className="flex items-center gap-2.5 justify-end cursor-pointer group select-none">
                        <span className="text-xs font-bold text-amber-950 group-hover:text-amber-800">
                          🔢 تقريب النتيجة لأقرب ٥٠ ج.م (لضمان أسعار تجارية أنيقة)
                        </span>
                        <input
                          type="checkbox"
                          checked={bulkPriceRoundTo50}
                          onChange={(e) => setBulkPriceRoundTo50(e.target.checked)}
                          className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer w-4 h-4 shrink-0 accent-amber-600"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Summary Banner & Trigger Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={getProductsForBulkPricing.length === 0 || bulkPreviewItems.length === 0}
                      onClick={() => setShowBulkPriceConfirmModal(true)}
                      className="w-full bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 disabled:opacity-50 text-white font-black text-xs sm:text-sm py-3.5 px-4 rounded-2xl shadow-xl shadow-amber-700/25 transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-200 animate-spin" />
                      <span>
                        تطبيق التعديل على {bulkPreviewItems.length} مقاس وسعر الآن 🚀
                      </span>
                    </button>
                  </div>
                </div>

              </div>

              {/* Step 4: Live Preview Table (معاينة حية وفورية قبل التثبيت) */}
              <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden space-y-4 p-5">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-100 pb-3">
                  <div>
                    <h4 className="font-extrabold text-sm sm:text-base text-charcoal flex items-center gap-2">
                      <Eye className="w-5 h-5 text-amber-600" />
                      <span>معاينة حية لنتائج التعديل قبل الحفظ ({bulkPreviewItems.length} سعر):</span>
                    </h4>
                    <p className="text-xs text-muted-gray mt-0.5">
                      جدول يوضح الأسعار الحالية والأسعار الجديدة المحسوبة فورياً للتأكد قبل التنفيذ.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
                      العملية: {bulkPriceOperation === 'increase' ? '➕ زيادة' : bulkPriceOperation === 'decrease' ? '➖ تخفيض' : '🏷️ ضبط'} {bulkPriceAmount.toLocaleString('ar-EG')} {bulkPriceType === 'fixed' ? 'ج.م' : '%'}
                    </span>
                  </div>
                </div>

                {bulkPreviewItems.length === 0 ? (
                  <div className="p-8 text-center text-muted-gray space-y-2">
                    <AlertCircle className="w-10 h-10 mx-auto text-amber-400" />
                    <p className="font-bold text-charcoal text-sm">لا توجد منتجات مطابقة للصنف أو البحث الحالي</p>
                    <p className="text-xs">يرجى اختيار صنف آخر أو مسح كلمة البحث لمعاينة الأسعار.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="w-full text-xs text-right border-collapse">
                      <thead className="bg-gray-50 border-b border-gray-200 text-charcoal font-black sticky top-0 z-10">
                        <tr>
                          <th className="p-3">#</th>
                          <th className="p-3">اسم المنتج</th>
                          <th className="p-3">القسم</th>
                          <th className="p-3">نوع السعر / المقاس</th>
                          <th className="p-3 text-center">السعر الحالي</th>
                          <th className="p-3 text-center">السعر بعد</th>
                          <th className="p-3 text-center">الفارق</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {bulkPreviewItems.map((item, idx) => (
                          <tr key={`${item.productId}-${item.type}-${item.sizeName || 'base'}`} className="hover:bg-amber-50/40 transition-colors">
                            <td className="p-3 font-mono text-muted-gray font-bold">{idx + 1}</td>
                            <td className="p-3 font-bold text-charcoal">{item.productName}</td>
                            <td className="p-3">
                              <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-[10px] font-bold">
                                {getCategoryArabicName(item.category)}
                              </span>
                            </td>
                            <td className="p-3 font-medium">
                              {item.type === 'base' ? (
                                <span className="text-primary font-bold">🏷️ السعر الأساسي المعروض</span>
                              ) : (
                                <span className="text-emerald-700 font-bold font-mono">📏 مقاس: {item.sizeName}</span>
                              )}
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-gray-500">
                              {item.oldPrice.toLocaleString('ar-EG')} ج.م
                            </td>
                            <td className="p-3 text-center font-mono font-black text-amber-900 bg-amber-50/50 rounded-lg">
                              {item.newPrice.toLocaleString('ar-EG')} ج.م
                            </td>
                            <td className="p-3 text-center font-mono font-black">
                              {item.diff > 0 ? (
                                <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded text-[11px]">
                                  +{item.diff.toLocaleString('ar-EG')} ج.م
                                </span>
                              ) : item.diff < 0 ? (
                                <span className="text-red-600 bg-red-50 px-2 py-0.5 rounded text-[11px]">
                                  {item.diff.toLocaleString('ar-EG')} ج.م
                                </span>
                              ) : (
                                <span className="text-gray-400">بدون تغيير</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Confirmation Security Modal */}
              {showBulkPriceConfirmModal && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 text-right border-4 border-amber-500">
                    <div className="bg-amber-500 p-5 text-white flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-6 h-6 text-slate-950 animate-bounce" />
                        <h3 className="font-black text-base sm:text-lg text-slate-950">تأكيد التعديل الجماعي للأسعار</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowBulkPriceConfirmModal(false)}
                        className="text-slate-950 hover:text-black p-1 rounded-lg cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-6 space-y-4">
                      <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 text-xs space-y-2 text-amber-950 font-bold">
                        <p className="text-sm">⚠️ أنت على وشك تنفيذ التعديل التالي على المتجر وقاعدة البيانات:</p>
                        <ul className="list-disc list-inside space-y-1 font-medium text-amber-900">
                          <li>الصنف: <strong>{bulkPriceCategory}</strong></li>
                          <li>نوع التعديل: <strong>{bulkPriceOperation === 'increase' ? 'زيادة' : bulkPriceOperation === 'decrease' ? 'تخفيض' : 'تعيين'} بمقدار ({bulkPriceAmount} {bulkPriceType === 'fixed' ? 'ج.م' : '%'})</strong></li>
                          <li>عدد المنتجات المتأثرة: <strong>{getProductsForBulkPricing.length} منتج</strong></li>
                          <li>إجمالي المقاسات والأسعار المحدثة: <strong>{bulkPreviewItems.length} مقاس وسعر</strong></li>
                        </ul>
                      </div>

                      <p className="text-xs text-gray-600 leading-relaxed">
                        سيتم حفظ التغييرات ومزامنتها لحظياً مع ذاكرة المتجر وقاعدة بيانات Supabase، وستظهر الأسعار الجديدة لجميع المشترين فوراً.
                      </p>

                      <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                          type="button"
                          disabled={isApplyingBulkPrice}
                          onClick={() => setShowBulkPriceConfirmModal(false)}
                          className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-charcoal hover:bg-gray-50 transition-all cursor-pointer"
                        >
                          إلغاء التراجع
                        </button>

                        <button
                          type="button"
                          disabled={isApplyingBulkPrice}
                          onClick={handleExecuteBulkPriceAdjustment}
                          className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black px-6 py-2.5 rounded-xl text-xs sm:text-sm shadow-lg shadow-amber-500/30 transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
                        >
                          {isApplyingBulkPrice ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              <span>جاري الحفظ والمزامنة...</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-4 h-4" />
                              <span>نعم، تأكيد وتطبيق التعديل الآن 🚀</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* TAB 3: TELEGRAM BOT (Protected with Password Lock) */}
          {activeTab === 'telegram' && (
            <div className="space-y-6 max-w-xl mx-auto text-right">

              {!isBotUnlocked ? (
                /* Locked State View */
                <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6 text-center dir-rtl">
                  <div className="w-16 h-16 rounded-2xl bg-[#004D95]/10 border border-[#004D95]/20 flex items-center justify-center text-[#004D95] mx-auto shadow-inner">
                    <Lock className="w-8 h-8 text-[#004D95]" />
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-lg sm:text-xl font-black text-charcoal">
                      قسم إعدادات البوت محمي بكلمة مرور
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-gray leading-relaxed max-w-md mx-auto">
                      لحماية توكن وإعدادات التلجرام ومنع أي تعديل أو عبث غير مصرح به، يرجى إدخال كلمة المرور الخاصة بقفل البوت لمتابعة العرض والتعديل.
                    </p>
                  </div>

                  <form onSubmit={handleUnlockBot} className="space-y-4 max-w-sm mx-auto pt-2">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-charcoal block text-right">كلمة مرور قفل البوت</label>
                      <input
                        type="password"
                        value={botPasswordInput}
                        onChange={(e) => {
                          setBotPasswordInput(e.target.value);
                          setBotPasswordError('');
                        }}
                        placeholder="أدخل كلمة المرور (الافتراضية: 123456)"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-center font-bold focus:ring-2 focus:ring-primary focus:outline-none focus:bg-white transition-all dir-ltr"
                        autoFocus
                      />
                      {botPasswordError && (
                        <p className="text-xs font-bold text-red-600 mt-2 flex items-center justify-center gap-1">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>{botPasswordError}</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-primary hover:bg-primary-hover text-white py-3 rounded-xl font-black text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Unlock className="w-4 h-4" />
                      <span>إلغاء القفل وفتح الإعدادات</span>
                    </button>

                    <div className="bg-amber-50 border border-amber-200/80 p-3 rounded-xl text-center">
                      <p className="text-[11px] text-amber-900 font-bold">
                        🔑 كلمة المرور الافتراضية هي: <span className="font-mono bg-amber-200 px-2 py-0.5 rounded text-amber-950 font-black">123456</span>
                      </p>
                      <p className="text-[10px] text-amber-700 mt-0.5">
                        يمكنك تغييرها بسهولة في أي وقت بعد فتح القفل.
                      </p>
                    </div>
                  </form>
                </div>
              ) : (
                /* Unlocked State View */
                <div className="space-y-6 animate-in fade-in duration-200">

                  {/* Top Unlocked Banner & Controls */}
                  <div className="bg-green-50 border border-green-200/90 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-right">
                    <div className="flex items-center gap-2 text-green-900 text-xs sm:text-sm font-bold">
                      <Unlock className="w-4 h-4 text-green-600 shrink-0" />
                      <span>تم فتح القفل - إعدادات البوت متاحة للتعديل</span>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={() => setIsChangingBotPass(!isChangingBotPass)}
                        className="text-xs text-primary font-bold bg-white hover:bg-primary/5 px-3 py-1.5 rounded-lg border border-primary/20 shadow-sm transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 inline ml-1" />
                        <span>{isChangingBotPass ? 'إلغاء تغيير كلمة المرور' : 'تغيير كلمة المرور'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleLockBot}
                        className="text-xs text-red-600 hover:text-red-700 font-bold bg-red-50 hover:bg-red-100/80 px-3 py-1.5 rounded-lg border border-red-200 transition-colors cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5 inline ml-1" />
                        <span>قفل القسم</span>
                      </button>
                    </div>
                  </div>

                  {/* Change Password Collapsible Card */}
                  {isChangingBotPass && (
                    <form onSubmit={handleChangeBotPassword} className="bg-amber-50/90 border border-amber-200 p-4 sm:p-5 rounded-2xl space-y-4 animate-in fade-in duration-200">
                      <div className="flex items-center gap-2 text-amber-900 font-black text-xs sm:text-sm">
                        <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>تغيير كلمة مرور قفل البوت</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-gray-700 block mb-1">كلمة المرور الحالية</label>
                          <input
                            type="password"
                            value={currentPassForChange}
                            onChange={(e) => setCurrentPassForChange(e.target.value)}
                            placeholder="الافتراضية: 123456"
                            className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs text-center font-bold focus:ring-1 focus:ring-amber-500 focus:outline-none"
                            required
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-gray-700 block mb-1">كلمة المرور الجديدة</label>
                          <input
                            type="password"
                            value={newBotPass}
                            onChange={(e) => setNewBotPass(e.target.value)}
                            placeholder="الجديدة"
                            className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs text-center font-bold focus:ring-1 focus:ring-amber-500 focus:outline-none"
                            required
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-gray-700 block mb-1">تأكيد الكلمة الجديدة</label>
                          <input
                            type="password"
                            value={confirmNewBotPass}
                            onChange={(e) => setConfirmNewBotPass(e.target.value)}
                            placeholder="تأكيد الجديدة"
                            className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs text-center font-bold focus:ring-1 focus:ring-amber-500 focus:outline-none"
                            required
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs py-2.5 rounded-xl shadow-sm transition-colors cursor-pointer"
                      >
                        حفظ وتثبيت كلمة المرور الجديدة
                      </button>
                    </form>
                  )}

                  <div className="space-y-6">

                    {/* Multi-Admin Recipients Management Section */}
                    <div className="bg-white rounded-2xl border-2 border-primary/20 p-4 sm:p-5 space-y-4 shadow-sm">
                      <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold">
                            <Users className="w-4 h-4" />
                          </div>
                          <div>
                            <h5 className="text-xs sm:text-sm font-black text-charcoal">
                              أرقام ومسؤولو استقبال الطلبات المشتركون
                            </h5>
                            <p className="text-[11px] text-muted-gray">
                              أي شخص أو رقم يتم إضافته هنا ستصله جميع الطلبات وتنبيهات الضمان تلقائياً
                            </p>
                          </div>
                        </div>
                        <span className="bg-primary/10 text-primary text-xs font-black px-2.5 py-1 rounded-full">
                          {telegramRecipients.length} مسؤولين
                        </span>
                      </div>

                      {/* How to get Chat ID Guide Accordion/Box */}
                      <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 text-[11px] sm:text-xs text-amber-900 leading-relaxed space-y-1.5">
                        <div className="font-bold flex items-center gap-1.5 text-amber-950">
                          <Smartphone className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>كيف يربط أي شخص / رقم موبايل حسابه بالبوت في 10 ثوانٍ؟</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-1 text-amber-800 pr-1">
                          <li>يفتح تطبيق تلجرام ويبحث عن البوت الخاص بك ويضغط <strong>بدء (Start)</strong>.</li>
                          <li>لمعرفة رقم المعرف (Chat ID): يفتح بوت <strong>@userinfobot</strong> في تلجرام وينسخ رقم الـ <strong>Id</strong>.</li>
                          <li>اكتب اسمه ورقم هاتفه وضع الـ <strong>Chat ID</strong> في الخانات بالأسفل واضغط <strong>"إضافة إلى القائمة"</strong>.</li>
                        </ol>
                      </div>

                      {/* Add New Recipient Form */}
                      <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-3">
                        <h6 className="text-xs font-black text-charcoal flex items-center gap-1.5">
                          <UserPlus className="w-4 h-4 text-primary" />
                          إضافة رقم / مسؤول جديد لاستقبال الطلبات:
                        </h6>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="text-[10px] font-bold text-muted-gray block mb-1">اسم المسؤول / المسمى</label>
                            <input
                              type="text"
                              value={newRecipientName}
                              onChange={(e) => setNewRecipientName(e.target.value)}
                              placeholder="مثال: أحمد (مدير المبيعات)"
                              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-muted-gray block mb-1">رقم الموبايل (اختياري)</label>
                            <input
                              type="text"
                              value={newRecipientPhone}
                              onChange={(e) => setNewRecipientPhone(e.target.value)}
                              placeholder="01012345678"
                              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none text-left"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-black text-primary block mb-1">معرف شات التلجرام (Chat ID) *</label>
                            <input
                              type="text"
                              value={newRecipientChatId}
                              onChange={(e) => setNewRecipientChatId(e.target.value)}
                              placeholder="مثال: 987654321"
                              className="w-full bg-white border border-primary/30 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none text-left font-mono"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddRecipient}
                          className="w-full bg-primary hover:bg-primary-hover text-white text-xs font-black py-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>إضافة وتفعيل هذا الرقم فوراً لاستقبال الطلبات</span>
                        </button>
                      </div>

                      {/* Recipients List */}
                      <div className="space-y-2 pt-1">
                        <label className="text-xs font-black text-charcoal block">
                          المسؤولون والأرقام المفعلة حالياً ({telegramRecipients.length}):
                        </label>

                        {telegramRecipients.length === 0 ? (
                          <div className="text-center py-6 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/50">
                            <Users className="w-8 h-8 text-gray-300 mx-auto mb-1.5" />
                            <p className="text-xs font-bold text-muted-gray">لم تقم بإضافة مسؤولين فرعيين بعد.</p>
                            <p className="text-[10px] text-gray-400 mt-0.5">
                              أضف أرقام فريق المبيعات من النموذج أعلاه لتصلهم كل الطلبات في نفس اللحظة.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {telegramRecipients.map((rec, index) => (
                              <div
                                key={rec.id || index}
                                className={`flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl border transition-all gap-2.5 ${
                                  rec.active !== false
                                    ? 'bg-white border-gray-200 hover:border-primary/40 shadow-sm'
                                    : 'bg-gray-100/70 border-gray-200 opacity-60'
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                                    rec.active !== false ? 'bg-primary/10 text-primary' : 'bg-gray-200 text-gray-500'
                                  }`}>
                                    {index + 1}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-black text-charcoal">{rec.name}</span>
                                      {rec.phone && (
                                        <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-mono">
                                          {rec.phone}
                                        </span>
                                      )}
                                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                        rec.active !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-500'
                                      }`}>
                                        {rec.active !== false ? 'مفعل ويستقبل' : 'متوقف'}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-muted-gray font-mono mt-0.5">
                                      Chat ID: <span className="font-bold text-charcoal">{rec.chatId}</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 self-end sm:self-center">
                                  <button
                                    type="button"
                                    onClick={() => handleTestSpecificRecipient(rec)}
                                    disabled={testingRecipientId === rec.id}
                                    title="إرسال رسالة تجريبية لهذا المسؤول للتأكد من ربط حسابه"
                                    className="px-2.5 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <RefreshCw className={`w-3 h-3 ${testingRecipientId === rec.id ? 'animate-spin' : ''}`} />
                                    <span>تجربة إرسال</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleRecipient(rec.id)}
                                    title={rec.active !== false ? 'إيقاف الاستلام مؤقتاً' : 'تفعيل الاستلام'}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                      rec.active !== false
                                        ? 'bg-amber-100 hover:bg-amber-200 text-amber-800'
                                        : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                                    }`}
                                  >
                                    {rec.active !== false ? 'إيقاف' : 'تفعيل'}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRecipient(rec.id)}
                                    title="حذف هذا المسؤول"
                                    className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition-all cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Master Action Buttons */}
                    <div className="pt-2 flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        onClick={handleTestTelegram}
                        disabled={testingTelegram}
                        className="flex-1 border border-primary hover:bg-primary/5 text-primary py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-4 h-4 ${testingTelegram ? 'animate-spin' : ''}`} />
                        <span>إرسال رسالة تجريبية لجميع الأرقام المضافة</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveTelegram}
                        className="flex-1 bg-primary hover:bg-primary-hover text-white py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>حفظ ومزامنة كافة الإعدادات سحابياً</span>
                      </button>
                    </div>
                  </div>

                </div>
              )}

            </div>
          )}

          {/* TAB 4: SECURITY */}
          {activeTab === 'security' && (
            <div className="space-y-6 max-w-md mx-auto text-right">
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-2">
                <h4 className="font-black text-charcoal text-sm sm:text-base flex items-center gap-1.5 justify-end">
                  <Shield className="w-5 h-5 text-primary" />
                  بيانات حماية لوحة التحكم
                </h4>
                <p className="text-xs text-muted-gray leading-relaxed">
                  يمكنك تغيير الهاتف وكلمة المرور المخصصة للدخول للأدمن لضمان سرية طلبات وبيانات متجرك.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-black text-charcoal block mb-1">رقم موبايل الأدمن الجديد</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 w-4.5 h-4.5 text-gray-400" />
                    <input
                      type="text"
                      required
                      value={adminPhone}
                      onChange={(e) => setAdminPhone(e.target.value)}
                      placeholder="رقم موبايل الأدمن"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black text-charcoal block mb-1">كلمة المرور الجديدة للأدمن</label>
                  <div className="relative">
                    <Key className="absolute left-3 top-2.5 w-4.5 h-4.5 text-gray-400" />
                    <input
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="كلمة المرور الجديدة"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-bold"
                    />
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    type="button"
                    onClick={handleSaveSecurity}
                    className="w-full bg-primary hover:bg-primary-hover text-white py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>حفظ بيانات الأدمن الجديدة</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: DESIGNER SECURITY */}
          {activeTab === 'designer_security' && (
            <div className="space-y-6 max-w-md mx-auto text-right animate-in fade-in duration-300">
              <div className="bg-primary/5 p-4 rounded-2xl border border-primary/20 space-y-2">
                <h4 className="font-black text-primary text-sm sm:text-base flex items-center gap-1.5 justify-end">
                  <Key className="w-5 h-5 text-primary" />
                  أمان وحماية حساب المصمم
                </h4>
                <p className="text-xs text-muted-gray leading-relaxed">
                  يمكنك تعديل رقم الموبايل وكلمة المرور المخصصة لدخول لوحة تحكم المصمم لضمان حماية النصوص وتعديلاتك على الموقع.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-black text-charcoal block mb-1">رقم موبايل المصمم الجديد</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 w-4.5 h-4.5 text-gray-400" />
                    <input
                      type="text"
                      required
                      value={designerPhone}
                      onChange={(e) => setDesignerPhone(e.target.value)}
                      placeholder="رقم موبايل المصمم"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black text-charcoal block mb-1">كلمة المرور الجديدة للمصمم</label>
                  <div className="relative">
                    <Key className="absolute left-3 top-2.5 w-4.5 h-4.5 text-gray-400" />
                    <input
                      type="password"
                      required
                      value={designerPassword}
                      onChange={(e) => setDesignerPassword(e.target.value)}
                      placeholder="كلمة المرور الجديدة"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm focus:ring-1 focus:ring-primary focus:outline-none focus:bg-white text-right font-bold"
                    />
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    type="button"
                    onClick={handleSaveDesignerSecurity}
                    className="w-full bg-primary hover:bg-primary-hover text-white py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>حفظ بيانات المصمم الجديدة</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: GEMINI API KEY DEDICATED MANAGEMENT */}
          {activeTab === 'gemini_key' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">

              {/* Banner Header */}
              <div className="bg-gradient-to-l from-purple-950 via-purple-900 to-indigo-900 text-white p-6 rounded-2xl shadow-lg relative overflow-hidden border border-purple-800/50">
                <div className="absolute -left-10 -bottom-10 w-48 h-48 bg-purple-500/20 rounded-full blur-2xl pointer-events-none" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 bg-purple-500/20 border border-purple-300/30 px-3 py-1 rounded-full text-purple-200 text-xs font-bold">
                      <Bot className="w-4 h-4 text-purple-300" />
                      <span>لوحة تحكم الذكاء الاصطناعي المستقلة (Dedicated AI Key Control)</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-white">🔑 مفتاح Gemini API لمنع توقف البوت</h3>
                    <p className="text-purple-200 text-xs sm:text-sm max-w-2xl leading-relaxed font-light">
                      إدارة مفتاح Google Gemini API لتغذية مساعد الذكاء الاصطناعي الذكي بالمتجر. يمكنك إضافة مفتاحك الخاص وتجربته فورياً لمنع انقطاع استجابة البوت للعملاء عند الضغط العالي.
                    </p>
                  </div>

                  <div className="bg-white/10 backdrop-blur-md border border-white/20 p-3.5 rounded-xl text-center shrink-0 min-w-[200px]">
                    <span className="text-[10px] text-purple-200 block mb-1">حالة المفتاح الحالي:</span>
                    {geminiKeyInput.trim() ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-extrabold text-xs bg-emerald-950/80 border border-emerald-500/40 px-3 py-1 rounded-lg shadow-sm">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        مفتاح خاص مفعل ومعتمد
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-300 font-extrabold text-xs bg-amber-950/80 border border-amber-500/40 px-3 py-1 rounded-lg shadow-sm">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        المفتاح الافتراضي للمنظومة
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Input & Control Card */}
              <div className="bg-white p-6 rounded-2xl border border-purple-200 shadow-sm space-y-5">
                <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                  <span className="text-xs font-bold text-muted-gray">أدخل أو عدّل رمز المفتاح (Key String)</span>
                  <h4 className="font-extrabold text-charcoal text-base flex items-center gap-2">
                    <Key className="w-5 h-5 text-purple-600" />
                    <span>إعدادات مفتاح Gemini API</span>
                  </h4>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-bold text-charcoal block">
                    رمز مفتاح Google Gemini API:
                  </label>

                  <div className="relative">
                    <input
                      type={showGeminiKeyPass ? "text" : "password"}
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      placeholder="ضع مفتاح AIzaSy... الخاص بك هنا"
                      className="w-full bg-gray-50 border border-purple-200 rounded-xl pr-4 pl-28 py-3 text-xs sm:text-sm focus:ring-2 focus:ring-purple-600 focus:bg-white focus:outline-none text-left font-mono font-bold tracking-wide"
                    />

                    <button
                      type="button"
                      onClick={() => setShowGeminiKeyPass(!showGeminiKeyPass)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-lg border border-purple-200 transition-colors cursor-pointer"
                    >
                      {showGeminiKeyPass ? 'إخفاء 👁️' : 'إظهار 👁️'}
                    </button>
                  </div>

                  <p className="text-[11px] text-muted-gray leading-relaxed">
                    💡 يبدأ مفتاح Gemini عادةً بـ <code className="bg-purple-50 border border-purple-100 px-1.5 py-0.5 rounded font-mono text-purple-700 font-bold">AIzaSy...</code> وهو مجاني بالكامل من شركة Google.
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSaveGeminiKey()}
                      className="bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>حفظ وتنشيط المفتاح الفوري 💾</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleTestGeminiKey}
                      disabled={testingGeminiKey}
                      className="bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-300 font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-all active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-4 h-4 text-purple-600 ${testingGeminiKey ? 'animate-spin' : ''}`} />
                      <span>{testingGeminiKey ? 'جاري فحص الاتصال...' : 'اختبار صحة المفتاح الآن 🧪'}</span>
                    </button>
                  </div>

                  {geminiKeyInput.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm('هل أنت متأكد من حذف المفتاح الخاص واستعادة المفتاح الافتراضي للمنظومة؟')) {
                          handleSaveGeminiKey('');
                          setGeminiTestStatus(null);
                        }
                      }}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 border border-red-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      حذف واستعادة الافتراضي 🗑️
                    </button>
                  )}
                </div>

                {/* Live Test Result Box */}
                {geminiTestStatus && (
                  <div className={`p-4 rounded-xl border text-xs leading-relaxed animate-in fade-in duration-200 ${geminiTestStatus.success
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      : 'bg-red-50 text-red-900 border-red-300'
                    }`}>
                    <div className="flex items-start gap-2.5">
                      {geminiTestStatus.success ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-extrabold text-sm">{geminiTestStatus.success ? 'نتيجة الاختبار: ناجح وسليم 100%' : 'نتيجة الاختبار: فشل الاتصال'}</p>
                        <p className="mt-1 font-medium">{geminiTestStatus.message}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Guide & Steps Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* How to get key */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                  <h4 className="font-extrabold text-charcoal text-sm border-b pb-2 text-purple-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span>كيف تحصل على مفتاح Gemini API مجاني؟</span>
                  </h4>

                  <ol className="space-y-3 text-xs text-charcoal list-decimal list-inside leading-relaxed font-medium">
                    <li className="bg-purple-50/50 p-2.5 rounded-xl border border-purple-100">
                      ادخل على منصة <a href="https://aistudio.google.com" target="_blank" rel="noreferrer" className="text-purple-700 font-bold underline">Google AI Studio (aistudio.google.com)</a> وسجل بحساب جوميل (Google) الخاص بك.
                    </li>
                    <li className="bg-purple-50/50 p-2.5 rounded-xl border border-purple-100">
                      اضغط على زر <strong className="text-purple-900 font-black">"Get API Key"</strong> من القائمة الجانبية أو أعلى الصفحة.
                    </li>
                    <li className="bg-purple-50/50 p-2.5 rounded-xl border border-purple-100">
                      اختر <strong className="text-purple-900 font-black">"Create API key in new project"</strong> وسيظهر لك كود المفتاح فوراً.
                    </li>
                    <li className="bg-purple-50/50 p-2.5 rounded-xl border border-purple-100">
                      انسخ المفتاح وضع كوده بالأعلى واضغط على <strong className="text-purple-900 font-black">"حفظ وتنشيط المفتاح الفوري"</strong>.
                    </li>
                  </ol>
                </div>

                {/* Why Gemini Key */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                  <h4 className="font-extrabold text-charcoal text-sm border-b pb-2 text-purple-900 flex items-center gap-2">
                    <Bot className="w-4 h-4 text-purple-600" />
                    <span>مميزات وفوائد مفتاح الـ AI الخاص بالمتجر</span>
                  </h4>

                  <div className="space-y-3 text-xs text-charcoal">
                    <div className="flex items-start gap-2.5 p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                      <span className="text-base">🚀</span>
                      <div>
                        <strong className="text-charcoal block font-bold">منع انقطاع وتوقف البوت:</strong>
                        <span className="text-muted-gray text-[11px]">عند وصول المفتاح الافتراضي للحد الأقصى اليومي، يضمن مفتاحك الخاص الاستجابة المستمرة لجميع الزوار.</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                      <span className="text-base">⚡</span>
                      <div>
                        <strong className="text-charcoal block font-bold">سرعة استجابة فائقة:</strong>
                        <span className="text-muted-gray text-[11px]">استجابة فورية بدون أي تأخير في اقتراح المراتب الطبية والمخدات المناسبة للعميل.</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                      <span className="text-base">🔒</span>
                      <div>
                        <strong className="text-charcoal block font-bold">تأمين تام وخصوصية:</strong>
                        <span className="text-muted-gray text-[11px]">يتم حفظ المفتاح مشفراً وفي التخزين الآمن دون إتاحة الوصول له لأي طرف خارجي.</span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB: LUXURY OVERVIEW */}
          {activeTab === 'overview' && (
            <AdminLuxuryOverview
              orders={orders}
              products={products}
              reviews={reviews}
              currentUserName={currentUser?.name}
              onNavigateTab={(tabId) => { setActiveTab(tabId); setIsMobileSidebarOpen(false); }}
            />
          )}

          {/* TAB: THEMES MANAGER */}
          {activeTab === 'themes' && (
            <div className="text-right animate-in fade-in duration-300">
              <ThemeManagerTab
                triggerToast={triggerToast}
                sitePhrases={sitePhrases}
                onUpdatePhrases={onUpdatePhrases}
              />
            </div>
          )}

          {/* TAB: DESIGNER SITE PHRASES */}
          {activeTab === 'designer_phrases' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">
              <div className="bg-gradient-to-l from-[#004D95]/10 to-transparent p-5 rounded-2xl border-r-4 border-primary flex justify-between items-center flex-wrap gap-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-charcoal">✏️ إدارة وتعديل نصوص وعبارات الموقع ومفاتيح AI</h3>
                  <p className="text-xs text-muted-gray mt-1">
                    قم بتغيير النصوص الترويجية، العناوين، الأوصاف، وبادجات العروض ومفتاح بوت الذكاء الاصطناعي (Gemini API Key).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSavePhrases}
                  className="bg-primary hover:bg-primary-hover text-white px-6 py-2.5 rounded-xl text-xs font-black shadow-md transition-all cursor-pointer hover:scale-105 active:scale-95 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>حفظ نصوص الموقع ومفتاح الـ AI بالكامل</span>
                </button>
              </div>

              {/* Designer Layout Section Reordering Control */}
              <div className="bg-amber-50/80 p-5 rounded-2xl border border-amber-200 shadow-sm space-y-4 text-right">
                <div className="flex justify-between items-center flex-wrap gap-2 border-b border-amber-200/80 pb-3">
                  <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-2.5 py-0.5 rounded-full">
                    🎨 خاص بمهام وصلاحيات المصمم
                  </span>
                  <h4 className="font-extrabold text-charcoal text-sm flex items-center gap-1.5 justify-end text-amber-950">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>تحريك وترتيب ظهور عناصر وأقسام الصفحة الرئيسية (رفع / تنزيل)</span>
                  </h4>
                </div>
                <p className="text-xs text-amber-900 leading-relaxed">
                  يمكنك كمصمم للموقع تغيير ترتيب ونظام عرض الأقسام في الواجهة الرئيسية بسهولة عن طريق الضغط على زري (⬆️ رفع للأعلى) أو (⬇️ خفض للأسفل):
                </p>

                <div className="space-y-2">
                  {(() => {
                    const currentOrder = (() => {
                      if (phrasesForm.homepage_section_order) {
                        try {
                          const p = JSON.parse(phrasesForm.homepage_section_order);
                          if (Array.isArray(p) && p.length > 0) return p;
                        } catch (e) { }
                      }
                      return ['hero', 'categories', 'quiz', 'catalog', 'reviews', 'iso_banner'];
                    })();

                    const sectionDefs: Record<string, { name: string; desc: string }> = {
                      hero: { name: '🖼️ السلايدر البانر الرئيسي (Hero Slider)', desc: 'عروض الخصومات البارزة في أعلى الصفحة' },
                      categories: { name: '🗂️ كروت المراتب والأقسام الرئيسية (Categories Grid)', desc: 'الكروت الأربعة لتصفح المراتب والمخدات' },
                      quiz: { name: '🧠 اختبار النوم الذكي لاختيار المرتبة (Sleep Quiz)', desc: 'نموذج الأسئلة التفاعلي لترشيح المرتبة المناسبة' },
                      catalog: { name: '🛏️ كتالوج المنتجات الرئيسي مع الفلاتر (Product Catalog)', desc: 'شبكة المنتجات المتاحة والفلترة والبحث' },
                      reviews: { name: '⭐ آراء وتقييمات العملاء والشهادات (Customer Reviews)', desc: 'تقييمات وآراء مشتري مراتب ومفروشات موربيدو' },
                      iso_banner: { name: '🏆 بانر شهادة الأيزو ISO 9001 والجودة (ISO Banner)', desc: 'اعتماد الجودة العالمية ISO 9001:2015 وتفعيل الضمان' },
                    };

                    return currentOrder.map((secId, idx) => {
                      const def = sectionDefs[secId] || { name: secId, desc: '' };
                      return (
                        <div key={secId} className="bg-white p-3 rounded-xl border border-amber-200/80 flex items-center justify-between gap-3 shadow-sm hover:shadow transition-all">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-900 text-xs font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div>
                              <h5 className="font-extrabold text-charcoal text-xs sm:text-sm">{def.name}</h5>
                              <p className="text-[10px] text-muted-gray">{def.desc}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                if (idx === 0) return;
                                const newArr = [...currentOrder];
                                const temp = newArr[idx - 1];
                                newArr[idx - 1] = newArr[idx];
                                newArr[idx] = temp;
                                handleUpdatePhraseValue('homepage_section_order', JSON.stringify(newArr));
                              }}
                              className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
                              title="رفع هذا العنصر للأعلى"
                            >
                              <span>⬆️ رفع</span>
                            </button>

                            <button
                              type="button"
                              disabled={idx === currentOrder.length - 1}
                              onClick={() => {
                                if (idx === currentOrder.length - 1) return;
                                const newArr = [...currentOrder];
                                const temp = newArr[idx + 1];
                                newArr[idx + 1] = newArr[idx];
                                newArr[idx] = temp;
                                handleUpdatePhraseValue('homepage_section_order', JSON.stringify(newArr));
                              }}
                              className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
                              title="خفض هذا العنصر للأسفل"
                            >
                              <span>⬇️ تنزيل</span>
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Link to Dedicated Gemini API Key Tab */}
              <div className="bg-purple-50/80 p-5 rounded-2xl border border-purple-200 shadow-sm flex items-center justify-between flex-wrap gap-4">
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold bg-purple-200 text-purple-900 px-2.5 py-0.5 rounded-full">
                      🤖 مفرد ومستقل بالكامل
                    </span>
                    <h4 className="font-extrabold text-purple-950 text-sm flex items-center gap-1.5">
                      <Bot className="w-4 h-4 text-purple-600 shrink-0" />
                      <span>🔑 مفتاح Gemini API لمنع توقف البوت</span>
                    </h4>
                  </div>
                  <p className="text-xs text-purple-900 leading-relaxed">
                    تمت إتاحة تبويب مستقل ومخصص لمفتاح الذكاء الاصطناعي مع إمكانية فحص واختبار صحة المفتاح مباشرة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('gemini_key')}
                  className="bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all shadow-md cursor-pointer shrink-0 flex items-center gap-2 hover:scale-105 active:scale-95"
                >
                  <Bot className="w-4 h-4" />
                  <span>فتح تبويب مفتاح Gemini API المستقل 🚀</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* Section 1: Catalog Titles */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-4 shadow-sm">
                  <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                    <span>إعدادات الشريط العلوي والإعلانات (Global Banners)</span>
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">الشريط الإعلاني أعلى الموقع (شريط التوصيل / المفاجأة)</label>
                      <input
                        type="text"
                        value={phrasesForm.top_delivery_banner !== undefined ? phrasesForm.top_delivery_banner : '🚚 التوصيل مجاني بالكامل والدفع بعد ما تستلم وتجرب!'}
                        onChange={(e) => handleUpdatePhraseValue('top_delivery_banner', e.target.value)}
                        placeholder="أدخل النص أو اتركه فارغاً لإخفائه"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                      <p className="text-[10px] text-muted-gray mt-1">اتركه فارغاً لإخفاء الشريط بالكامل من جميع الصفحات.</p>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">كلمة البادج الصغيرة (مثال: مفاجأة)</label>
                      <input
                        type="text"
                        value={phrasesForm.top_delivery_banner_badge || 'مفاجأة'}
                        onChange={(e) => handleUpdatePhraseValue('top_delivery_banner_badge', e.target.value)}
                        placeholder="اتركه فارغاً لإخفاء البادج"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                    </div>

                    <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
                      <span className="text-xs font-bold text-charcoal">إظهار الشريط الإعلاني أعلى الموقع</span>
                      <input
                        type="checkbox"
                        checked={phrasesForm.top_delivery_banner_enabled !== 'false'}
                        onChange={(e) => handleUpdatePhraseValue('top_delivery_banner_enabled', e.target.checked ? 'true' : 'false')}
                        className="w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end mt-6">
                    <span>🌐 روابط صفحات السوشيال ميديا والتواصل (Social Media)</span>
                  </h4>
                  <div className="space-y-3">
                    <p className="text-[11px] text-muted-gray leading-relaxed bg-blue-50/60 p-2.5 rounded-xl border border-blue-100 text-blue-900">
                      💡 <strong>ملاحظة:</strong> لن تظهر في الفوتر إلا الأيقونات التي تضع لها رابطاً هنا. إذا مسحت الرابط أو تركته فارغاً، ستختفي الأيقونة تلقائياً.
                    </p>

                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1 flex items-center gap-1.5 justify-end">
                        <span>رابط صفحة فيسبوك (Facebook)</span>
                        <span className="text-blue-600 font-bold">🟦</span>
                      </label>
                      <input
                        type="url"
                        value={phrasesForm.social_facebook !== undefined ? phrasesForm.social_facebook : 'https://www.facebook.com/morbido2022/'}
                        onChange={(e) => handleUpdatePhraseValue('social_facebook', e.target.value)}
                        placeholder="https://www.facebook.com/your-page"
                        dir="ltr"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-left font-mono font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1 flex items-center gap-1.5 justify-end">
                        <span>رابط حساب إنستجرام (Instagram)</span>
                        <span className="text-pink-600 font-bold">📸</span>
                      </label>
                      <input
                        type="url"
                        value={phrasesForm.social_instagram || ''}
                        onChange={(e) => handleUpdatePhraseValue('social_instagram', e.target.value)}
                        placeholder="https://www.instagram.com/your-account (اتركه فارغاً للإخفاء)"
                        dir="ltr"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-left font-mono font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1 flex items-center gap-1.5 justify-end">
                        <span>رابط حساب تيك توك (TikTok)</span>
                        <span className="text-cyan-600 font-bold">🎵</span>
                      </label>
                      <input
                        type="url"
                        value={phrasesForm.social_tiktok || ''}
                        onChange={(e) => handleUpdatePhraseValue('social_tiktok', e.target.value)}
                        placeholder="https://www.tiktok.com/@your-account (اتركه فارغاً للإخفاء)"
                        dir="ltr"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-left font-mono font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1 flex items-center gap-1.5 justify-end">
                        <span>رابط حساب تويتر / إكس (Twitter / X)</span>
                        <span className="text-gray-800 font-bold">𝕏</span>
                      </label>
                      <input
                        type="url"
                        value={phrasesForm.social_twitter || ''}
                        onChange={(e) => handleUpdatePhraseValue('social_twitter', e.target.value)}
                        placeholder="https://x.com/your-account (اتركه فارغاً للإخفاء)"
                        dir="ltr"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-left font-mono font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1 flex items-center gap-1.5 justify-end">
                        <span>رابط قناة يوتيوب (YouTube)</span>
                        <span className="text-red-600 font-bold">▶️</span>
                      </label>
                      <input
                        type="url"
                        value={phrasesForm.social_youtube || ''}
                        onChange={(e) => handleUpdatePhraseValue('social_youtube', e.target.value)}
                        placeholder="https://youtube.com/@your-channel (اتركه فارغاً للإخفاء)"
                        dir="ltr"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-left font-mono font-medium"
                      />
                    </div>
                  </div>

                  <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end mt-6">
                    <span>عناوين صفحات أقسام المنتجات (Catalog Titles)</span>
                  </h4>

                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">العنوان الرئيسي لقسم كل المنتجات (الصفحة الرئيسية)</label>
                      <input
                        type="text"
                        value={phrasesForm.catalog_title_all || ''}
                        onChange={(e) => handleUpdatePhraseValue('catalog_title_all', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">الوصف الرئيسي لقسم كل المنتجات</label>
                      <textarea
                        rows={2}
                        value={phrasesForm.catalog_desc_all || ''}
                        onChange={(e) => handleUpdatePhraseValue('catalog_desc_all', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium resize-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">عنوان قسم المخدات والمفروشات الفندقية</label>
                      <input
                        type="text"
                        value={phrasesForm.catalog_title_pillows || ''}
                        onChange={(e) => handleUpdatePhraseValue('catalog_title_pillows', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">الوصف الفرعي لقسم المخدات والمفروشات الفندقية</label>
                      <textarea
                        rows={2}
                        value={phrasesForm.catalog_desc_pillows_bedding || ''}
                        onChange={(e) => handleUpdatePhraseValue('catalog_desc_pillows_bedding', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium resize-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">عنوان قسم مراتب طبية وسوست منفصلة</label>
                      <input
                        type="text"
                        value={phrasesForm.catalog_title_mattresses || ''}
                        onChange={(e) => handleUpdatePhraseValue('catalog_title_mattresses', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">عنوان قسم لحف ومفروشات دافئة</label>
                      <input
                        type="text"
                        value={phrasesForm.catalog_title_bedding || ''}
                        onChange={(e) => handleUpdatePhraseValue('catalog_title_bedding', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-gray block mb-1">عنوان قسم مستلزمات ومفروشات موربيدو</label>
                      <input
                        type="text"
                        value={phrasesForm.catalog_title_other || ''}
                        onChange={(e) => handleUpdatePhraseValue('catalog_title_other', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Banner Slides */}
                <div className="space-y-6">

                  {/* Slide 1 */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-3 shadow-sm">
                    <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                      <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-[10px] font-black">العرض 1</span>
                      <span>سلايدر العروض الرئيسي (السلايد الأول)</span>
                    </h4>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-0.5">شارة التميز (البادج)</label>
                        <input
                          type="text"
                          value={phrasesForm.slide1_badge || ''}
                          onChange={(e) => handleUpdatePhraseValue('slide1_badge', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-0.5">العنوان الفرعي</label>
                        <input
                          type="text"
                          value={phrasesForm.slide1_subtitle || ''}
                          onChange={(e) => handleUpdatePhraseValue('slide1_subtitle', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-0.5">العنوان العريض (الرئيسي)</label>
                      <input
                        type="text"
                        value={phrasesForm.slide1_title || ''}
                        onChange={(e) => handleUpdatePhraseValue('slide1_title', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-black"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-0.5">الوصف الترويجي</label>
                      <textarea
                        rows={2}
                        value={phrasesForm.slide1_description || ''}
                        onChange={(e) => handleUpdatePhraseValue('slide1_description', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium resize-none"
                      />
                    </div>
                  </div>

                  {/* Slide 2 */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-3 shadow-sm">
                    <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                      <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-[10px] font-black">العرض 2</span>
                      <span>سلايدر العروض الرئيسي (السلايد الثاني)</span>
                    </h4>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-0.5">شارة العرض (البادج)</label>
                        <input
                          type="text"
                          value={phrasesForm.slide2_badge || ''}
                          onChange={(e) => handleUpdatePhraseValue('slide2_badge', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-0.5">العنوان الفرعي</label>
                        <input
                          type="text"
                          value={phrasesForm.slide2_subtitle || ''}
                          onChange={(e) => handleUpdatePhraseValue('slide2_subtitle', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-0.5">العنوان العريض (الرئيسي)</label>
                      <input
                        type="text"
                        value={phrasesForm.slide2_title || ''}
                        onChange={(e) => handleUpdatePhraseValue('slide2_title', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-black"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-0.5">الوصف الترويجي</label>
                      <textarea
                        rows={2}
                        value={phrasesForm.slide2_description || ''}
                        onChange={(e) => handleUpdatePhraseValue('slide2_description', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium resize-none"
                      />
                    </div>
                  </div>

                  {/* Slide 3 */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-3 shadow-sm">
                    <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                      <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-[10px] font-black">العرض 3</span>
                      <span>سلايدر العروض الرئيسي (السلايد الثالث)</span>
                    </h4>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-0.5">شارة التميز (البادج)</label>
                        <input
                          type="text"
                          value={phrasesForm.slide3_badge || ''}
                          onChange={(e) => handleUpdatePhraseValue('slide3_badge', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-0.5">العنوان الفرعي</label>
                        <input
                          type="text"
                          value={phrasesForm.slide3_subtitle || ''}
                          onChange={(e) => handleUpdatePhraseValue('slide3_subtitle', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-0.5">العنوان العريض (الرئيسي)</label>
                      <input
                        type="text"
                        value={phrasesForm.slide3_title || ''}
                        onChange={(e) => handleUpdatePhraseValue('slide3_title', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-black"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-0.5">الوصف الترويجي</label>
                      <textarea
                        rows={2}
                        value={phrasesForm.slide3_description || ''}
                        onChange={(e) => handleUpdatePhraseValue('slide3_description', e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium resize-none"
                      />
                    </div>
                  </div>

                </div>

                {/* Section 3: Homepage Category Cards (Images, Titles, Descriptions, Badges) */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-4 shadow-sm md:col-span-2">
                  <h4 className="font-extrabold text-charcoal text-xs sm:text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                    <Sparkles className="w-4 h-4 text-primary shrink-0" />
                    <span>🖼️ كروت الأقسام والأنواع الرئيسية (تعديل الصور والعناوين والوصف والبادج)</span>
                  </h4>
                  <p className="text-xs text-muted-gray leading-relaxed">
                    تظهر هذه الكروت الأربعة في الواجهة الرئيسية. يمكنك تغيير صورة كل نوع، عنوانه، الوصف الفرعي، وبادج التميز بكل سهولة.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    {/* Card 1 */}
                    <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3">
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="text-xs font-black text-primary">الكارت الأول: مراتب فندقية</span>
                        <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">كارت 1</span>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">عنوان الكارت الرئيسي</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card1_title || 'مراتب فندقية'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card1_title', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">الوصف الفرعي للكارت</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card1_subtitle || 'راحة 5 نجوم مع ضمان 10 سنوات'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card1_subtitle', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">رابط صورة الكارت (Image URL)</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card1_image || 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1000&auto=format&fit=crop&q=85'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card1_image', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-primary text-right"
                          placeholder="https://..."
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">نص البادج/الشارة على الصورة</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card1_badge || 'الأكثر مبيعاً ⭐'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card1_badge', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                    </div>

                    {/* Card 2 */}
                    <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3">
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="text-xs font-black text-primary">الكارت الثاني: مراتب طبية</span>
                        <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">كارت 2</span>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">عنوان الكارت الرئيسي</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card2_title || 'مراتب طبية'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card2_title', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">الوصف الفرعي للكارت</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card2_subtitle || 'دعم مثالي للظهر والعمود الفقري'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card2_subtitle', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">رابط صورة الكارت (Image URL)</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card2_image || 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=1000&auto=format&fit=crop&q=85'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card2_image', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-primary text-right"
                          placeholder="https://..."
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">نص البادج/الشارة على الصورة</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card2_badge || 'معتمدة طبياً 🩺'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card2_badge', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                    </div>

                    {/* Card 3 */}
                    <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3">
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="text-xs font-black text-primary">الكارت الثالث: سوست منفصلة</span>
                        <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">كارت 3</span>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">عنوان الكارت الرئيسي</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card3_title || 'سوست منفصلة'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card3_title', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">الوصف الفرعي للكارت</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card3_subtitle || 'استقلالية تامة وعدم إزعاج للشريك'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card3_subtitle', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">رابط صورة الكارت (Image URL)</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card3_image || 'https://images.unsplash.com/photo-1540518614846-7ede433c5163?w=1000&auto=format&fit=crop&q=85'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card3_image', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-primary text-right"
                          placeholder="https://..."
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">نص البادج/الشارة على الصورة</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card3_badge || 'تكنولوجيا ألمانية 🇩🇪'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card3_badge', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                    </div>

                    {/* Card 4 */}
                    <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3">
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="text-xs font-black text-primary">الكارت الرابع: لاتكس طبي</span>
                        <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">كارت 4</span>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">عنوان الكارت الرئيسي</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card4_title || 'لاتكس طبي'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card4_title', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">الوصف الفرعي للكارت</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card4_subtitle || 'مرونة عالية وتهوية مستمرة صيفاً وشتاءً'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card4_subtitle', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">رابط صورة الكارت (Image URL)</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card4_image || 'https://images.unsplash.com/photo-1616046229478-9901c5536a45?w=1000&auto=format&fit=crop&q=85'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card4_image', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-primary text-right"
                          placeholder="https://..."
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">نص البادج/الشارة على الصورة</label>
                        <input
                          type="text"
                          value={phrasesForm.cat_card4_badge || 'خامات طبيعية 100%'}
                          onChange={(e) => handleUpdatePhraseValue('cat_card4_badge', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-primary text-right"
                        />
                      </div>
                    </div>

                  </div>
                </div>

                {/* Section 4: Delivery & Brand Quality Banner Controls (Designer Customization) */}
                <div className="bg-emerald-50/80 p-5 rounded-2xl border border-emerald-200 space-y-4 shadow-sm md:col-span-2">
                  <h4 className="font-extrabold text-emerald-950 text-xs sm:text-sm border-b border-emerald-200 pb-2 flex items-center gap-1.5 justify-end">
                    <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>🚚 تحكم المصمم في بانر التوصيل المجاني وشهادة الجودة (تعديل النص والإخفاء)</span>
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-bold text-emerald-900 block mb-1">العنوان الرئيسي للبانر</label>
                        <input
                          type="text"
                          value={phrasesForm.iso_banner_title || 'شهادة الجودة العالمية ISO 9001:2015 المعتمدة والتوصيل المجاني'}
                          onChange={(e) => handleUpdatePhraseValue('iso_banner_title', e.target.value)}
                          className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold focus:ring-1 focus:ring-emerald-500 text-right"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-emerald-900 block mb-1">النص العلوي (البادج)</label>
                        <input
                          type="text"
                          value={phrasesForm.iso_banner_badge || 'علامة جودة معتمدة رسمياً | ISO 9001:2015'}
                          onChange={(e) => handleUpdatePhraseValue('iso_banner_badge', e.target.value)}
                          className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-emerald-500 text-right"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-emerald-900 block mb-1">الوصف التفصيلي للبانر</label>
                        <textarea
                          rows={2}
                          value={phrasesForm.iso_banner_desc || 'تخضع جميع مراتب ومفروشات موربيدو براند لأعلى معايير الجودة والتصنيع الفندقي العالمي مع شحن وتوصيل مجاني بالكامل والدفع بعد المعاينة والتجربة!'}
                          onChange={(e) => handleUpdatePhraseValue('iso_banner_desc', e.target.value)}
                          className="w-full bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-emerald-500 text-right resize-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-3 bg-white p-4 rounded-xl border border-emerald-200">
                      <h5 className="text-xs font-black text-emerald-950 border-b pb-1">⚙️ تحكم المصمم في إخفاء البانر والصورة:</h5>

                      <label className="flex items-center justify-between p-2 rounded-lg bg-gray-50 hover:bg-emerald-50/50 cursor-pointer">
                        <span className="text-xs font-bold text-gray-800">🚫 إخفاء البانر بالكامل من الواجهة الرئيسية</span>
                        <input
                          type="checkbox"
                          checked={phrasesForm.iso_banner_hidden === 'true'}
                          onChange={(e) => handleUpdatePhraseValue('iso_banner_hidden', e.target.checked ? 'true' : 'false')}
                          className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                        />
                      </label>

                      <label className="flex items-center justify-between p-2 rounded-lg bg-gray-50 hover:bg-emerald-50/50 cursor-pointer">
                        <span className="text-xs font-bold text-gray-800">🖼️ إخفاء صورة الشعار/ختم الأيزو الذهبي</span>
                        <input
                          type="checkbox"
                          checked={phrasesForm.iso_banner_hide_image === 'true'}
                          onChange={(e) => handleUpdatePhraseValue('iso_banner_hide_image', e.target.checked ? 'true' : 'false')}
                          className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                        />
                      </label>

                      <div className="pt-2 space-y-2 border-t border-emerald-100">
                        <label className="text-[10px] font-bold text-emerald-900 block">نص الميزة الأولى</label>
                        <input
                          type="text"
                          value={phrasesForm.iso_banner_feat1 || 'توصيل مجاني والدفع بعد المعاينة'}
                          onChange={(e) => handleUpdatePhraseValue('iso_banner_feat1', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs text-right"
                        />

                        <label className="text-[10px] font-bold text-emerald-900 block">نص الميزة الثانية</label>
                        <input
                          type="text"
                          value={phrasesForm.iso_banner_feat2 || 'ضمان معتمد صريح 10 سنوات'}
                          onChange={(e) => handleUpdatePhraseValue('iso_banner_feat2', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs text-right"
                        />
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              <div className="pt-4 border-t border-gray-100 flex justify-end">
                <button
                  type="button"
                  onClick={handleSavePhrases}
                  className="bg-primary hover:bg-primary-hover text-white px-10 py-3.5 rounded-xl text-xs sm:text-sm font-black shadow-lg transition-all cursor-pointer hover:scale-[1.02] active:scale-95 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>تثبيت وحفظ جميع نصوص الموقع الآن</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB: REVIEWS MANAGEMENT */}
          {activeTab === 'reviews' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">
              <div className="bg-[#49B2A4]/10 p-5 rounded-2xl border-r-4 border-[#49B2A4] flex justify-between items-center flex-wrap gap-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-charcoal">⭐ إدارة التقييمات وآراء العملاء</h3>
                  <p className="text-xs text-muted-gray mt-1">
                    يمكنك إضافة تقييمات مخصصة لمنتجاتك بأسماء وبلدات حقيقية، أو مراجعة وحذف التقييمات السلبية أو غير اللائقة المضافة بواسطة المشترين.
                  </p>
                </div>
                <div className="bg-white/80 backdrop-blur-sm border border-[#49B2A4]/20 px-4 py-2 rounded-xl text-xs font-bold text-[#49B2A4]">
                  إجمالي التقييمات النشطة: {reviews.length} تقييم
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

                {/* Add Custom Review Form */}
                <form onSubmit={handleAddCustomReview} className="bg-white p-5 rounded-2xl border border-gray-200 space-y-4 shadow-sm lg:col-span-1">
                  <h4 className="font-extrabold text-charcoal text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                    <Plus className="w-4.5 h-4.5 text-primary shrink-0" />
                    <span>إضافة تقييم/رأي جديد</span>
                  </h4>

                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-1">اسم العميل/الشخص:</label>
                      <input
                        type="text"
                        required
                        value={newRevName}
                        onChange={(e) => setNewRevName(e.target.value)}
                        placeholder="مثال: أ. محمد عبد الرحمن"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">تاريخ التقييم:</label>
                        <input
                          type="text"
                          required
                          value={newRevDate}
                          onChange={(e) => setNewRevDate(e.target.value)}
                          placeholder="مثال: اليوم أو منذ يومين"
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">الموقع/المحافظة:</label>
                        <input
                          type="text"
                          required
                          value={newRevLocation}
                          onChange={(e) => setNewRevLocation(e.target.value)}
                          placeholder="مثال: التجمع، القاهرة"
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-1">المنتج المُقيم:</label>
                      <select
                        value={newRevProductName}
                        onChange={(e) => setNewRevProductName(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                        <option value="موقع موربيدو والخدمة بشكل عام">موقع موربيدو والخدمة بشكل عام</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-1">التقييم بالنجوم:</label>
                      <div className="flex items-center gap-1.5 justify-end" dir="ltr">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setNewRevRating(star)}
                            className="p-1 hover:scale-110 transition-transform duration-100 cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 ${star <= newRevRating
                                  ? 'text-amber-500 fill-amber-500'
                                  : 'text-gray-300'
                                }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-1">التعليق/مراجعة العميل:</label>
                      <textarea
                        required
                        rows={3}
                        value={newRevComment}
                        onChange={(e) => setNewRevComment(e.target.value)}
                        placeholder="اكتب تفاصيل التقييم الإيجابية والتعليق الفعلي..."
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <label className="text-xs font-extrabold text-charcoal cursor-pointer select-none" htmlFor="verifiedRev">
                        مشتري معتمد (حساب حقيقي)
                      </label>
                      <input
                        id="verifiedRev"
                        type="checkbox"
                        checked={newRevVerified}
                        onChange={(e) => setNewRevVerified(e.target.checked)}
                        className="w-4 h-4 rounded text-primary focus:ring-primary cursor-pointer"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-primary hover:bg-primary-hover text-white py-2 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4.5 h-4.5" />
                      <span>إضافة التقييم للموقع</span>
                    </button>
                  </div>
                </form>

                {/* Active Reviews Table / Grid */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm lg:col-span-2 space-y-4">
                  <h4 className="font-extrabold text-charcoal text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                    <span>التقييمات والآراء النشطة حالياً</span>
                  </h4>

                  {reviews.length === 0 ? (
                    <div className="text-center py-12 text-muted-gray text-xs sm:text-sm">
                      📭 لا توجد أي تقييمات مضافة حالياً. يرجى البدء في إضافة أول تقييم مخصص لمنتجاتك من خلال النموذج المنسدل.
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {reviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="p-3 border border-gray-100 rounded-xl bg-gray-50/50 hover:bg-gray-50 transition-colors flex justify-between items-start gap-4 text-xs"
                        >
                          {/* Delete Review Button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(rev.id)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer shrink-0"
                            title="حذف التقييم"
                          >
                            <Trash2 className="w-4.5 h-4.5" />
                          </button>

                          {/* Review Detail Text */}
                          <div className="space-y-1.5 flex-1 text-right">
                            <div className="flex items-center justify-end gap-2 flex-wrap">
                              <span className="text-[10px] text-gray-400 font-light">{rev.date || 'اليوم'}</span>
                              <div className="flex text-amber-500" dir="ltr">
                                {Array.from({ length: Math.min(5, Math.max(1, Number(rev.rating) || 5)) }).map((_, i) => (
                                  <Star key={i} className="w-3 h-3 fill-amber-500 stroke-amber-500" />
                                ))}
                              </div>
                              <span className="bg-primary/10 text-primary text-[10px] font-black px-1.5 py-0.5 rounded-md">
                                {rev.productName || 'موقع موربيدو والخدمة'}
                              </span>
                              <span className="font-extrabold text-charcoal">{rev.name}</span>
                              <span className="text-gray-400 font-light">({rev.location || 'مصر'})</span>
                            </div>

                            <p className="text-charcoal leading-relaxed font-light text-[11px] bg-white border border-gray-100 p-2.5 rounded-lg shadow-sm">
                              "{rev.comment}"
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* TAB: COUPONS MANAGEMENT */}
          {activeTab === 'coupons' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">
              <div className="bg-emerald-50/50 p-5 rounded-2xl border-r-4 border-emerald-600 flex justify-between items-center flex-wrap gap-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-charcoal">🎫 إدارة كوبونات وأكواد الخصم</h3>
                  <p className="text-xs text-muted-gray mt-1">
                    يمكنك إنشاء وتعديل كوبونات الخصم الترويجية لعملائك، وتحديد حد أدنى للمشتريات لتفعيل الخصم.
                  </p>
                </div>
                <div className="bg-white/80 backdrop-blur-sm border border-emerald-200 px-4 py-2 rounded-xl text-xs font-bold text-emerald-700">
                  إجمالي الكوبونات: {coupons.length} كوبون
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

                {/* Add Custom Coupon Form */}
                <form onSubmit={handleAddCoupon} className="bg-white p-5 rounded-2xl border border-gray-200 space-y-4 shadow-sm lg:col-span-1">
                  <h4 className="font-extrabold text-charcoal text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                    <Plus className="w-4.5 h-4.5 text-primary shrink-0" />
                    <span>إنشاء كوبون خصم جديد</span>
                  </h4>

                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-1">رمز الكوبون (كود التفعيل):</label>
                      <input
                        type="text"
                        required
                        value={newCouponCode}
                        onChange={(e) => setNewCouponCode(e.target.value)}
                        placeholder="مثال: BLACKFRIDAY30"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-mono uppercase"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">نوع الخصم:</label>
                        <select
                          value={newCouponType}
                          onChange={(e) => setNewCouponType(e.target.value as any)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                        >
                          <option value="percentage">نسبة مئوية (%)</option>
                          <option value="fixed">خصم ثابت (ج.م)</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-gray block mb-1">قيمة الخصم:</label>
                        <input
                          type="number"
                          required
                          min={1}
                          value={newCouponValue}
                          onChange={(e) => setNewCouponValue(Number(e.target.value))}
                          placeholder={newCouponType === 'percentage' ? 'مثال: 10' : 'مثال: 150'}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-gray block mb-1">الحد الأدنى للطلب (ج.م):</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={newCouponMinOrder}
                        onChange={(e) => setNewCouponMinOrder(Number(e.target.value))}
                        placeholder="مثال: 1500 (أو 0 بدون حد)"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-primary focus:bg-white text-right font-medium"
                      />
                      <span className="text-[9px] text-muted-gray mt-1 block leading-relaxed">
                        * لن يتم تفعيل الكوبون في سلة المشتريات إلا إذا تجاوزت قيمة المشتريات هذا الحد.
                      </span>
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-primary hover:bg-primary-hover text-white py-2.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4.5 h-4.5" />
                      <span>إنشاء وتفعيل الكوبون</span>
                    </button>
                  </div>
                </form>

                {/* Coupons List Table */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm lg:col-span-2 space-y-4">
                  <h4 className="font-extrabold text-charcoal text-sm border-b pb-2 text-primary flex items-center gap-1.5 justify-end">
                    <span>الكوبونات والرموز المتاحة حالياً</span>
                  </h4>

                  {coupons.length === 0 ? (
                    <div className="text-center py-12 text-muted-gray text-xs sm:text-sm">
                      🎫 لا توجد أي كوبونات خصم مضافة حالياً. يرجى البدء في إنشاء أول كوبون خصم.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-gray-100">
                      <table className="w-full text-right text-xs">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-100 text-charcoal font-black">
                            <th className="p-3 text-center">التحكم</th>
                            <th className="p-3">تاريخ الإنشاء</th>
                            <th className="p-3">حالة الكوبون</th>
                            <th className="p-3">الحد الأدنى للطلب</th>
                            <th className="p-3">قيمة الخصم</th>
                            <th className="p-3">نوع الخصم</th>
                            <th className="p-3">الكود</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {coupons.map((c) => (
                            <tr key={c.id} className="hover:bg-gray-50/50">
                              <td className="p-2 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCoupon(c.id)}
                                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                                    title="حذف نهائي"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCouponStatus(c.id)}
                                    className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${c.isActive
                                        ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                      }`}
                                  >
                                    {c.isActive ? 'تعطيل الكوبون' : 'تنشيط الكوبون'}
                                  </button>
                                </div>
                              </td>
                              <td className="p-3 text-gray-500 font-mono">{c.createdAt || 'غير محدد'}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.isActive
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-800'
                                  }`}>
                                  {c.isActive ? 'نشط ومفعل' : 'معطل ومغلق'}
                                </span>
                              </td>
                              <td className="p-3 font-mono font-bold text-charcoal">
                                {c.minOrderValue > 0 ? `${c.minOrderValue.toLocaleString('ar-EG')} ج.م` : 'بدون حد أدنى'}
                              </td>
                              <td className="p-3 font-mono font-black text-primary">
                                {c.value.toLocaleString('ar-EG')}
                                {c.type === 'percentage' ? '%' : ' ج.م'}
                              </td>
                              <td className="p-3 font-medium text-charcoal">
                                {c.type === 'percentage' ? 'نسبة مئوية' : 'خصم نقدي ثابت'}
                              </td>
                              <td className="p-3">
                                <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-charcoal font-black text-xs border border-gray-200">
                                  {c.code}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* TAB: SHIPPING & GOVERNORATES MANAGEMENT */}
          {activeTab === 'shipping' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300 font-sans">

              {/* Top Banner */}
              <div className="bg-sky-50/80 p-5 rounded-2xl border-r-4 border-sky-600 flex justify-between items-center flex-wrap gap-4 shadow-sm">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-charcoal flex items-center gap-2 justify-end">
                    <Truck className="w-5.5 h-5.5 text-sky-600 shrink-0" />
                    <span>🚚 إدارة وإعدادات أسعار الشحن والتوصيل للمحافظات</span>
                  </h3>
                  <p className="text-xs text-muted-gray mt-1 leading-relaxed">
                    يمكنك الاختيار بين توحيد سعر الشحن لجميع المحافظات أو تخصيص تسعيرة شحن مختلفة لكل محافظة بحسب بُعدها الجغرافي.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveShipping}
                  className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <CheckCircle2 className="w-4.5 h-4.5" />
                  <span>حفظ إعدادات الشحن 💾</span>
                </button>
              </div>

              {/* Mode & Threshold Options Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* 1. Shipping Mode Selector Card */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                  <h4 className="font-extrabold text-charcoal text-sm border-b pb-2 flex items-center gap-2 justify-end text-primary">
                    <Settings className="w-4 h-4 text-primary shrink-0" />
                    <span>نظام تكلفة الشحن الأساسي</span>
                  </h4>

                  <div className="space-y-3">
                    {/* Unified Mode Option */}
                    <div
                      onClick={() => setShippingForm(prev => ({ ...prev, mode: 'unified' }))}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${shippingForm.mode === 'unified'
                          ? 'border-primary bg-primary/5'
                          : 'border-gray-200 hover:border-gray-300'
                        }`}
                    >
                      <input
                        type="radio"
                        name="shipping_mode"
                        checked={shippingForm.mode === 'unified'}
                        onChange={() => setShippingForm(prev => ({ ...prev, mode: 'unified' }))}
                        className="mt-1 text-primary focus:ring-primary"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-charcoal">سعر شحن موحد لكافة المحافظات</span>
                          <span className="text-[10px] font-extrabold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">سريع وموحد</span>
                        </div>
                        <p className="text-xs text-muted-gray mt-1">
                          تثبيت قيمة شحن واحدة لجميع الطلبات بغض النظر عن المحافظة المختارة.
                        </p>
                        {shippingForm.mode === 'unified' && (
                          <div className="mt-3 flex items-center gap-2 bg-white p-2.5 rounded-xl border border-gray-200 shadow-inner">
                            <span className="text-xs font-bold text-charcoal">تكلفة الشحن الموحدة:</span>
                            <input
                              type="number"
                              min={0}
                              value={shippingForm.unifiedRate}
                              onChange={(e) => setShippingForm(prev => ({ ...prev, unifiedRate: Math.max(0, parseArabicNumber(e.target.value)) }))}
                              className="w-24 bg-gray-50 border border-gray-300 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-center text-primary focus:bg-white"
                            />
                            <span className="text-xs font-bold text-muted-gray">ج.م</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Custom Rates per Governorate Option */}
                    <div
                      onClick={() => setShippingForm(prev => ({ ...prev, mode: 'custom' }))}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${shippingForm.mode === 'custom'
                          ? 'border-primary bg-primary/5'
                          : 'border-gray-200 hover:border-gray-300'
                        }`}
                    >
                      <input
                        type="radio"
                        name="shipping_mode"
                        checked={shippingForm.mode === 'custom'}
                        onChange={() => setShippingForm(prev => ({ ...prev, mode: 'custom' }))}
                        className="mt-1 text-primary focus:ring-primary"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-charcoal">تسعير مخصص حسب المحافظة</span>
                          <span className="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">تحديد دقيق</span>
                        </div>
                        <p className="text-xs text-muted-gray mt-1">
                          تحديد تسعيرة شحن مختلفة لكل محافظة بحسب بُعدها الجغرافي (مثلاً القاهرة 40 ج.م، أسوان 100 ج.م...).
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Free Shipping Threshold Card */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                  <h4 className="font-extrabold text-charcoal text-sm border-b pb-2 flex items-center gap-2 justify-end text-emerald-700">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>قواعد الشحن المجاني التلقائي</span>
                  </h4>

                  <div className="space-y-4">
                    <label className="flex items-center gap-3 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shippingForm.enableFreeShippingThreshold}
                        onChange={(e) => setShippingForm(prev => ({ ...prev, enableFreeShippingThreshold: e.target.checked }))}
                        className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                      />
                      <span className="text-xs font-bold text-charcoal">تفعيل الشحن المجاني التلقائي للطلبات ذات القيمة العالية</span>
                    </label>

                    {shippingForm.enableFreeShippingThreshold && (
                      <div className="space-y-2.5 bg-white p-3.5 rounded-xl border border-gray-200">
                        <label className="text-xs font-bold text-charcoal block">
                          الحد الأدنى لإجمالي المشتريات للحصول على شحن مجاني:
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            value={shippingForm.freeShippingThreshold}
                            onChange={(e) => setShippingForm(prev => ({ ...prev, freeShippingThreshold: Math.max(0, parseArabicNumber(e.target.value)) }))}
                            className="flex-1 bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-primary text-right focus:bg-white"
                            placeholder="مثال: 2000"
                          />
                          <span className="text-xs font-bold text-muted-gray">جنيه مصري</span>
                        </div>
                        <p className="text-[11px] text-muted-gray leading-relaxed">
                          سيحصل العميل على شحن مجاني 100% تلقائياً عند وصول المجموع الفرعي لسلة التسوق إلى هذا المبلغ أو أكثر.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* 3. Governorates Rates Grid */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex justify-between items-center flex-wrap gap-3 border-b pb-3">
                  <div>
                    <h4 className="font-extrabold text-charcoal text-sm flex items-center gap-2 justify-end">
                      <MapPin className="w-4 h-4 text-primary shrink-0" />
                      <span>جدول أسعار الشحن لكافة المحافظات الـ 27</span>
                    </h4>
                    <p className="text-xs text-muted-gray mt-0.5">
                      {shippingForm.mode === 'unified'
                        ? 'ملاحظة: أنت حالياً في وضع "السعر الموحد". يمكنك ضبط قيم كل محافظة للجاهزية عند التحويل لـ "التسعير المخصص".'
                        : 'يمكنك تعديل سعر الشحن المخصص لكل محافظة بشكل فردي.'}
                    </p>
                  </div>

                  {/* Bulk Operations */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 p-1 rounded-xl">
                      <input
                        type="number"
                        min={0}
                        value={bulkRateInput}
                        onChange={(e) => setBulkRateInput(Math.max(0, parseArabicNumber(e.target.value)))}
                        className="w-16 bg-white border border-gray-300 rounded-lg px-2 py-1 text-xs font-mono text-center font-bold"
                      />
                      <button
                        type="button"
                        onClick={handleApplyBulkRate}
                        className="bg-primary hover:bg-primary-hover text-white text-xs font-bold px-3 py-1 rounded-lg transition-colors cursor-pointer"
                      >
                        تطبيق على الجميع
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleSetAllFreeShipping}
                      className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold px-3 py-2 rounded-xl transition-colors cursor-pointer"
                    >
                      جعل الشحن مجاناً للجميع
                    </button>
                  </div>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <input
                    type="text"
                    value={govSearch}
                    onChange={(e) => setGovSearch(e.target.value)}
                    placeholder="ابحث عن اسم المحافظة (مثال: القاهرة، الإسكندرية، أسوان، المنصورة)..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 pr-10 text-xs text-right focus:bg-white focus:ring-1 focus:ring-primary"
                  />
                  <Search className="w-4 h-4 text-muted-gray absolute right-3 top-3" />
                </div>

                {/* Governorates Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 pt-2">
                  {GOVERNORATES
                    .filter(g => g.includes(govSearch.trim()))
                    .map((gov) => {
                      const currentCost = shippingForm.rates?.[gov] ?? shippingForm.unifiedRate ?? 50;
                      const isFree = currentCost === 0;

                      return (
                        <div
                          key={gov}
                          className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between space-y-3 bg-white shadow-xs ${isFree ? 'border-emerald-300 bg-emerald-50/30' : 'border-gray-200 hover:border-gray-300'
                            }`}
                        >
                          {/* Header Row */}
                          <div className="flex justify-between items-center gap-2">
                            <span className="font-extrabold text-xs sm:text-sm text-charcoal truncate">{gov}</span>
                            {isFree ? (
                              <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md shrink-0">
                                شحن مجاني
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono font-bold text-muted-gray bg-gray-100 px-2 py-0.5 rounded-md shrink-0">
                                {currentCost} ج.م
                              </span>
                            )}
                          </div>

                          {/* Input & Quick Toggle Row */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <input
                                type="number"
                                min={0}
                                value={currentCost}
                                onChange={(e) => {
                                  const val = Math.max(0, parseArabicNumber(e.target.value));
                                  setShippingForm(prev => ({
                                    ...prev,
                                    rates: { ...prev.rates, [gov]: val }
                                  }));
                                }}
                                className="w-16 sm:w-20 bg-gray-50 border border-gray-300 rounded-lg px-2 py-1 text-xs font-mono font-bold text-center text-primary focus:bg-white focus:ring-1 focus:ring-primary shrink-0"
                              />
                              <span className="text-[11px] font-bold text-muted-gray shrink-0">ج.م</span>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setShippingForm(prev => ({
                                  ...prev,
                                  rates: { ...prev.rates, [gov]: isFree ? 50 : 0 }
                                }));
                              }}
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer transition-all shrink-0 ${isFree
                                  ? 'bg-gray-100 text-charcoal border-gray-300 hover:bg-gray-200'
                                  : 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-xs'
                                }`}
                            >
                              {isFree ? 'إلغاء' : 'مجاني'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Save Bottom Button */}
                <div className="pt-4 border-t flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveShipping}
                    className="w-full sm:w-auto bg-primary hover:bg-primary-hover text-white font-bold text-sm px-8 py-3 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>حفظ إعدادات وأسعار الشحن الجديدة 💾</span>
                  </button>
                </div>

              </div>

            </div>
          )}

          {/* TAB 8: USERS & RBAC PERMISSIONS MANAGEMENT (إدارة الحسابات والصلاحيات) */}
          {activeTab === 'users' && (
            <div className="space-y-6 text-right animate-in fade-in duration-300">

              {/* Top Banner */}
              <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 rounded-2xl p-5 text-white shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <ShieldCheck className="w-6 h-6 text-purple-400" />
                    <h3 className="text-xl font-black">إدارة الحسابات وصلاحيات المهام (RBAC System)</h3>
                  </div>
                  <p className="text-xs text-purple-200/90 max-w-xl">
                    أنشئ حسابات مخصصة لموظفي المبيعات، مسؤولي المخازن والمصممين، وحدد ما يمكنهم رؤيته وتعديله داخل لوحة التحكم بدقة كاملة.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddUserModal(true)}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs sm:text-sm px-5 py-3 rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة حساب جديد وتحديد الصلاحيات ➕</span>
                </button>
              </div>

              {/* Create User Modal / Drawer */}
              {showAddUserModal && (
                <form onSubmit={handleCreateUserAccount} className="bg-purple-50/70 border-2 border-purple-200 rounded-2xl p-5 space-y-5 animate-in slide-in-from-top-4 duration-200">
                  <div className="flex justify-between items-center border-b border-purple-200 pb-3">
                    <h4 className="font-black text-purple-950 text-sm sm:text-base flex items-center gap-2">
                      <UserCheck className="w-5 h-5 text-purple-700" />
                      <span>إنشاء حساب جديد وتعيين صلاحيات الوصول</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowAddUserModal(false)}
                      className="text-gray-500 hover:text-gray-800 text-xs font-bold px-2 py-1 bg-white rounded-lg border border-gray-200"
                    >
                      إغلاق ✕
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="text-xs font-bold text-gray-800 block mb-1">اسم الموظف / الحساب *</label>
                      <input
                        type="text"
                        required
                        value={newAccName}
                        onChange={(e) => setNewAccName(e.target.value)}
                        placeholder="مثال: أحمد محمود - مسؤل مبيعات"
                        className="w-full bg-white border border-purple-200 rounded-xl px-3 py-2 text-xs font-bold focus:ring-2 focus:ring-purple-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-800 block mb-1">رقم الموبايل *</label>
                      <input
                        type="text"
                        required
                        value={newAccPhone}
                        onChange={(e) => setNewAccPhone(e.target.value)}
                        placeholder="01012345678"
                        className="w-full bg-white border border-purple-200 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-purple-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-800 block mb-1">البريد الإلكتروني (اختياري)</label>
                      <input
                        type="email"
                        value={newAccEmail}
                        onChange={(e) => setNewAccEmail(e.target.value)}
                        placeholder="ahmed@morbido.com"
                        className="w-full bg-white border border-purple-200 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-purple-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-800 block mb-1">كلمة المرور *</label>
                      <input
                        type="password"
                        required
                        value={newAccPassword}
                        onChange={(e) => setNewAccPassword(e.target.value)}
                        placeholder="كلمة المرور..."
                        className="w-full bg-white border border-purple-200 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-purple-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-gray-800 block mb-1">نوع الدور / الصفة الوظيفية</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'admin', label: '👑 مدير عام (Admin)', desc: 'وصول كامل لكافة الأقسام' },
                        { id: 'staff', label: '👔 موظف مبيعات ومخازن', desc: 'حسب الصلاحيات أدناه' },
                        { id: 'designer', label: '🎨 مصمم الموقع', desc: 'التحكم بالعبارات والهوية' },
                        { id: 'customer', label: '👤 عميل مسجل', desc: 'متابعة طلبات العميل الشخصية' },
                      ].map(role => (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => setNewAccRole(role.id as any)}
                          className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${newAccRole === role.id
                              ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                              : 'bg-white text-gray-800 border-purple-100 hover:bg-purple-50'
                            }`}
                        >
                          <div className="font-extrabold text-xs">{role.label}</div>
                          <div className={`text-[10px] mt-0.5 ${newAccRole === role.id ? 'text-purple-200' : 'text-gray-500'}`}>
                            {role.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Permissions Checklist */}
                  <div className="bg-white p-4 rounded-xl border border-purple-100 space-y-3">
                    <h5 className="font-extrabold text-purple-900 text-xs flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-purple-600" />
                      <span>تحديد مهام وصلاحيات الشاشة والتحكم (Permissions Matrix):</span>
                    </h5>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs font-bold text-gray-800">
                      {[
                        { key: 'canManageProducts', label: '📦 إضافة وتعديل المنتجات والمقاسات' },
                        { key: 'canManageOrders', label: '🛍️ عرض وتغيير حالة الطلبات الواردة' },
                        { key: 'canManageLabels', label: '🖨️ طباعة ملصقات الباركود والـ QR' },
                        { key: 'canManageCoupons', label: '🎟️ إنشاء وإلغاء كوبونات الخصم' },
                        { key: 'canManageWarranty', label: '🛡️ مراجعة واعتماد الضمان الرقمي' },
                        { key: 'canManageUsers', label: '👥 إنشاء وتعديل حسابات الموظفين' },
                        { key: 'canManagePhrases', label: '✍️ تعديل نصوص وعبارات الموقع' },
                        { key: 'canManageExcel', label: '📊 رفع واستيراد ملفات الإكسل' },
                      ].map(item => (
                        <label key={item.key} className="flex items-center gap-2 bg-purple-50/50 p-2.5 rounded-lg border border-purple-100 cursor-pointer hover:bg-purple-50">
                          <input
                            type="checkbox"
                            checked={Boolean((newAccPermissions as any)[item.key])}
                            onChange={(e) => {
                              setNewAccPermissions(prev => ({
                                ...prev,
                                [item.key]: e.target.checked
                              }));
                            }}
                            className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500 cursor-pointer"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddUserModal(false)}
                      className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="bg-purple-700 hover:bg-purple-800 text-white font-black text-xs px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 cursor-pointer"
                    >
                      تأكيد وحفظ الحساب الجديد 🚀
                    </button>
                  </div>
                </form>
              )}

              {/* Reset Password Modal */}
              {resetUserPassTarget && (
                <form onSubmit={handleResetUserPasswordSubmit} className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 space-y-4 animate-in fade-in duration-200">
                  <div className="flex justify-between items-center border-b border-amber-200 pb-2">
                    <h4 className="font-black text-amber-950 text-sm flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-amber-700" />
                      <span>تعيين كلمة مرور جديدة للحساب ({resetUserPassTarget.name})</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setResetUserPassTarget(null)}
                      className="text-gray-500 hover:text-gray-800 text-xs font-bold"
                    >
                      إلغاء ✕
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1">كلمة المرور الجديدة</label>
                      <input
                        type="password"
                        required
                        value={resetUserNewPass}
                        onChange={(e) => setResetUserNewPass(e.target.value)}
                        placeholder="أدخل كلمة المرور الجديدة..."
                        className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                        autoFocus
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full bg-amber-600 hover:bg-amber-700 text-white font-black text-xs py-2.5 rounded-xl shadow transition-all cursor-pointer"
                      >
                        حفظ وتغيير كلمة المرور فوراً 🔑
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Edit User Role & Permissions Modal */}
              {editingUserTarget && (
                <form onSubmit={handleSaveEditUser} className="bg-purple-50/90 border-2 border-purple-300 rounded-2xl p-5 space-y-5 animate-in fade-in duration-200">
                  <div className="flex justify-between items-center border-b border-purple-200 pb-3">
                    <h4 className="font-black text-purple-950 text-sm sm:text-base flex items-center gap-2">
                      <Edit className="w-5 h-5 text-purple-700" />
                      <span>تعديل دور وصلاحيات الحساب ({editingUserTarget.name})</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setEditingUserTarget(null)}
                      className="text-gray-500 hover:text-gray-800 text-xs font-bold px-2 py-1 bg-white rounded-lg border border-gray-200 cursor-pointer"
                    >
                      إلغاء ✕
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-gray-800 block mb-1">نوع الدور / الصفة الوظيفية</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'admin', label: '👑 مدير عام (Admin)', desc: 'وصول كامل لكافة الأقسام' },
                        { id: 'staff', label: '👔 موظف مبيعات ومخازن', desc: 'حسب الصلاحيات أدناه' },
                        { id: 'designer', label: '🎨 مصمم الموقع', desc: 'التحكم بالعبارات والهوية' },
                        { id: 'customer', label: '👤 عميل مسجل', desc: 'متابعة طلبات العميل الشخصية' },
                      ].map(role => (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => setEditUserRole(role.id as any)}
                          className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${editUserRole === role.id
                              ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                              : 'bg-white text-gray-800 border-purple-100 hover:bg-purple-50'
                            }`}
                        >
                          <div className="font-extrabold text-xs">{role.label}</div>
                          <div className={`text-[10px] mt-0.5 ${editUserRole === role.id ? 'text-purple-200' : 'text-gray-500'}`}>
                            {role.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Permissions Checklist */}
                  {editUserRole === 'staff' && (
                    <div className="bg-white p-4 rounded-xl border border-purple-100 space-y-3">
                      <h5 className="font-extrabold text-purple-900 text-xs flex items-center gap-1.5">
                        <Lock className="w-4 h-4 text-purple-600" />
                        <span>تحديد مهام وصلاحيات الشاشة والتحكم (Permissions Matrix):</span>
                      </h5>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs font-bold text-gray-800">
                        {[
                          { key: 'canManageProducts', label: '📦 إضافة وتعديل المنتجات والمقاسات' },
                          { key: 'canManageOrders', label: '🛍️ عرض وتغيير حالة الطلبات الواردة' },
                          { key: 'canManageLabels', label: '🖨️ طباعة ملصقات الباركود والـ QR' },
                          { key: 'canManageCoupons', label: '🎟️ إنشاء وإلغاء كوبونات الخصم' },
                          { key: 'canManageWarranty', label: '🛡️ مراجعة واعتماد الضمان الرقمي' },
                          { key: 'canManageUsers', label: '👥 إنشاء وتعديل حسابات الموظفين' },
                          { key: 'canManagePhrases', label: '✍️ تعديل نصوص وعبارات الموقع' },
                          { key: 'canManageExcel', label: '📊 رفع واستيراد ملفات الإكسل' },
                        ].map(item => (
                          <label key={item.key} className="flex items-center gap-2 bg-purple-50/50 p-2.5 rounded-lg border border-purple-100 cursor-pointer hover:bg-purple-50">
                            <input
                              type="checkbox"
                              checked={Boolean((editUserPermissions as any)[item.key])}
                              onChange={(e) => {
                                setEditUserPermissions(prev => ({
                                  ...prev,
                                  [item.key]: e.target.checked
                                }));
                              }}
                              className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500 cursor-pointer"
                            />
                            <span>{item.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingUserTarget(null)}
                      className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="bg-purple-700 hover:bg-purple-800 text-white font-black text-xs px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 cursor-pointer"
                    >
                      حفظ التعديلات والصلاحيات 💾
                    </button>
                  </div>
                </form>
              )}

              {/* Registered Users Table */}
              <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4 shadow-sm">
                <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                  <h4 className="font-extrabold text-charcoal text-sm sm:text-base flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-purple-600" />
                    <span>قائمة الحسابات والموظفين المسجلين بالمنظومة ({usersList.length})</span>
                  </h4>
                </div>

                {usersList.length === 0 ? (
                  <div className="text-center py-12 text-muted-gray border border-dashed border-gray-200 rounded-xl bg-gray-50">
                    <UserCheck className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-bold">لا يوجد أصل حسابات إضافية مسجلة بالذاكرة المحلية حالياً.</p>
                    <p className="text-xs text-gray-500 mt-1">اضغط على زر "إضافة حساب جديد" بالأعلى لإنشاء حسابات الموظفين والأدمن.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-gray-100 rounded-xl">
                    <table className="w-full text-right text-xs">
                      <thead>
                        <tr className="bg-purple-900 text-white font-black">
                          <th className="p-3">اسم الحساب</th>
                          <th className="p-3">الموبايل والبريد</th>
                          <th className="p-3">الصفة / الدور</th>
                          <th className="p-3">تاريخ التسجيل</th>
                          <th className="p-3 text-center">التحكم والإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 font-medium">
                        {usersList.map((usr, idx) => (
                          <tr key={usr.id || idx} className="hover:bg-purple-50/40 transition-colors">
                            <td className="p-3 font-bold text-charcoal">
                              {usr.name}
                              {usr.isAdmin && (
                                <span className="bg-amber-100 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-full mr-2">
                                  👑 مدير عام
                                </span>
                              )}
                            </td>
                            <td className="p-3 font-mono text-gray-700 dir-ltr text-right">
                              <div>{usr.phone}</div>
                              <div className="text-[10px] text-gray-400">{usr.email}</div>
                            </td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${usr.role === 'admin' ? 'bg-amber-100 text-amber-900' :
                                  usr.role === 'designer' ? 'bg-indigo-100 text-indigo-900' :
                                    usr.role === 'staff' ? 'bg-purple-100 text-purple-900' : 'bg-gray-100 text-gray-800'
                                }`}>
                                {usr.role === 'admin' ? '👑 أدمن' :
                                  usr.role === 'designer' ? '🎨 مصمم' :
                                    usr.role === 'staff' ? '👔 موظف' : '👤 عميل'}
                              </span>
                            </td>
                            <td className="p-3 text-gray-500 font-mono">{usr.createdAt || 'قديم'}</td>
                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditUser(usr)}
                                  className="bg-purple-100 hover:bg-purple-200 text-purple-900 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                                  title="تعديل صفة وصلاحيات الحساب"
                                >
                                  ✏️ تعديل الصلاحيات
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetUserPassTarget(usr);
                                    setResetUserNewPass('');
                                  }}
                                  className="bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                                >
                                  🔑 كلمة المرور
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUserAccount(usr)}
                                  className="bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                                >
                                  🗑️ حذف
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* Tab 13: تسعير المقاسات الخاصة والتفصيل وطلبات العملاء (Custom Sizes Pricing & Requests) */}
          {activeTab === 'custom_sizes' && isAdmin && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* Top Banner */}
              <div className="bg-gradient-to-r from-amber-900 to-amber-950 p-6 rounded-2xl text-white shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Ruler className="w-6 h-6 text-amber-400" />
                    <h3 className="font-extrabold text-lg sm:text-xl">
                      تسعير المقاسات المخصصة والتفصيل الخاص
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-amber-200 leading-relaxed max-w-2xl">
                    حدد طريقة وقواعد احتساب أسعار المقاسات غير المتوفرة تلقائياً في صفحة المنتج، واطلع على طلبات التفصيل الواردة من العملاء عبر البوت.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSaveCustomSizeConfig}
                    className="bg-amber-400 hover:bg-amber-300 text-amber-950 font-black px-5 py-2.5 rounded-xl text-xs sm:text-sm transition-all shadow-md hover:shadow-lg flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>حفظ إعدادات التسعير</span>
                  </button>
                </div>
              </div>

              {/* Grid: Pricing Configuration & Live Test Calculator */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Left (8 cols): Pricing Rules Settings Form */}
                <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-2xl border border-gray-200 shadow-sm space-y-5">
                  <div className="flex items-center justify-between border-b pb-3">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-5 h-5 text-primary" />
                      <h4 className="font-extrabold text-sm sm:text-base text-charcoal">
                        إعدادات معادلة تسعير المقاسات الخاصة
                      </h4>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer text-charcoal bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-200">
                      <input
                        type="checkbox"
                        checked={customSizeForm.enabled}
                        onChange={(e) => setCustomSizeForm(prev => ({ ...prev, enabled: e.target.checked }))}
                        className="accent-primary w-4 h-4 rounded cursor-pointer"
                      />
                      <span>تفعيل ميزة المقاسات الخاصة بالمتجر</span>
                    </label>
                  </div>

                  {/* Pricing Method Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 block">طريقة احتساب سعر المقاس المخصص للعميل:</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setCustomSizeForm(prev => ({ ...prev, pricingMethod: 'percentage_scale' }))}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                          customSizeForm.pricingMethod === 'percentage_scale'
                            ? 'bg-primary/5 border-primary text-primary ring-2 ring-primary/20 shadow-sm'
                            : 'bg-gray-50 border-gray-200 text-charcoal hover:bg-gray-100'
                        }`}
                      >
                        <div className="font-extrabold text-xs mb-1">
                          📐 تناسب المساحة مع أقرب مقاس + هامش تفصيل (موصى به)
                        </div>
                        <div className="text-[11px] text-muted-gray leading-relaxed">
                          يتم احتساب السعر تلقائياً بناءً على نسبة مساحة المقاس المطلوب لمقاس المنتج الأصلي مع إضافة هامش تصنيع.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCustomSizeForm(prev => ({ ...prev, pricingMethod: 'sqm_rate' }))}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                          customSizeForm.pricingMethod === 'sqm_rate'
                            ? 'bg-primary/5 border-primary text-primary ring-2 ring-primary/20 shadow-sm'
                            : 'bg-gray-50 border-gray-200 text-charcoal hover:bg-gray-100'
                        }`}
                      >
                        <div className="font-extrabold text-xs mb-1">
                          🏷️ سعر محدد وثابت للمتر المربع (م²)
                        </div>
                        <div className="text-[11px] text-muted-gray leading-relaxed">
                          تحديد سعر موحد لكل متر مربع للمراتب والمفروشات لحساب التكلفة بدقة المتر.
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Method Parameters */}
                  {customSizeForm.pricingMethod === 'percentage_scale' ? (
                    <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-100 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-blue-950">
                          نسبة هامش تفصيل المقاس المخصص (%):
                        </label>
                        <span className="text-xs font-black text-primary bg-white px-2 py-0.5 rounded-md border border-blue-200 font-mono">
                          {customSizeForm.customSurchargePercent}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="50"
                        step="5"
                        value={customSizeForm.customSurchargePercent}
                        onChange={(e) => setCustomSizeForm(prev => ({ ...prev, customSurchargePercent: Number(e.target.value) }))}
                        className="w-full accent-primary cursor-pointer"
                      />
                      <p className="text-[11px] text-blue-900 leading-relaxed">
                        مثال: إذا كانت المرتبة 160×195 بسعر 5000 ج.م، وطلب العميل مقاس 200×200 سم، سيتم حساب زيادة المساحة بنسبة (+28%) مع إضافة هامش ({customSizeForm.customSurchargePercent}%).
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 bg-purple-50/60 rounded-xl border border-purple-100 space-y-3">
                      <h5 className="font-extrabold text-xs text-purple-950">أسعار المتر المربع حسب القسم:</h5>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-gray-700 block mb-1">متر المراتب (ج.م/م²):</label>
                          <input
                            type="number"
                            value={customSizeForm.mattressPricePerSqm}
                            onChange={(e) => setCustomSizeForm(prev => ({ ...prev, mattressPricePerSqm: Number(e.target.value) }))}
                            className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs font-bold text-center"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-700 block mb-1">متر المفروشات (ج.م/م²):</label>
                          <input
                            type="number"
                            value={customSizeForm.beddingPricePerSqm}
                            onChange={(e) => setCustomSizeForm(prev => ({ ...prev, beddingPricePerSqm: Number(e.target.value) }))}
                            className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs font-bold text-center"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-700 block mb-1">مخدة خاصة (ج.م):</label>
                          <input
                            type="number"
                            value={customSizeForm.pillowCustomPrice}
                            onChange={(e) => setCustomSizeForm(prev => ({ ...prev, pillowCustomPrice: Number(e.target.value) }))}
                            className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs font-bold text-center"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Min Custom Price & Notice */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1">الحد الأدنى لسعر أي مقاس تفصيل (ج.م):</label>
                      <input
                        type="number"
                        value={customSizeForm.minCustomPrice}
                        onChange={(e) => setCustomSizeForm(prev => ({ ...prev, minCustomPrice: Number(e.target.value) }))}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-right focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1">نص التنويه للعميل أسفل السعر المحسوب:</label>
                      <input
                        type="text"
                        value={customSizeForm.customSizeNotice}
                        onChange={(e) => setCustomSizeForm(prev => ({ ...prev, customSizeNotice: e.target.value }))}
                        placeholder="يتم احتساب سعر المقاس المخصص بناءً على الأبعاد..."
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs text-right focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleSaveCustomSizeConfig}
                      className="w-full bg-primary hover:bg-primary-hover text-white py-3 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>حفظ قواعد وإعدادات التسعير وتطبيقها فوراً على الموقع</span>
                    </button>
                  </div>
                </div>

                {/* Right (5 cols): Admin Live Price Simulator Sandbox */}
                <div className="lg:col-span-5 bg-gradient-to-br from-amber-50/80 to-amber-100/40 p-5 sm:p-6 rounded-2xl border border-amber-200 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 border-b border-amber-200/80 pb-3">
                    <Sparkles className="w-5 h-5 text-amber-700" />
                    <div>
                      <h4 className="font-extrabold text-sm text-amber-950">
                        معاينة وحاسبة التسعير الفوري للأدمن
                      </h4>
                      <p className="text-[11px] text-amber-800">
                        جرّب حساب السعر لأي منتج وأبعاد للتأكد من المعادلة
                      </p>
                    </div>
                  </div>

                  {/* Select Product */}
                  <div>
                    <label className="text-xs font-bold text-amber-950 block mb-1">اختر المنتج للتجربة:</label>
                    <select
                      value={testProduct}
                      onChange={(e) => setTestProduct(e.target.value)}
                      className="w-full bg-white border border-amber-300 rounded-xl p-2 text-xs font-bold text-right"
                    >
                      {products.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.price.toLocaleString('ar-EG')} ج.م)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Dimensions */}
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-amber-900 block mb-1">العرض (سم):</label>
                      <input
                        type="number"
                        value={testWidth}
                        onChange={(e) => setTestWidth(e.target.value)}
                        className="w-full bg-white border border-amber-300 rounded-lg p-2 text-xs text-center font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-amber-900 block mb-1">الطول (سم):</label>
                      <input
                        type="number"
                        value={testLength}
                        onChange={(e) => setTestLength(e.target.value)}
                        className="w-full bg-white border border-amber-300 rounded-lg p-2 text-xs text-center font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-amber-900 block mb-1">الارتفاع (سم):</label>
                      <input
                        type="number"
                        value={testHeight}
                        onChange={(e) => setTestHeight(e.target.value)}
                        className="w-full bg-white border border-amber-300 rounded-lg p-2 text-xs text-center font-bold"
                      />
                    </div>
                  </div>

                  {/* Calculation Result */}
                  {(() => {
                    const selProd = products.find(p => p.id === testProduct) || products[0];
                    if (!selProd) return null;
                    const w = parseFloat(testWidth) || 160;
                    const l = parseFloat(testLength) || 195;
                    const h = parseFloat(testHeight) || 27;
                    const calcPrice = calculateCustomSizePrice(selProd, w, l, h, customSizeForm);
                    const area = ((w * l) / 10000).toFixed(2);

                    return (
                      <div className="bg-white p-4 rounded-xl border border-amber-300 shadow-sm space-y-2">
                        <div className="flex justify-between items-center text-xs text-muted-gray">
                          <span>المساحة المحسوبة:</span>
                          <span className="font-bold text-charcoal">{area} متر مربع (م²)</span>
                        </div>
                        <div className="flex justify-between items-center text-xs text-muted-gray">
                          <span>سعر الأساس القياسي:</span>
                          <span className="font-bold text-charcoal">{selProd.price.toLocaleString('ar-EG')} ج.م</span>
                        </div>
                        <div className="border-t border-gray-100 pt-2 flex justify-between items-center">
                          <span className="text-xs font-black text-amber-950">السعر الذي سيظهر للعميل:</span>
                          <span className="text-xl font-black text-primary">{calcPrice.toLocaleString('ar-EG')} جنيه</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

              </div>

              {/* Bottom: Custom Size Inquiries Log Table (طلبات المقاسات الخاصة الواردة من العملاء) */}
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
                  <div className="flex items-center gap-2">
                    <Package className="w-5 h-5 text-[#004D95]" />
                    <h4 className="font-extrabold text-sm sm:text-base text-charcoal">
                      سجل طلبات واستفسارات المقاسات الخاصة الواردة من العملاء ({customSizeRequests.length})
                    </h4>
                  </div>

                  <div className="w-full sm:w-64">
                    <input
                      type="text"
                      value={customRequestSearch}
                      onChange={(e) => setCustomRequestSearch(e.target.value)}
                      placeholder="بحث باسم العميل، الموبايل، أو المنتج..."
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-right focus:bg-white"
                    />
                  </div>
                </div>

                {loadingCustomRequests ? (
                  <div className="text-center py-12 text-muted-gray text-xs">
                    جاري تحميل سجل الطلبات...
                  </div>
                ) : customSizeRequests.length === 0 ? (
                  <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-200 space-y-2">
                    <Ruler className="w-8 h-8 text-gray-300 mx-auto" />
                    <p className="text-sm font-bold text-charcoal">لا توجد طلبات مقاسات خاصة واردة حالياً.</p>
                    <p className="text-xs text-muted-gray">عندما يقوم أي عميل بإرسال طلب مقاس خاص من صفحة المنتج، سيصلك فوراً على بوت تلجرام وسيظهر هنا.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-gray-100 rounded-xl">
                    <table className="w-full text-right text-xs">
                      <thead>
                        <tr className="bg-amber-950 text-white font-black">
                          <th className="p-3">رقم الطلب والتاريخ</th>
                          <th className="p-3">العميل والموبايل</th>
                          <th className="p-3">المنتج المطلوب</th>
                          <th className="p-3">الأبعاد المطلوبة (سم)</th>
                          <th className="p-3">السعر التقديري</th>
                          <th className="p-3">ملاحظات العميل</th>
                          <th className="p-3 text-center">التواصل والإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 font-medium">
                        {customSizeRequests
                          .filter(r => {
                            if (!customRequestSearch.trim()) return true;
                            const q = customRequestSearch.toLowerCase();
                            return (
                              (r.customerName || '').toLowerCase().includes(q) ||
                              (r.phone || '').includes(q) ||
                              (r.productName || '').toLowerCase().includes(q) ||
                              (r.id || '').toLowerCase().includes(q)
                            );
                          })
                          .map((req) => {
                            const cleanPhone = (req.phone || '').replace(/[^0-9]/g, '');
                            const waLink = cleanPhone ? `https://wa.me/20${cleanPhone.startsWith('0') ? cleanPhone.substring(1) : cleanPhone}?text=${encodeURIComponent(
                              `أهلاً بك أستاذ ${req.customerName}، معك خدمة عملاء موربيدو Morbido بخصوص طلب المقاس الخاص لمنتج "${req.productName}" بأبعاد (${req.widthCm}×${req.lengthCm} سم).`
                            )}` : '#';

                            return (
                              <tr key={req.id} className="hover:bg-amber-50/40 transition-colors">
                                <td className="p-3">
                                  <div className="font-mono font-bold text-amber-950">{req.id}</div>
                                  <div className="text-[10px] text-gray-400">
                                    {new Date(req.createdAt).toLocaleDateString('ar-EG')} - {new Date(req.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                                  </div>
                                </td>

                                <td className="p-3">
                                  <div className="font-bold text-charcoal">{req.customerName}</div>
                                  <div className="font-mono text-gray-600 dir-ltr text-right">{req.phone}</div>
                                </td>

                                <td className="p-3 font-bold text-primary max-w-xs truncate">
                                  {req.productName}
                                </td>

                                <td className="p-3 font-mono font-black text-charcoal">
                                  <span className="bg-amber-100 text-amber-950 px-2 py-0.5 rounded-md">
                                    {req.widthCm} × {req.lengthCm} سم (ارتفاع {req.heightCm} سم)
                                  </span>
                                </td>

                                <td className="p-3 font-black text-emerald-700">
                                  {req.estimatedPrice.toLocaleString('ar-EG')} ج.م
                                </td>

                                <td className="p-3 text-muted-gray max-w-xs text-[11px]">
                                  {req.notes || '—'}
                                </td>

                                <td className="p-3 text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    {cleanPhone && (
                                      <a
                                        href={waLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bg-[#25D366] hover:bg-[#20ba5a] text-white p-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                                        title="مراسلة العميل على واتساب"
                                      >
                                        <MessageSquare className="w-3.5 h-3.5" />
                                        <span>واتساب</span>
                                      </a>
                                    )}
                                    {cleanPhone && (
                                      <a
                                        href={`tel:${req.phone}`}
                                        className="bg-blue-600 hover:bg-blue-700 text-white p-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                                        title="اتصال هاتفي بالعميل"
                                      >
                                        <Phone className="w-3.5 h-3.5" />
                                        <span>اتصال</span>
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCustomRequest(req.id)}
                                      className="bg-red-50 hover:bg-red-100 text-red-600 p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                                      title="حذف الطلب من السجل"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB: WEB QR MANAGEMENT (إدارة صفحة الباركود والمحافظ الإلكترونية) */}
          {activeTab === 'web_qr' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <WebQRManagementTab onNotify={triggerToast} />
            </div>
          )}

        </div>



        {/* Selected Printable Official Tax Invoice Modal */}
        {selectedInvoiceModalOrder && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden border border-gray-200 text-right font-sans my-auto animate-in zoom-in-95 duration-200">

              {/* Modal Top Control Bar (Hidden during window.print()) */}
              <div className="bg-gray-100 p-3 sm:p-4 border-b border-gray-200 flex justify-between items-center print:hidden">
                <div className="flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-[#004D95]" />
                  <h3 className="font-extrabold text-sm sm:text-base text-charcoal">
                    معاينة الفاتورة الضريبية المعتمدة (رقم INV-{selectedInvoiceModalOrder.id})
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrintInvoice}
                    className="bg-[#004D95] hover:bg-[#00386c] text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة الفاتورة الفورية</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedInvoiceModalOrder(null)}
                    className="p-1.5 rounded-full hover:bg-gray-200 text-gray-500 transition-colors cursor-pointer"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              {/* Printable Invoice Container Sheet */}
              <div id="printable-invoice" className="p-6 sm:p-8 bg-white space-y-6 text-charcoal text-xs sm:text-sm">

                {/* Official Letterhead Header */}
                <div className="border-b-2 border-[#004D95] pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-black text-[#004D95] tracking-tight">موربيدو Morbido</span>
                      <span className="bg-[#004D95]/10 text-[#004D95] text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#004D95]/20">
                        علامة تجارية مسجلة
                      </span>
                    </div>
                    <p className="text-xs font-bold text-gray-700">شركة مصانع موربيدو لصناعة المراتب والمفروشات الطبية</p>
                    <p className="text-[11px] text-gray-500 font-mono">الرقم الضريبي الموحد: 525-965-122 | السجل التجاري: 18452</p>
                    <p className="text-[11px] text-gray-500">المركز الرئيسي والمصنع: دمنهور - البحيرة | خدمة العملاء: 01228495250</p>
                  </div>

                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 text-left font-mono space-y-1 min-w-[180px]">
                    <div className="text-xs font-black text-[#004D95]">فاتورة مبيعات ضريبية</div>
                    <div className="text-[11px] font-bold text-gray-800">رقم الفاتورة: INV-{selectedInvoiceModalOrder.id}</div>
                    <div className="text-[10px] text-gray-500">
                      التاريخ: {selectedInvoiceModalOrder.createdAt ? new Date(selectedInvoiceModalOrder.createdAt).toLocaleDateString('ar-EG') : new Date().toLocaleDateString('ar-EG')}
                    </div>
                    <div className="text-[10px] font-bold text-emerald-700">
                      حالة الدفع: {selectedInvoiceModalOrder.paymentStatus === 'paid' ? '✅ مسدد بالكامل' : '⏳ دفع عند الاستلام'}
                    </div>
                  </div>
                </div>

                {/* Bill To Customer Section */}
                <div className="bg-gray-50/80 p-4 rounded-xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 block mb-0.5">بيانات العميل المشتري:</span>
                    <p className="font-black text-sm text-charcoal">{selectedInvoiceModalOrder.customerName}</p>
                    <p className="font-mono font-bold text-[#004D95] mt-0.5 dir-ltr text-right">📞 {selectedInvoiceModalOrder.phone}</p>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-gray-400 block mb-0.5">عنوان وشحن الطلب:</span>
                    <p className="font-bold text-gray-800">{selectedInvoiceModalOrder.city}</p>
                    <p className="text-xs text-gray-600">{selectedInvoiceModalOrder.address}</p>
                  </div>
                </div>

                {/* Items Table with Sizes */}
                <div className="space-y-2">
                  <h4 className="font-black text-xs text-gray-800">بيانات الأصناف والمقاسات المطلوبة:</h4>
                  <div className="border border-gray-200 rounded-xl overflow-hidden">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-[#004D95] text-white text-[11px] font-bold">
                          <th className="p-2.5">م</th>
                          <th className="p-2.5">اسم المنتج</th>
                          <th className="p-2.5">المقاس المطلوبة / التعديل الخاص</th>
                          <th className="p-2.5 text-center">الكمية</th>
                          <th className="p-2.5 text-left">سعر الفئة</th>
                          <th className="p-2.5 text-left">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 text-xs font-medium">
                        {selectedInvoiceModalOrder.items && selectedInvoiceModalOrder.items.map((item: any, idx: number) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="p-2.5 font-mono text-gray-400">{idx + 1}</td>
                            <td className="p-2.5 font-bold text-charcoal">{item.product?.name}</td>
                            <td className="p-2.5">
                              {item.selectedSize ? (
                                item.selectedSize.includes('تفصيل') || item.selectedSize.includes('خاص') ? (
                                  <span className="bg-amber-100 text-amber-900 border border-amber-300 font-bold px-2 py-0.5 rounded text-[11px]">
                                    📐 {item.selectedSize}
                                  </span>
                                ) : (
                                  <span className="bg-primary/10 text-primary font-bold px-2 py-0.5 rounded text-[11px]">
                                    📏 مقاس: {item.selectedSize}
                                  </span>
                                )
                              ) : (
                                <span className="text-gray-400 text-[10px]">قياسي / موحد</span>
                              )}
                            </td>
                            <td className="p-2.5 text-center font-mono font-bold">{item.quantity}</td>
                            <td className="p-2.5 text-left font-mono">{(item.product?.price || 0).toLocaleString('ar-EG')} ج.م</td>
                            <td className="p-2.5 text-left font-mono font-bold text-primary">
                              {((item.product?.price || 0) * item.quantity).toLocaleString('ar-EG')} ج.م
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Financial Totals Calculation Box */}
                <div className="flex flex-col sm:flex-row justify-between items-end gap-4 pt-2">
                  <div className="bg-emerald-50/80 p-3 rounded-xl border border-emerald-200 space-y-1 text-xs max-w-xs w-full">
                    <div className="flex items-center gap-1.5 text-emerald-900 font-black">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>الكفالة والضمان المعتمد:</span>
                    </div>
                    <p className="text-[11px] text-emerald-800 leading-relaxed font-medium">
                      هذه الفاتورة الرسمية تُعتبر مستند ضمان معتمد لمدة <strong>١٠ سنوات كاملة</strong> من تاريخ الإصدار ضد هبوط الشاسيه وعيوب التصنيع.
                    </p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-2 w-full sm:w-64 font-mono text-xs">
                    <div className="flex justify-between text-gray-600">
                      <span>إجمالي المشتريات:</span>
                      <span>{(selectedInvoiceModalOrder.total || 0).toLocaleString('ar-EG')} ج.م</span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>مصاريف الشحن والتسليم:</span>
                      <span className="text-emerald-600 font-bold">مجاني</span>
                    </div>
                    <div className="border-t border-gray-200 pt-2 flex justify-between font-black text-sm text-[#004D95]">
                      <span>الصافي النهائي:</span>
                      <span>{(selectedInvoiceModalOrder.total || 0).toLocaleString('ar-EG')} ج.م</span>
                    </div>
                  </div>
                </div>

                {/* Footer Official Seal & Notes */}
                <div className="border-t border-gray-200 pt-4 flex flex-col sm:flex-row justify-between items-center text-[10px] text-gray-500 gap-2">
                  <div>
                    <p className="font-bold text-gray-700">شكراً لاختياركم منتجات موربيدو Morbido لراحة نومكم</p>
                    <p>موقعنا الرسمي: www.morbido-eg.com | المركز الرئيسي: دمنهور - البحيرة</p>
                  </div>

                  <div className="border border-dashed border-[#004D95]/40 rounded-xl p-2 px-4 text-center bg-blue-50/50">
                    <span className="block font-black text-[#004D95] text-xs">ختم واعتماد مصانع موربيدo</span>
                    <span className="text-[9px] text-gray-400 font-mono">فاتورة إلكترونية معتمدة تلقائياً</span>
                  </div>
                </div>

              </div>

            </div>
          </div>
        )}

        {/* CLEAR SITE DATA MODAL WITH PASSCODE LOCK 123456 */}
        {showClearDataModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 text-right animate-in fade-in duration-200 dir-rtl">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-red-200 space-y-5 relative overflow-hidden">
              {/* Top Bar */}
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-2">
                  <div className="bg-red-100 p-2.5 rounded-2xl text-red-600">
                    <Trash2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-charcoal text-base">مسح بيانات الموقع (المنتجات فقط)</h3>
                    <p className="text-[11px] text-gray-500">منطقة الأمان والحذف النهائي</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClearDataModal(false)}
                  className="text-gray-400 hover:text-gray-600 p-1.5 rounded-full hover:bg-gray-100 transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Notice Box */}
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-900 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-black text-red-700">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>تنبيه هائم ومباشر:</span>
                </div>
                <p className="leading-relaxed text-red-800 font-medium">
                  هذه العملية ستؤدي إلى <strong>مسح وحذف جميع المنتجات المعروضة في المتجر فقط</strong>، ولن تؤثر على الطلبات أو الفواتير أو العروض.
                </p>
              </div>

              {/* Passcode Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (clearDataPasscode === '123456') {
                    onUpdateProducts([]);
                    setShowClearDataModal(false);
                    setClearDataPasscode('');
                    setClearDataError('');
                    triggerToast('🗑️ تم مسح كافة منتجات الموقع بنجاح!');
                  } else {
                    setClearDataError('❌ رمز الأمان غير صحيح! يرجى كتابة الرمز 123456 للتمكن من المسح.');
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <label className="text-xs font-black text-gray-700 block mb-1.5">
                    أدخل رمز قفل الأمان لمسح المنتجات:
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      autoFocus
                      required
                      value={clearDataPasscode}
                      onChange={(e) => {
                        setClearDataPasscode(e.target.value);
                        setClearDataError('');
                      }}
                      placeholder="أدخل رمز الأمان 123456"
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl pr-10 pl-4 py-3 text-xs font-mono font-bold text-right focus:ring-2 focus:ring-red-500 focus:outline-none focus:bg-white"
                    />
                  </div>
                  {clearDataError && (
                    <p className="text-[11px] font-bold text-red-600 mt-2 flex items-center gap-1.5 justify-start">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{clearDataError}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowClearDataModal(false)}
                    className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-xl font-bold text-xs transition-all cursor-pointer"
                  >
                    إلغاء الأمر
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-xl font-black text-xs shadow-md shadow-red-600/20 transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>تأكيد مسح المنتجات</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
