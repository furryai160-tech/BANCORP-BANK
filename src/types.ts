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



