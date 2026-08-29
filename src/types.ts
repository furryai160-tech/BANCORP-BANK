export interface Product {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  rating?: number;
  tag?: string;
  imageUrl: string;
  category: 'pillows' | 'bedding' | 'mattresses' | 'best-sellers';
  description: string;
  specs?: Record<string, string>;
  sizes?: { size: string; price: number; oldPrice?: number }[];
  serialNumber?: string;
  warrantyYears?: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedSize?: string;
}

export interface WarrantyRequest {
  id: string;
  customerName: string;
  phone: string;
  productType: string;
  productName?: string;
  serialNumber?: string;
  invoiceNumber: string;
  purchaseDate: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export type OrderStatus = 'pending' | 'reviewing' | 'delivering' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  items: CartItem[];
  total: number;
  status: OrderStatus;
  createdAt: string;
  paymentMethod?: string;
  paymentStatus?: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrderValue?: number;
  isActive: boolean;
  createdAt: string;
}

export interface ShippingConfig {
  mode: 'unified' | 'custom';
  unifiedRate: number;
  enableFreeShippingThreshold: boolean;
  freeShippingThreshold: number;
  rates: Record<string, number>;
}

export interface StaffPermissions {
  canManageProducts: boolean;
  canManageOrders: boolean;
  canManageLabels: boolean;
  canManageCoupons: boolean;
  canManageWarranty: boolean;
  canManageUsers: boolean;
  canManagePhrases: boolean;
  canManageExcel: boolean;
}

export interface CustomSizePricingConfig {
  enabled: boolean;
  pricingMethod: 'percentage_scale' | 'sqm_rate';
  customSurchargePercent: number;
  mattressPricePerSqm: number;
  beddingPricePerSqm: number;
  pillowCustomPrice: number;
  minCustomPrice: number;
  customSizeNotice: string;
}

export interface CustomSizeRequest {
  id: string;
  customerName: string;
  phone: string;
  productName: string;
  productId: string;
  category: string;
  widthCm: number;
  lengthCm: number;
  heightCm: number;
  estimatedPrice: number;
  notes?: string;
  createdAt: string;
}

export interface WebQRCashAccount {
  id: string;
  name: string;
  numberOrQr: string;
  directUrl?: string;
  type: 'vodafone' | 'instapay' | 'orange' | 'etisalat' | 'wepay' | 'bank' | 'other';
  enabled: boolean;
  notes?: string;
}

export interface WebQRConfig {
  brandName: string;
  brandSub: string;
  brandTagline: string;
  sectionLabel: string;
  logoUrl?: string;
  pageUrl: string;
  
  phone: {
    number: string;
    displayNumber: string;
    subText: string;
    enabled: boolean;
  };
  
  whatsapp: {
    number: string;
    subText: string;
    enabled: boolean;
  };
  
  vodafoneCash: {
    enabled: boolean;
    cardTitle: string;
    cardBrand: string;
    accounts: WebQRCashAccount[];
  };
  
  instapay: {
    enabled: boolean;
    username: string;
    directUrl: string;
    buttonText: string;
  };
  
  customWallets?: WebQRCashAccount[];
  
  socialLinks: {
    facebook: { url: string; subText: string; enabled: boolean };
    instagram: { url: string; subText: string; enabled: boolean };
    tiktok: { url: string; subText: string; enabled: boolean };
    website: { url: string; subText: string; enabled: boolean };
    maps: { url: string; subText: string; enabled: boolean };
  };
  
  footer: {
    brandText: string;
    copyrightText: string;
  };
}
