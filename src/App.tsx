import React, { useState, useEffect, Fragment } from 'react';
import {
  Heart, Star, ShoppingCart, ShieldCheck, MapPin,
  ChevronRight, ChevronLeft, TrendingUp, Bed, Grid, Gift, Check, Phone, Info, Clock, X,
  Award, ThumbsUp, Settings, RefreshCw, Truck, Headset, Moon, Sparkles
} from 'lucide-react';
import Header from './components/Header';
import ProductCard from './components/ProductCard';
import ProductDetailsModal from './components/ProductDetailsModal';
import CartDrawer from './components/CartDrawer';
import WarrantyModal from './components/WarrantyModal';
import OrderConfirmationModal from './components/OrderConfirmationModal';
import Footer from './components/Footer';
import HeroSlider from './components/HeroSlider';
import SleepQuiz from './components/SleepQuiz';
import CategoriesGrid from './components/CategoriesGrid';
import CustomerReviews from './components/CustomerReviews';
import AuthModal from './components/AuthModal';
import AdminDashboardModal from './components/AdminDashboardModal';
import AIChatbot from './components/AIChatbot';
import UserProfileModal from './components/UserProfileModal';
import InfoPagesModal, { InfoTabType } from './components/InfoPagesModal';
import DeveloperModal from './components/DeveloperModal';
import FavoritesDrawer from './components/FavoritesDrawer';
import ISOBanner from './components/ISOBanner';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import OrderTrackingModal from './components/OrderTrackingModal';
import { useTheme } from './themes/ThemeProvider';
import { resolveActiveTheme } from './themes/themeResolver';
import { DEFAULT_THEME_ID } from './themes/registry';

const LazyGfcghLuxuryApp = React.lazy(() => import('./themes/gfcgh-luxury/GfcghLuxuryApp.jsx'));

import { Product, CartItem, Order, Coupon, ShippingConfig, CustomSizePricingConfig } from './types';
import { INITIAL_PRODUCTS, CATEGORIES, DEFAULT_SHIPPING_CONFIG, DEFAULT_CUSTOM_SIZE_CONFIG, INITIAL_REVIEWS, getProductAvailableSizes } from './data';
import { getCurrentUserSync, signOutUser, AppUser, updateOrderPaymentStatusInSupabase } from './lib/supabase';
import { getProductsWithCache, saveProductsToCache, forceResetCache, CacheMetadata } from './lib/cache';
import {
  subscribeToProducts,
  syncProductsToSupabase,
  subscribeToSitePhrases,
  syncSitePhrasesToSupabase,
  fetchSitePhrasesFromSupabase,
  subscribeToShippingConfig,
  syncShippingConfigToSupabase,
  subscribeToCoupons,
  syncCouponsToSupabase,
  subscribeToUsers,
  fetchUsersFromSupabase,
  subscribeToCustomSizeConfig,
  syncCustomSizeConfigToSupabase,
  subscribeToReviews,
  syncReviewsToSupabase
} from './lib/supabase';

const DEFAULT_PHRASES = {
  top_delivery_banner: '🚚 التوصيل مجاني بالكامل والدفع بعد ما تستلم وتجرب!',
  top_delivery_banner_badge: 'مفاجأة',
  top_delivery_banner_enabled: 'true',
  iso_banner_title: 'شهادة الجودة العالمية ISO 9001:2015 المعتمدة والتوصيل المجاني',
  iso_banner_badge: 'علامة جودة معتمدة رسمياً | ISO 9001:2015',
  iso_banner_desc: 'تخضع جميع مراتب ومفروشات موربيدو براند لأعلى معايير الجودة والتصنيع الفندقي العالمي مع شحن وتوصيل مجاني بالكامل والدفع بعد المعاينة والتجربة!',
  iso_banner_hidden: 'false',
  iso_banner_hide_image: 'false',
  iso_banner_feat1: 'توصيل مجاني والدفع بعد المعاينة',
  iso_banner_feat2: 'ضمان معتمد صريح 10 سنوات',
  iso_banner_feat3: 'خامات صحية ومطابقة للمواصفات',
  iso_banner_seal_text: 'مستند جودة موثق رسمياً',
  catalog_title_all: 'الصفحة الرئيسية ومستلزمات النوم الفاخرة من موربيدو',
  catalog_desc_all: 'مرحباً بكم في الموقع الرسمي لشركة موربيدو. تصفح مجموعتنا الطبية والفاخرة من المراتب، المخدات، واللحف المصممة هندسياً لتوفر لك تجربة نوم عميقة كالفنادق العالمية.',
  catalog_title_pillows: 'مخدات ومفروشات فندقية',
  catalog_desc_pillows_bedding: 'اكتشف مجموعتنا الطبية والفاخرة من المخدات واللحف والوسائد المصممة هندسياً لتوفر لك تجربة نوم هادئة ومريحة كالفنادق العالمية الكبرى.',
  catalog_title_mattresses: 'مراتب طبية وسوست منفصلة',
  catalog_title_bedding: 'لحف ومفروشات دافئة',
  catalog_title_other: 'مستلزمات ومفروشات موربيدو',

  slide1_title: 'مراتب ومخدات موربيدو الطبية الفاخرة',
  slide1_subtitle: 'نوماً هادئاً وصحياً برعاية موربيدو',
  slide1_description: 'استمتع براحة ملوكية استثنائية تدعم صحة عمودك الفقري وفقرات رقبتك مع كفالة ضمان حقيقية معتمدة من مصانع موربيدو لمدة ١٠ سنوات ضد عيوب الهبوط والتصنيع.',
  slide1_badge: 'ضمان ١٠ سنوات معتمد من موربيدو',

  slide2_title: 'عروض موربيدو لبيت الزوجية السعيد ٢٠٢٦',
  slide2_subtitle: 'باقات متكاملة مجهزة لراحة دائمة',
  slide2_description: 'وفري مجهودك ومالك مع الباقة الملكية الشاملة المكونة من مراتب ومخدات طبية ولحف فندقية فاخرة من موربيدو بخصومات هائلة مع خدمة التوصيل المجاني لكل مصر.',
  slide2_badge: 'عرض العروسة - توصيل مجاني',

  slide3_title: 'مخدات موربيدو الطبية الداعمة للرقبة',
  slide3_subtitle: 'رغوة ميموري فوم مبردة ولاتكس طبيعي ١٠٠٪',
  slide3_description: 'ودع آلام الصداع وتيبس الكتف عند الاستيقاظ. مخداتنا الطبية من موربيدو تنسجم فوراً مع انحناءات رقبتك ومغطاة بنسيج قطن مصري طبيعي ناعم.',
  slide3_badge: 'طبي معتمد ١٠٠٪'
};

export default function App() {
  const { activeThemeId, deletedThemeIds } = useTheme();
  const activeTheme = resolveActiveTheme(activeThemeId, deletedThemeIds);

  // --- States ---
  const [products, setProducts] = useState<Product[]>(() => {
    const { products: cachedProds } = getProductsWithCache();
    return cachedProds;
  });

  const [cacheMetadata, setCacheMetadata] = useState<CacheMetadata>(() => {
    const { metadata } = getProductsWithCache();
    return metadata;
  });

  const [sitePhrases, setSitePhrases] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('morbido_site_phrases');
    if (saved) {
      try {
        return { ...DEFAULT_PHRASES, ...JSON.parse(saved) };
      } catch (e) {
        console.error(e);
      }
    }
    return DEFAULT_PHRASES;
  });

  const [shippingConfig, setShippingConfig] = useState<ShippingConfig>(() => {
    const saved = localStorage.getItem('morbido_shipping_config');
    if (saved) {
      try {
        return { ...DEFAULT_SHIPPING_CONFIG, ...JSON.parse(saved) };
      } catch (e) {
        console.error(e);
      }
    }
    return DEFAULT_SHIPPING_CONFIG;
  });

  const handleUpdateShippingConfig = (newConfig: ShippingConfig) => {
    setShippingConfig(newConfig);
    localStorage.setItem('morbido_shipping_config', JSON.stringify(newConfig));
    syncShippingConfigToSupabase(newConfig);
  };

  const [customSizeConfig, setCustomSizeConfig] = useState<CustomSizePricingConfig>(() => {
    const saved = localStorage.getItem('morbido_custom_size_config');
    if (saved) {
      try {
        return { ...DEFAULT_CUSTOM_SIZE_CONFIG, ...JSON.parse(saved) };
      } catch (e) {
        console.error(e);
      }
    }
    return DEFAULT_CUSTOM_SIZE_CONFIG;
  });

  const handleUpdateCustomSizeConfig = (newConfig: CustomSizePricingConfig) => {
    setCustomSizeConfig(newConfig);
    localStorage.setItem('morbido_custom_size_config', JSON.stringify(newConfig));
    syncCustomSizeConfigToSupabase(newConfig);
  };

  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOption, setSortOption] = useState<string>('الأحدث');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const absoluteMaxPrice = products.length > 0
    ? Math.max(10000, ...products.map(p => p.price))
    : 10000;

  const [minPrice, setMinPrice] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(absoluteMaxPrice);

  // Cart & Favorites
  const [cart, setCart] = useState<CartItem[]>([]);
  const [favorites, setFavorites] = useState<Product[]>([]);
  const [isFavoritesOpen, setIsFavoritesOpen] = useState<boolean>(false);

  // Modals & Drawers Toggles
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [initialSizeFromUrl, setInitialSizeFromUrl] = useState<string | undefined>(undefined);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isWarrantyOpen, setIsWarrantyOpen] = useState<boolean>(false);
  const [scannedWarrantyInfo, setScannedWarrantyInfo] = useState<{
    productName: string;
    serialNumber: string;
    productType: string;
    sizeName?: string;
    invoiceNumber?: string | number;
    purchaseDate?: string;
    customerName?: string;
    phone?: string;
  } | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [isBranchesOpen, setIsBranchesOpen] = useState<boolean>(false);
  const [isTrackingOpen, setIsTrackingOpen] = useState<boolean>(false);
  const [trackingSearchQuery, setTrackingSearchQuery] = useState<string>('');
  const [isInfoModalOpen, setIsInfoModalOpen] = useState<boolean>(false);
  const [infoModalTab, setInfoModalTab] = useState<InfoTabType>('privacy');
  const [isDeveloperModalOpen, setIsDeveloperModalOpen] = useState<boolean>(false);

  // User session states
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [showCartReminder, setShowCartReminder] = useState<boolean>(false);

  // Dynamic Customer Reviews State
  const [reviews, setReviews] = useState<any[]>(() => {
    const saved = localStorage.getItem('morbido_reviews');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) { console.error(e); }
    }
    return INITIAL_REVIEWS;
  });

  const handleUpdateReviews = (newReviews: any[]) => {
    setReviews(newReviews);
    localStorage.setItem('morbido_reviews', JSON.stringify(newReviews));
    syncReviewsToSupabase(newReviews);
  };

  // Coupons state for discount codes
  const [coupons, setCoupons] = useState<Coupon[]>(() => {
    const saved = localStorage.getItem('morbido_coupons');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Error loading coupons:', e);
      }
    }
    return [];
  });

  const handleUpdateCoupons = (newCoupons: Coupon[]) => {
    setCoupons(newCoupons);
    localStorage.setItem('morbido_coupons', JSON.stringify(newCoupons));
    syncCouponsToSupabase(newCoupons);
  };

  // Real-time Firebase listeners for live synchronization across all devices
  useEffect(() => {
    const unsubProds = subscribeToProducts((fbProds) => {
      if (fbProds && Array.isArray(fbProds)) {
        const legacyIds = [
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
        const cleanProds = fbProds.filter(p => p && !legacyIds.includes(p.id));
        setProducts(cleanProds);
        saveProductsToCache(cleanProds);
      }
    });

    const unsubPhrases = subscribeToSitePhrases((fbPhrases) => {
      if (fbPhrases && Object.keys(fbPhrases).length > 0) {
        setSitePhrases(prev => {
          const merged = { ...prev, ...fbPhrases };
          try {
            localStorage.setItem('morbido_site_phrases', JSON.stringify(merged));
          } catch (e) {
            console.error(e);
          }
          return merged;
        });
      }
    });

    const unsubShipping = subscribeToShippingConfig((fbShipping) => {
      if (fbShipping) {
        setShippingConfig(fbShipping);
      }
    });

    const unsubCustomSize = subscribeToCustomSizeConfig((fbCustomSize) => {
      if (fbCustomSize) {
        setCustomSizeConfig(fbCustomSize);
      }
    });

    const unsubCoupons = subscribeToCoupons((fbCoupons) => {
      if (fbCoupons && fbCoupons.length > 0) {
        setCoupons(fbCoupons);
      }
    });

    const unsubReviews = subscribeToReviews((fbReviews) => {
      if (fbReviews && Array.isArray(fbReviews) && fbReviews.length > 0) {
        setReviews(fbReviews);
      }
    });

    const unsubUsers = subscribeToUsers((dbUsers) => {
      if (dbUsers && Array.isArray(dbUsers)) {
        try {
          localStorage.setItem('morbido_users', JSON.stringify(dbUsers));
        } catch (e) {
          console.error(e);
        }

        // Live Real-Time Permission & Role Sync for Logged-In User
        setCurrentUser(prevUser => {
          const session = prevUser || getCurrentUserSync();
          if (!session) return null;
          const fresh = dbUsers.find((u: any) =>
            (session.id && u.id === session.id) ||
            (session.phone && u.phone === session.phone) ||
            (session.email && u.email === session.email)
          );
          if (fresh) {
            const updatedUser: AppUser = {
              ...session,
              name: fresh.name || session.name,
              role: fresh.role || session.role,
              isAdmin: Boolean(fresh.isAdmin || fresh.role === 'admin'),
              isDesigner: Boolean(fresh.isDesigner || fresh.role === 'designer'),
              permissions: fresh.permissions || session.permissions,
            };
            localStorage.setItem('morbido_current_user', JSON.stringify(updatedUser));
            return updatedUser;
          }
          return session;
        });
      }
    });

    // Cross-tab real-time storage & BroadcastChannel sync
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'morbido_products' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setProducts(parsed);
          }
        } catch (err) { }
      }
      if (e.key === 'morbido_site_phrases' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') {
            setSitePhrases(prev => ({ ...prev, ...parsed }));
          }
        } catch (err) { }
      }
      if (e.key === 'morbido_current_user' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') {
            setCurrentUser(parsed);
          }
        } catch (err) { }
      }
    };
    window.addEventListener('storage', handleStorageChange);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('morbido_store_sync');
        bc.onmessage = (event) => {
          if (event.data?.type === 'PRODUCTS_UPDATED' && Array.isArray(event.data.products)) {
            setProducts(event.data.products);
          }
          if (event.data?.type === 'PHRASES_UPDATED' && event.data.phrases) {
            setSitePhrases(event.data.phrases);
          }
          if (event.data?.type === 'USER_PERMISSIONS_UPDATED' && event.data.user) {
            setCurrentUser(event.data.user);
          }
        };
      } catch (e) { }
    }

    return () => {
      unsubProds();
      unsubPhrases();
      unsubShipping();
      unsubCustomSize();
      unsubCoupons();
      unsubReviews();
      unsubUsers();
      window.removeEventListener('storage', handleStorageChange);
      if (bc) bc.close();
    };
  }, []);

  // Direct prompt fetch from Supabase on page load (ensures all visitors see latest phrases and users)
  useEffect(() => {
    let cancelled = false;
    const loadInitialDataFromDB = async () => {
      try {
        const [dbPhrases, dbUsers] = await Promise.all([
          fetchSitePhrasesFromSupabase(),
          fetchUsersFromSupabase()
        ]);
        if (!cancelled && dbPhrases && Object.keys(dbPhrases).length > 0) {
          setSitePhrases(prev => {
            const merged = { ...prev, ...dbPhrases };
            try {
              localStorage.setItem('morbido_site_phrases', JSON.stringify(merged));
            } catch (e) {
              console.error(e);
            }
            return merged;
          });
        }
        if (!cancelled && dbUsers && Array.isArray(dbUsers) && dbUsers.length > 0) {
          try {
            localStorage.setItem('morbido_users', JSON.stringify(dbUsers));
          } catch (e) {
            console.error(e);
          }
          // Live Real-Time Permission & Role Sync for Logged-In User on Initial Load
          setCurrentUser(prevUser => {
            const session = prevUser || getCurrentUserSync();
            if (!session) return null;
            const fresh = dbUsers.find((u: any) =>
              (session.id && u.id === session.id) ||
              (session.phone && u.phone === session.phone) ||
              (session.email && u.email === session.email)
            );
            if (fresh) {
              const updatedUser: AppUser = {
                ...session,
                name: fresh.name || session.name,
                role: fresh.role || session.role,
                isAdmin: Boolean(fresh.isAdmin || fresh.role === 'admin'),
                isDesigner: Boolean(fresh.isDesigner || fresh.role === 'designer'),
                permissions: fresh.permissions || session.permissions,
              };
              localStorage.setItem('morbido_current_user', JSON.stringify(updatedUser));
              return updatedUser;
            }
            return session;
          });
        }
      } catch (e) {
        console.warn('Failed to fetch initial data from Supabase on load:', e);
      }
    };
    loadInitialDataFromDB();
    return () => { cancelled = true; };
  }, []);

  // Load cart, favorites, and user session from localStorage/Supabase
  useEffect(() => {
    const legacyIds = [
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

    const savedCart = localStorage.getItem('morbido_cart');
    const savedFavs = localStorage.getItem('morbido_favs');
    let loadedCart: CartItem[] = [];
    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) {
          loadedCart = parsed.filter(item => item && item.product && !legacyIds.includes(item.product.id));
          if (loadedCart.length !== parsed.length) {
            localStorage.setItem('morbido_cart', JSON.stringify(loadedCart));
          }
        }
        setCart(loadedCart);
      } catch (e) { console.error(e); }
    }
    if (savedFavs) {
      try {
        const parsedFavs = JSON.parse(savedFavs);
        if (Array.isArray(parsedFavs)) {
          const cleanFavs = parsedFavs.filter(id => id && !legacyIds.includes(id));
          if (cleanFavs.length !== parsedFavs.length) {
            localStorage.setItem('morbido_favs', JSON.stringify(cleanFavs));
          }
          setFavorites(cleanFavs);
        }
      } catch (e) { console.error(e); }
    }

    // Sync active session
    const user = getCurrentUserSync();
    if (user) {
      setCurrentUser(user);
    }

    // Welcoming reminder for returning users with items left in their cart
    if (loadedCart && loadedCart.length > 0) {
      const timer = setTimeout(() => {
        setShowCartReminder(true);
      }, 1800); // 1.8 seconds delay to appear smoothly
      return () => clearTimeout(timer);
    }
  }, []);

  // Handle QR code deep links (e.g., ?product=id&size=value)
  useEffect(() => {
    if (products && products.length > 0) {
      const searchParams = new URLSearchParams(window.location.search);
      const prodId = searchParams.get('product');
      const sizeParam = searchParams.get('size');

      if (prodId) {
        const matchedProd = products.find(p => p.id === prodId);
        if (matchedProd) {
          setSelectedProduct(matchedProd);
          if (sizeParam) {
            setInitialSizeFromUrl(decodeURIComponent(sizeParam));
          }
          // Clear query params from browser URL bar after parsing so they don't persist on refresh
          try {
            const newUrl = window.location.pathname;
            window.history.replaceState({}, document.title, newUrl);
          } catch (e) {
            console.error('Error replacing browser state:', e);
          }
        }
      }
    }
  }, [products]);

  // Handle Warranty QR code verification deep links (e.g., ?verify_warranty=true&prod_name=...&serial=...)
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const verifyWarranty = searchParams.get('verify_warranty') === 'true';
    if (verifyWarranty) {
      const prodName = searchParams.get('prod_name');
      const serial = searchParams.get('serial');
      const category = searchParams.get('category') || '';
      const sizeParam = searchParams.get('size') || '';

      if (prodName && serial) {
        let mappedType = 'مرتبة طبية';
        const normCat = category.toLowerCase();
        if (normCat === 'pillows') {
          mappedType = 'مخدة ميموري فوم';
        } else if (normCat === 'bedding') {
          mappedType = 'لحاف فندقي فاخر';
        } else if (normCat.includes('مخده') || normCat.includes('pillow')) {
          mappedType = 'مخدة ميموري فوم';
        } else if (normCat.includes('لحاف') || normCat.includes('bed')) {
          mappedType = 'لحاف فندقي فاخر';
        } else if (normCat.includes('ملاية')) {
          mappedType = 'ملاية استيك قطن';
        } else if (normCat.includes('مرتبة') || normCat.includes('مرتبه')) {
          mappedType = 'مرتبة طبية';
        }

        setScannedWarrantyInfo({
          productName: decodeURIComponent(prodName),
          serialNumber: decodeURIComponent(serial),
          productType: mappedType,
          sizeName: sizeParam ? decodeURIComponent(sizeParam) : undefined
        });

        setIsWarrantyOpen(true);

        try {
          const newUrl = window.location.pathname;
          window.history.replaceState({}, document.title, newUrl);
        } catch (e) {
          console.error('Error replacing browser state for warranty:', e);
        }
      }
    }
  }, []);

  // Handle Payment Return Callbacks (e.g. ?payment_success=true&order_id=FBO-XXXXXX or ?paid=true or fawaterk return)
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const statusParam = (searchParams.get('status') || '').toLowerCase();
    const payStatusParam = (searchParams.get('payment_status') || '').toLowerCase();
    const isSuccess =
      searchParams.get('payment_success') === 'true' ||
      searchParams.get('paid') === 'true' ||
      searchParams.get('success') === 'true' ||
      statusParam === 'paid' ||
      statusParam === 'success' ||
      payStatusParam === 'paid' ||
      payStatusParam === 'success';

    const isFailed =
      searchParams.get('payment_failed') === 'true' ||
      statusParam === 'failed' ||
      statusParam === 'fail' ||
      payStatusParam === 'failed' ||
      payStatusParam === 'fail';

    const rawOrderId =
      searchParams.get('order_id') ||
      searchParams.get('orderId') ||
      searchParams.get('order') ||
      searchParams.get('invoice_id') ||
      searchParams.get('id');

    const targetOrderId = rawOrderId || localStorage.getItem('morbido_last_online_order_id');

    if (isSuccess && targetOrderId) {
      updateOrderPaymentStatusInSupabase(targetOrderId, 'paid', 'reviewing');
      triggerToast(`🎉 تم تأكيد واستلام الدفع الإلكتروني بنجاح (تم الدفع) للطلب #${targetOrderId}! جاري تجهيز الطلب.`);
      localStorage.removeItem('morbido_last_online_order_id');
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) { }
    } else if (isFailed && targetOrderId) {
      triggerToast(`⚠️ تعذر إتمام عملية الدفع الإلكتروني للطلب #${targetOrderId}. يمكنك المحاولة مرة أخرى أو اختيار الدفع عند الاستلام.`);
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) { }
    }
  }, []);

  // Handle Order Tracking deep links (e.g. ?track_order=FBO-XXXXXX or ?track=01012345678)
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const trackParam = searchParams.get('track_order') || searchParams.get('track') || searchParams.get('tracking');
    if (trackParam) {
      setTrackingSearchQuery(decodeURIComponent(trackParam));
      setIsTrackingOpen(true);
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) { }
    }
  }, []);

  // Single Source of Truth Hash-Driven Router (حل مشكلة سهم الرجوع في المتصفح والهاتف جذرياً)
  const syncViewWithHash = () => {
    const rawHash = window.location.hash || '';
    const hash = rawHash.replace(/^#/, '');

    // 1. Admin Dashboard
    if (hash === 'admin') {
      setIsAdminDashboardOpen(true);
      setSelectedProduct(null);
      setIsCartOpen(false);
      setIsProfileOpen(false);
      setIsFavoritesOpen(false);
      setIsWarrantyOpen(false);
      setIsTrackingOpen(false);
      setIsCheckoutOpen(false);
      setIsAuthOpen(false);
      setIsInfoModalOpen(false);
      setIsBranchesOpen(false);
      setIsDeveloperModalOpen(false);
      return;
    } else {
      setIsAdminDashboardOpen(false);
    }

    // 2. Product Details (#product-xyz)
    if (hash.startsWith('product-')) {
      const prodId = hash.replace('product-', '');
      const matched = products.find(p => p.id === prodId);
      if (matched) {
        setSelectedProduct(matched);
      }
    } else {
      setSelectedProduct(null);
      setInitialSizeFromUrl(undefined);
    }

    // 3. Cart & Checkout
    setIsCartOpen(hash === 'cart');
    setIsCheckoutOpen(hash === 'checkout');

    // 4. Favorites
    setIsFavoritesOpen(hash === 'favorites');

    // 5. User Profile
    setIsProfileOpen(hash === 'profile');

    // 6. Warranty
    setIsWarrantyOpen(hash === 'warranty');

    // 7. Tracking
    setIsTrackingOpen(hash === 'tracking');

    // 8. Branches
    setIsBranchesOpen(hash === 'branches');

    // 9. Auth
    setIsAuthOpen(hash === 'auth');

    // 10. Info Pages (#info-privacy, #info-terms, #info-returns, #info-faq)
    if (hash.startsWith('info')) {
      const tabMatch = hash.replace('info-', '') as InfoTabType;
      if (['privacy', 'terms', 'returns', 'faq'].includes(tabMatch)) {
        setInfoModalTab(tabMatch);
      }
      setIsInfoModalOpen(true);
    } else {
      setIsInfoModalOpen(false);
    }

    // 11. Developer Modal
    setIsDeveloperModalOpen(hash === 'developer');

    // 12. Category Routing (#category-mattresses, #category-pillows, #category-bedding, #category-best-sellers)
    if (hash.startsWith('category-')) {
      const cat = hash.replace('category-', '');
      setSelectedCategory(cat);
      setCurrentPage(1);
    } else if (['mattresses', 'pillows', 'bedding', 'best-sellers'].includes(hash)) {
      setSelectedCategory(hash);
      setCurrentPage(1);
    } else if (!hash && !isAdminDashboardOpen) {
      setSelectedCategory('all');
    }
  };

  // Category navigation that pushes browser history
  const navigateCategory = (catId: string, kw?: string) => {
    if (kw) {
      setSearchQuery(kw);
    } else {
      setSearchQuery('');
    }
    if (catId === 'all' && !kw) {
      if (window.location.hash) {
        window.location.hash = '';
      } else {
        setSelectedCategory('all');
        setCurrentPage(1);
      }
    } else {
      window.location.hash = `category-${catId}`;
    }
    setCurrentPage(1);
    const catalogElement = document.getElementById('product-catalog-section');
    if (catalogElement) {
      catalogElement.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Open / Close Handlers (تعتمد كلياً على تغيير الـ Hash لإضافة سجل في تاريخ المتصفح)
  const openAdminDashboard = () => {
    window.location.hash = 'admin';
  };

  const closeAdminDashboard = () => {
    if (window.location.hash === '#admin') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openProductModal = (prod: Product, size?: string) => {
    if (size) setInitialSizeFromUrl(size);
    window.location.hash = `product-${prod.id}`;
  };

  const closeProductModal = () => {
    if (window.location.hash.startsWith('#product')) {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openProfileModal = () => {
    window.location.hash = 'profile';
  };

  const closeProfileModal = () => {
    if (window.location.hash === '#profile') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openCartModal = () => {
    window.location.hash = 'cart';
  };

  const closeCartModal = () => {
    if (window.location.hash === '#cart') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openFavoritesModal = () => {
    window.location.hash = 'favorites';
  };

  const closeFavoritesModal = () => {
    if (window.location.hash === '#favorites') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openWarrantyModal = (info?: any) => {
    if (info) setScannedWarrantyInfo(info);
    window.location.hash = 'warranty';
  };

  const closeWarrantyModal = () => {
    setScannedWarrantyInfo(null);
    if (window.location.hash === '#warranty') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openTrackingModal = (query?: string) => {
    if (query) setTrackingSearchQuery(query);
    window.location.hash = 'tracking';
  };

  const closeTrackingModal = () => {
    setTrackingSearchQuery('');
    if (window.location.hash === '#tracking') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openCheckoutModal = () => {
    window.location.hash = 'checkout';
  };

  const closeCheckoutModal = () => {
    if (window.location.hash === '#checkout') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openAuthModal = () => {
    window.location.hash = 'auth';
  };

  const closeAuthModal = () => {
    if (window.location.hash === '#auth') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openBranchesModal = () => {
    window.location.hash = 'branches';
  };

  const closeBranchesModal = () => {
    if (window.location.hash === '#branches') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openInfoModal = (tab: InfoTabType = 'privacy') => {
    window.location.hash = `info-${tab}`;
  };

  const closeInfoModal = () => {
    if (window.location.hash.startsWith('#info')) {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  const openDeveloperModal = () => {
    window.location.hash = 'developer';
  };

  const closeDeveloperModal = () => {
    if (window.location.hash === '#developer') {
      window.history.back();
    } else {
      window.location.hash = '';
    }
  };

  // Listen to both hashchange and popstate events
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('admin') === 'true' && window.location.hash !== '#admin') {
      window.location.hash = 'admin';
    }

    syncViewWithHash();

    window.addEventListener('hashchange', syncViewWithHash);
    window.addEventListener('popstate', syncViewWithHash);
    return () => {
      window.removeEventListener('hashchange', syncViewWithHash);
      window.removeEventListener('popstate', syncViewWithHash);
    };
  }, [products]);

  // Dismiss cart reminder if cart or checkout is opened
  useEffect(() => {
    if (isCartOpen || isCheckoutOpen) {
      setShowCartReminder(false);
    }
  }, [isCartOpen, isCheckoutOpen]);

  // Sync cart to localStorage
  const updateCartState = (newCart: CartItem[]) => {
    setCart(newCart);
    localStorage.setItem('morbido_cart', JSON.stringify(newCart));
  };

  // Sync favorites to localStorage
  const updateFavoritesState = (newFavs: Product[]) => {
    setFavorites(newFavs);
    localStorage.setItem('morbido_favs', JSON.stringify(newFavs));
  };

  // --- Show Toast Notification ---
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // --- Cart actions ---
  const handleAddToCart = (product: Product, quantity: number = 1, selectedSize?: string, customPrice?: number) => {
    let productToUse = { ...product };
    if (customPrice && customPrice > 0) {
      productToUse.price = customPrice;
    } else if (selectedSize) {
      const availSizes = getProductAvailableSizes(product);
      const sizeObj = availSizes.find(s => s.size === selectedSize);
      if (sizeObj) {
        productToUse.price = sizeObj.price;
        if (sizeObj.oldPrice) productToUse.oldPrice = sizeObj.oldPrice;
      }
    }

    const existingIndex = cart.findIndex(
      item => item.product.id === productToUse.id && item.selectedSize === selectedSize
    );
    let updatedCart = [...cart];
    if (existingIndex > -1) {
      updatedCart[existingIndex].quantity += quantity;
    } else {
      updatedCart.push({ product: productToUse, quantity, selectedSize });
    }
    updateCartState(updatedCart);
    const sizeNote = selectedSize ? ` (مقاس: ${selectedSize})` : '';
    triggerToast(`تمت إضافة ${quantity} من "${product.name}"${sizeNote} إلى السلة.`);
    openCartModal();
  };

  const handleAddMultipleToCart = (items: { product: Product; quantity: number; selectedSize?: string; customPrice?: number }[]) => {
    if (!items || items.length === 0) return;
    let updatedCart = [...cart];
    let totalQtyAdded = 0;

    for (const it of items) {
      if (it.quantity <= 0) continue;
      let productToUse = { ...it.product };
      if (it.customPrice && it.customPrice > 0) {
        productToUse.price = it.customPrice;
      } else if (it.selectedSize) {
        const availSizes = getProductAvailableSizes(it.product);
        const sizeObj = availSizes.find(s => s.size === it.selectedSize);
        if (sizeObj) {
          productToUse.price = sizeObj.price;
          if (sizeObj.oldPrice) productToUse.oldPrice = sizeObj.oldPrice;
        }
      }

      const existingIndex = updatedCart.findIndex(
        cartItem => cartItem.product.id === productToUse.id && cartItem.selectedSize === it.selectedSize
      );

      if (existingIndex > -1) {
        updatedCart[existingIndex].quantity += it.quantity;
      } else {
        updatedCart.push({ product: productToUse, quantity: it.quantity, selectedSize: it.selectedSize });
      }
      totalQtyAdded += it.quantity;
    }

    updateCartState(updatedCart);
    triggerToast(`تمت إضافة ${totalQtyAdded} قطع بمقاسات مختلفة إلى السلة بنجاح.`);
    openCartModal();
  };

  const handleUpdateCartQuantity = (productId: string, quantity: number, selectedSize?: string) => {
    const updatedCart = cart.map(item =>
      (item.product.id === productId && item.selectedSize === selectedSize)
        ? { ...item, quantity }
        : item
    );
    updateCartState(updatedCart);
  };

  const handleRemoveCartItem = (productId: string, selectedSize?: string) => {
    const updatedCart = cart.filter(
      item => !(item.product.id === productId && item.selectedSize === selectedSize)
    );
    updateCartState(updatedCart);
    triggerToast('تمت إزالة المنتج من السلة.');
  };

  // --- Favorites Actions ---
  const handleToggleFavorite = (product: Product) => {
    const isFav = favorites.some(item => item.id === product.id);
    let updatedFavs = [];
    if (isFav) {
      updatedFavs = favorites.filter(item => item.id !== product.id);
      triggerToast('تمت إزالة المنتج من المفضلة.');
    } else {
      updatedFavs = [...favorites, product];
      triggerToast('تمت إضافة المنتج إلى المفضلة.');
    }
    updateFavoritesState(updatedFavs);
  };

  // --- Filtering and Sorting logic ---
  // Helper function to normalize Arabic text for smart search (handles common spelling variations)
  const normalizeArabic = (text: string): string => {
    if (!text) return '';
    return text
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[\u064B-\u0652]/g, '') // Remove diacritics
      .trim();
  };

  const filteredProducts = products.filter(product => {
    const isSearchActive = !!searchQuery.trim();

    // Category match: if search is active, we bypass category restrictions so users can search across the entire store
    const categoryMatch = isSearchActive
      || selectedCategory === 'all'
      || (selectedCategory === 'best-sellers' && product.rating && product.rating >= 4.8)
      || product.category === selectedCategory;

    if (!isSearchActive) {
      return categoryMatch;
    }

    // Smart Arabic search match with multi-word support
    const normalizedQuery = normalizeArabic(searchQuery);
    const queryWords = normalizedQuery.split(/\s+/).filter(Boolean);

    // All words in the query must match at least one field of the product
    const searchMatch = queryWords.every(word => {
      // 1. Check Product Name
      if (normalizeArabic(product.name).includes(word)) return true;

      // 2. Check Product Description
      if (normalizeArabic(product.description || '').includes(word)) return true;

      // 3. Check Product Tag
      if (normalizeArabic(product.tag || '').includes(word)) return true;

      // 4. Check Product Category Arabic keywords
      let categoryArabicNames: string[] = [];
      if (product.category === 'mattresses') {
        categoryArabicNames = ['مرتبه', 'مرتبة', 'مراتب', 'سوسه', 'سوست', 'شاسيه'];
      } else if (product.category === 'pillows') {
        categoryArabicNames = ['مخده', 'مخدة', 'مخدات', 'وساده', 'وسادة', 'وسائد', 'خداديه', 'خدادية'];
      } else if (product.category === 'bedding') {
        categoryArabicNames = ['لحاف', 'لحف', 'ملايه', 'ملاية', 'ملايات', 'طقم ملاية', 'مفرش', 'مفارش', 'مفروشات'];
      }
      const categoryMatchInArabic = categoryArabicNames.some(name =>
        normalizeArabic(name).includes(word)
      );
      if (categoryMatchInArabic) return true;

      // 5. Check Specs
      const specsMatch = product.specs ? Object.entries(product.specs).some(([key, val]) =>
        normalizeArabic(key).includes(word) || normalizeArabic(String(val)).includes(word)
      ) : false;
      if (specsMatch) return true;

      return false;
    });

    return categoryMatch && searchMatch;
  });

  // Sorting
  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortOption === 'السعر: من الأقل للأعلى') {
      return a.price - b.price;
    }
    if (sortOption === 'السعر: من الأعلى للأقل') {
      return b.price - a.price;
    }
    if (sortOption === 'الأكثر تقييماً') {
      return (b.rating || 0) - (a.rating || 0);
    }
    // Default or "الأحدث"
    return a.id.localeCompare(b.id);
  });

  // Pagination (assuming 6 products per page to demonstrate full functionality)
  const itemsPerPage = 6;
  const totalPages = Math.ceil(sortedProducts.length / itemsPerPage) || 1;
  const paginatedProducts = sortedProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handlePageChange = (pageNum: number) => {
    setCurrentPage(pageNum);
    const catalogElement = document.getElementById('product-catalog');
    if (catalogElement) {
      catalogElement.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleStartCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const handleOrderSuccess = (order: Order) => {
    triggerToast(`شكراً لك! تم تسجيل طلبك ${order.id} بنجاح.`);
  };

  const handleAuthSuccess = (user: AppUser) => {
    setCurrentUser(user);
    triggerToast(`مرحباً بك، ${user.name}! تم تسجيل الدخول بنجاح.`);
  };

  const handleLogout = async () => {
    await signOutUser();
    setCurrentUser(null);
    triggerToast('تم تسجيل الخروج بنجاح. نتمنى رؤيتك قريباً!');
  };

  const getHomepageSectionsOrder = (): string[] => {
    if (sitePhrases?.homepage_section_order) {
      try {
        const parsed = JSON.parse(sitePhrases.homepage_section_order);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        // fallback
      }
    }
    return ['hero', 'categories', 'quiz', 'catalog', 'reviews', 'iso_banner'];
  };

  const renderHomepageSection = (secId: string) => {
    switch (secId) {
      case 'hero':
        return (
          <React.Fragment key="sec-hero">
            <HeroSlider
              onNavigateCategory={(cat) => navigateCategory(cat)}
              onOpenWarranty={() => openWarrantyModal()}
              onActivatePromo={() => {
                navigateCategory('all');
                triggerToast('تم تفعيل عرض العروسة الفاخر! الخصم مطبق تلقائياً في السلة.');
              }}
              sitePhrases={sitePhrases}
            />
          </React.Fragment>
        );
      case 'categories':
        return (
          <React.Fragment key="sec-categories">
            <CategoriesGrid
              selectedCategory={selectedCategory}
              sitePhrases={sitePhrases}
              onSelectCategory={(catId, kw) => navigateCategory(catId, kw)}
            />
          </React.Fragment>
        );
      case 'quiz':
        return (
          <React.Fragment key="sec-quiz">
            <SleepQuiz
              onAddToCart={handleAddToCart}
              onOpenDetails={(p) => openProductModal(p)}
              products={products}
            />
          </React.Fragment>
        );
      case 'reviews':
        return (
          <div key="sec-reviews" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
            <CustomerReviews
              reviews={reviews.length > 0 ? reviews : INITIAL_REVIEWS}
              onAddReview={handleUpdateReviews}
            />
          </div>
        );

      case 'iso_banner':
        return (
          <React.Fragment key="sec-iso">
            <ISOBanner
              onOpenWarranty={() => openWarrantyModal()}
              sitePhrases={sitePhrases}
            />
          </React.Fragment>
        );
      default:
        return null;
    }
  };

  const homepageOrder = getHomepageSectionsOrder();
  const isHomepage = selectedCategory === 'all' && !searchQuery.trim();
  const catalogIdx = homepageOrder.indexOf('catalog');
  const sectionsBeforeCatalog = isHomepage && catalogIdx !== -1 ? homepageOrder.slice(0, catalogIdx) : (isHomepage ? homepageOrder : []);
  const sectionsAfterCatalog = isHomepage && catalogIdx !== -1 ? homepageOrder.slice(catalogIdx + 1) : [];

  // Dedicated Full Standalone Page View for Admin Dashboard (صفحة كاملة مستقلة)
  if (isAdminDashboardOpen) {
    const handleUpdateProductsAll = (newProds: Product[]) => {
      setProducts(newProds);
      const updatedMeta = saveProductsToCache(newProds);
      setCacheMetadata(updatedMeta);
      syncProductsToSupabase(newProds);
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const bc = new BroadcastChannel('morbido_store_sync');
          bc.postMessage({ type: 'PRODUCTS_UPDATED', products: newProds });
          bc.close();
        } catch (e) { }
      }
    };

    const handleResetCacheAll = () => {
      const { products: resetProds, metadata } = forceResetCache();
      setProducts(resetProds);
      setCacheMetadata(metadata);
      syncProductsToSupabase(resetProds);
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const bc = new BroadcastChannel('morbido_store_sync');
          bc.postMessage({ type: 'PRODUCTS_UPDATED', products: resetProds });
          bc.close();
        } catch (e) { }
      }
      triggerToast('تمت إعادة تهيئة ومزامنة الذاكرة المؤقتة لمنتجات المتجر بنجاح!');
    };

    const handleUpdatePhrasesAll = (newPhrases: Record<string, string>) => {
      setSitePhrases(newPhrases);
      localStorage.setItem('morbido_site_phrases', JSON.stringify(newPhrases));
      syncSitePhrasesToSupabase(newPhrases);
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const bc = new BroadcastChannel('morbido_store_sync');
          bc.postMessage({ type: 'PHRASES_UPDATED', phrases: newPhrases });
          bc.close();
        } catch (e) { }
      }
    };

    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 bg-charcoal text-white px-5 py-3 rounded-xl shadow-2xl z-[99999] flex items-center gap-2 animate-bounce border-l-4 border-primary text-xs sm:text-sm font-sans">
            <Check className="w-4 h-4 text-primary shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <AdminDashboardModal
          isOpen={isAdminDashboardOpen}
          onClose={closeAdminDashboard}
          products={products}
          onUpdateProducts={handleUpdateProductsAll}
          cacheMetadata={cacheMetadata}
          onForceResetCache={handleResetCacheAll}
          triggerToast={triggerToast}
          sitePhrases={sitePhrases}
          onUpdatePhrases={handleUpdatePhrasesAll}
          currentUser={currentUser}
          reviews={reviews}
          onUpdateReviews={handleUpdateReviews}
          coupons={coupons}
          onUpdateCoupons={handleUpdateCoupons}
          shippingConfig={shippingConfig}
          onUpdateShippingConfig={handleUpdateShippingConfig}
          customSizeConfig={customSizeConfig}
          onUpdateCustomSizeConfig={handleUpdateCustomSizeConfig}
        />
      </div>
    );
  }

  // Alternate Storefront Theme View (e.g. GFCGH Luxury)
  if (activeTheme.id !== DEFAULT_THEME_ID) {
    return (
      <div className="min-h-screen relative">
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-6 bg-charcoal text-white px-5 py-3 rounded-xl shadow-2xl z-[99999] flex items-center gap-2 border-l-4 border-primary text-xs sm:text-sm font-sans">
            <Check className="w-4 h-4 text-primary shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <React.Suspense
          fallback={
            <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F8FC] text-[#073B65] gap-3 font-sans" dir="rtl">
              <div className="w-10 h-10 border-4 border-[#073B65]/20 border-t-[#073B65] rounded-full animate-spin" />
              <p className="text-sm font-bold">جاري تحميل التصميم {activeTheme.nameAr}...</p>
            </div>
          }
        >
          {activeTheme.id === 'gfcgh-luxury' && (
            <LazyGfcghLuxuryApp
              storeProducts={products}
              storeReviews={reviews}
              storeCoupons={coupons}
              storeShippingConfig={shippingConfig}
              storeSitePhrases={sitePhrases}
              currentUser={currentUser}
              onAuthSuccess={handleAuthSuccess}
              onLogout={handleLogout}
              onOpenAdmin={openAdminDashboard}
              onOpenWarranty={() => openWarrantyModal()}
              onOpenTracking={(q?: string) => openTrackingModal(q)}
              onOrderCreated={handleOrderSuccess}
            />
          )}
        </React.Suspense>

        {/* Primary Template Services: Warranty Activation & Order Tracking */}
        {isWarrantyOpen && (
          <WarrantyModal
            prefilledInfo={scannedWarrantyInfo}
            currentUser={currentUser}
            onClose={closeWarrantyModal}
          />
        )}

        <OrderTrackingModal
          isOpen={isTrackingOpen}
          onClose={closeTrackingModal}
          initialQuery={trackingSearchQuery}
          onOpenWarranty={() => openWarrantyModal()}
        />

        {/* Primary AI Agent Chatbot */}
        <AIChatbot />

        {/* Floating Admin Quick-Access Button to always allow switching/managing themes */}
        {(currentUser?.isAdmin || currentUser?.isDesigner || currentUser?.role === 'admin' || currentUser?.role === 'designer') && (
          <button
            type="button"
            onClick={openAdminDashboard}
            className="fixed bottom-5 right-5 z-[9998] bg-[#073B65] hover:bg-[#004D95] text-white px-4 py-2.5 rounded-full shadow-2xl border border-white/20 flex items-center gap-2 text-xs font-extrabold cursor-pointer transition-transform hover:scale-105"
            title="فتح لوحة التحكم وتبديل التصميم"
          >
            <Settings className="w-4 h-4 text-amber-300" />
            <span>لوحة التحكم / تغيير التصميم</span>
          </button>
        )}

        <AuthModal
          isOpen={isAuthOpen}
          onClose={closeAuthModal}
          onAuthSuccess={handleAuthSuccess}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#1A1C1C] flex flex-col font-sans selection:bg-primary/20 selection:text-primary pb-16 md:pb-0">

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-6 right-6 bg-charcoal text-white px-5 py-3 rounded-xl shadow-2xl z-50 flex items-center gap-2 animate-bounce border-l-4 border-primary text-xs sm:text-sm">
          <Check className="w-4 h-4 text-primary shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Primary Navigation Header */}
      <Header
        currentCategory={selectedCategory}
        setCategory={(cat) => navigateCategory(cat)}
        searchQuery={searchQuery}
        setSearchQuery={(q) => { setSearchQuery(q); setCurrentPage(1); }}
        cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
        openCart={openCartModal}
        openFavorites={openFavoritesModal}
        favoritesCount={favorites.length}
        openWarranty={() => openWarrantyModal()}
        openTracking={() => openTrackingModal()}
        openBranches={openBranchesModal}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenAuth={openAuthModal}
        onOpenAdmin={openAdminDashboard}
        onOpenProfile={openProfileModal}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        sitePhrases={sitePhrases}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex-grow space-y-10">

        {/* Dynamic Homepage Sections (Before Catalog) */}
        {sectionsBeforeCatalog.map(secId => renderHomepageSection(secId))}

        {/* Breadcrumbs & Catalog Title Block */}
        <div className="mb-10 text-right scroll-mt-28" id="product-catalog-section">
          <div className="flex items-center gap-1 text-muted-gray text-xs sm:text-sm mb-3">
            <button
              onClick={() => navigateCategory('all')}
              className="hover:text-primary transition-colors font-bold cursor-pointer flex items-center gap-1 text-[#004D95]"
            >
              <span>🏠 الصفحة الرئيسية</span>
            </button>
            <ChevronLeft className="w-4 h-4 text-gray-300" />
            <span className="text-primary font-bold">
              {CATEGORIES.find(c => c.id === selectedCategory)?.name || 'الرئيسية'}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-charcoal tracking-tight mb-3">
            {selectedCategory === 'all'
              ? (sitePhrases?.catalog_title_all || 'الصفحة الرئيسية ومستلزمات النوم الفاخرة من موربيدو')
              : selectedCategory === 'pillows'
                ? (sitePhrases?.catalog_title_pillows || 'مخدات ومفروشات فندقية')
                : selectedCategory === 'mattresses'
                  ? (sitePhrases?.catalog_title_mattresses || 'مراتب طبية وسوست منفصلة')
                  : selectedCategory === 'bedding'
                    ? (sitePhrases?.catalog_title_bedding || 'لحف ومفروشات دافئة')
                    : (sitePhrases?.catalog_title_other || 'مستلزمات ومفروشات موربيدو')}
          </h1>
          <p className="text-[#5f5e5e] text-sm sm:text-base max-w-3xl leading-relaxed">
            {selectedCategory === 'all'
              ? (sitePhrases?.catalog_desc_all || 'مرحباً بكم في الموقع الرسمي لشركة موربيدو. تصفح مجموعتنا الطبية والفاخرة من المراتب، المخدات، واللحف المصممة هندسياً لتوفر لك تجربة نوم عميقة كالفنادق العالمية.')
              : (sitePhrases?.catalog_desc_pillows_bedding || 'اكتشف مجموعتنا الطبية والفاخرة من المخدات واللحف والوسائد المصممة هندسياً لتوفر لك تجربة نوم هادئة ومريحة كالفنادق العالمية الكبرى.')}
          </p>
        </div>

        {/* 2-Column Responsive Layout (Sidebar on the right for elegant Arabic context) */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8" id="product-catalog">

          {/* Main Grid left part (takes 3 of 4 columns) */}
          <div className="lg:col-span-3 space-y-6 order-2 lg:order-1">

            {/* Catalog header with sort and mobile triggers */}
            <div className="flex flex-col sm:flex-row justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-border-light gap-4">

              {/* Display visible products count and Return to Home button */}
              <div className="text-right w-full sm:w-auto flex flex-wrap items-center justify-between sm:justify-start gap-3">
                <p className="text-muted-gray text-xs sm:text-sm font-medium">
                  تم العثور على <strong className="text-primary">{sortedProducts.length}</strong> منتجاً فاخراً
                  {searchQuery && ` لـ "${searchQuery}"`}
                </p>

                {(selectedCategory !== 'all' || searchQuery !== '') && (
                  <button
                    type="button"
                    onClick={() => navigateCategory('all')}
                    className="bg-[#004D95] hover:bg-[#003C75] text-white text-xs font-bold px-3 py-1.5 rounded-xl transition-all shadow-sm flex items-center gap-1 cursor-pointer active:scale-95"
                  >
                    <span>🏠 العودة للرئيسية وإظهار كل المنتجات</span>
                  </button>
                )}
              </div>

              {/* Sorting options */}
              <div className="flex items-center gap-2 justify-end w-full sm:w-auto">
                <span className="text-muted-gray text-xs sm:text-sm font-medium shrink-0">ترتيب المنتجات:</span>
                <select
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                  className="bg-gray-50 border border-border-light text-primary text-xs sm:text-sm font-bold rounded-lg px-3 py-1.5 focus:ring-1 focus:ring-primary focus:outline-none cursor-pointer text-right"
                >
                  <option value="الأحدث">الأحدث والأكثر رواجاً</option>
                  <option value="السعر: من الأقل للأعلى">السعر: من الأقل للأعلى</option>
                  <option value="السعر: من الأعلى للأقل">السعر: من الأعلى للأقل</option>
                  <option value="الأكثر تقييماً">الأعلى تقييماً وتقييمات العملاء</option>
                </select>
              </div>

            </div>

            {/* Product Cards Grid */}
            {paginatedProducts.length === 0 ? (
              <div className="bg-white border border-border-light rounded-2xl p-12 text-center space-y-4">
                <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto text-muted-gray">
                  <Bed className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-bold text-charcoal">لا توجد منتجات مطابقة للبحث</h3>
                <p className="text-muted-gray text-sm max-w-sm mx-auto">
                  يرجى تجربة كلمات بحثية مختلفة أو اختيار قسم آخر من شريط التنقل لعرض المنتجات المتاحة حالياً.
                </p>
                <button
                  onClick={() => navigateCategory('all')}
                  className="bg-primary text-white font-bold text-sm px-6 py-2.5 rounded-lg hover:bg-primary-hover transition-colors"
                >
                  إعادة تهيئة الفلتر
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                {paginatedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={(p) => handleAddToCart(p, 1)}
                    onOpenDetails={(p) => openProductModal(p)}
                    isFavorite={favorites.some(fav => fav.id === product.id)}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-1.5 py-6 sm:py-8">
                <button
                  onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="w-10 h-10 flex items-center justify-center rounded-lg border border-border-light bg-white text-muted-gray hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border-light disabled:hover:text-muted-gray transition-all cursor-pointer"
                  title="السابق"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => handlePageChange(i + 1)}
                    className={`w-10 h-10 flex items-center justify-center rounded-lg font-bold text-xs sm:text-sm transition-all cursor-pointer ${currentPage === i + 1
                      ? 'bg-primary text-white shadow-md'
                      : 'bg-white border border-border-light text-muted-gray hover:border-primary hover:text-primary'
                      }`}
                  >
                    {(i + 1).toLocaleString('ar-EG')}
                  </button>
                ))}

                <button
                  onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="w-10 h-10 flex items-center justify-center rounded-lg border border-border-light bg-white text-muted-gray hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border-light disabled:hover:text-muted-gray transition-all cursor-pointer"
                  title="التالي"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>
            )}

          </div>

          {/* Sidebar right column (takes 1 of 4 columns) */}
          <aside className="lg:col-span-1 space-y-6 order-1 lg:order-2">

            {/* Sidebar Card 1: Browse Categories */}
            <div className="bg-white rounded-xl shadow-sm p-5 border border-border-light text-right">
              <h3 className="font-bold text-base text-charcoal mb-4 border-b border-border-light pb-3">
                تصفح أقسامنا الفاخرة
              </h3>
              <ul className="space-y-2">
                <li>
                  <button
                    onClick={() => navigateCategory('best-sellers')}
                    className={`w-full flex items-center justify-between p-2.5 rounded-lg transition-all text-sm cursor-pointer ${selectedCategory === 'best-sellers'
                      ? 'bg-primary text-white font-bold'
                      : 'text-secondary hover:bg-gray-50'
                      }`}
                  >
                    <TrendingUp className="w-4 h-4" />
                    <span>الأكثر مبيعاً ورواجاً</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => navigateCategory('pillows')}
                    className={`w-full flex items-center justify-between p-2.5 rounded-lg transition-all text-sm cursor-pointer ${selectedCategory === 'pillows'
                      ? 'bg-primary text-white font-bold'
                      : 'text-secondary hover:bg-gray-50'
                      }`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>المخدات الطبية والفندقية</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => navigateCategory('bedding')}
                    className={`w-full flex items-center justify-between p-2.5 rounded-lg transition-all text-sm cursor-pointer ${selectedCategory === 'bedding'
                      ? 'bg-primary text-white font-bold'
                      : 'text-secondary hover:bg-gray-50'
                      }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>المفروشات والألحفة الفاخرة</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => navigateCategory('mattresses')}
                    className={`w-full flex items-center justify-between p-2.5 rounded-lg transition-all text-sm cursor-pointer ${selectedCategory === 'mattresses'
                      ? 'bg-primary text-white font-bold'
                      : 'text-secondary hover:bg-gray-50'
                      }`}
                  >
                    <Bed className="w-4 h-4" />
                    <span>المراتب الطبية والسوست</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Sidebar Card 2: Price Filter */}
            <div className="bg-white rounded-xl shadow-sm p-5 border border-border-light text-right">
              <h3 className="font-bold text-base text-charcoal mb-4 border-b border-border-light pb-3">
                تصفية حسب نطاق السعر
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center text-xs font-mono text-muted-gray">
                  <span>{minPrice.toLocaleString('ar-EG')} ج.م</span>
                  <span>{maxPrice.toLocaleString('ar-EG')} ج.م</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={absoluteMaxPrice}
                  step="100"
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary"
                />
                <p className="text-xs text-muted-gray text-center font-bold">
                  الحد الأقصى الحالي: <span className="text-primary font-mono">{maxPrice.toLocaleString('ar-EG')}</span> ج.م
                </p>
              </div>
            </div>

            {/* Customer Helpline Fast reassurance block */}
            <div className="bg-gradient-to-br from-[#1a1c1c] to-primary p-5 rounded-2xl text-white text-right space-y-4">
              <div className="flex items-center gap-2 justify-end">
                <span className="font-bold text-sm">مستعدون لخدمتكم دائماً</span>
                <Info className="w-5 h-5 text-primary-light" />
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">
                هل تحتاج إلى مساعدة لتحديد مقاس المرتبة أو اختيار نوع المخدة الطبية الملائمة لرقبتك؟ اتصل بطلب المشورة المجانية.
              </p>
              <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-3">
                <div className="text-right">
                  <a href="tel:01034462884" className="text-base font-black text-primary-light hover:underline block">01034462884</a>
                  <p className="text-[9px] text-gray-400">تواصل معنا هاتفياً أو عبر الواتساب</p>
                </div>
                <Phone className="w-4 h-4 text-primary-light" />
              </div>
            </div>

          </aside>

        </div>

      </main>

      {/* Dynamic Homepage Sections (After Catalog) */}
      {sectionsAfterCatalog.map(secId => renderHomepageSection(secId))}

      {/* Trust Badges Reassurance Section */}
      <section className="bg-white border-y border-border-light py-12 text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">

            {/* Badge 1 */}
            <div className="space-y-3 group text-center flex flex-col items-center">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                <Truck className="w-8 h-8 text-primary" strokeWidth={2.5} />
              </div>
              <h4 className="font-extrabold text-charcoal text-base">شحن مجاني وسريع</h4>
              <p className="text-muted-gray text-xs sm:text-sm max-w-xs px-4">
                توصيل مجاني بالكامل لكل طلباتك التي تتجاوز قيمتها ٢٠٠٠ جنيه مصري.
              </p>
            </div>

            {/* Badge 2 */}
            <div className="space-y-3 group text-center flex flex-col items-center">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                <ShieldCheck className="w-8 h-8 text-primary" strokeWidth={2.5} />
              </div>
              <h4 className="font-extrabold text-charcoal text-base">ضمان استرجاع الأموال</h4>
              <p className="text-muted-gray text-xs sm:text-sm max-w-xs px-4">
                نضمن جودة منتجاتنا مع كفالة حق الاسترجاع الكامل في حالة وجود أي تلف أو عيب صناعي.
              </p>
            </div>

            {/* Badge 3 */}
            <div className="space-y-3 group text-center flex flex-col items-center">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                <Headset className="w-8 h-8 text-primary" strokeWidth={2.5} />
              </div>
              <h4 className="font-extrabold text-charcoal text-base">خدمة عملاء فائقة الدعم</h4>
              <p className="text-muted-gray text-xs sm:text-sm max-w-xs px-4">
                مندوبينا متواجدين دائماً للتواصل معكم والإجابة على أي استفسارات أو طلبات صيانة.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* Footer */}
      <Footer
        onCategoryChange={(cat) => navigateCategory(cat)}
        onOpenWarranty={() => openWarrantyModal()}
        onOpenTracking={() => openTrackingModal()}
        onOpenInfoTab={(tab) => openInfoModal(tab)}
        sitePhrases={sitePhrases}
      />

      {/* --- Overlay Modals & Drawers with Browser Back Button Support --- */}

      {/* 1. Product Details Specifications Modal */}
      {selectedProduct && (
        <ProductDetailsModal
          product={products.find(p => p.id === selectedProduct.id) || selectedProduct}
          onClose={closeProductModal}
          onAddToCart={handleAddToCart}
          onAddMultipleToCart={handleAddMultipleToCart}
          initialSize={initialSizeFromUrl}
          customSizeConfig={customSizeConfig}
          currentUser={currentUser}
        />
      )}

      {/* 2. Side Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={closeCartModal}
        cartItems={cart}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onStartCheckout={() => {
          openCheckoutModal();
        }}
        shippingConfig={shippingConfig}
      />

      {/* 3. Electronic Warranty Activation Modal */}
      {isWarrantyOpen && (
        <WarrantyModal
          prefilledInfo={scannedWarrantyInfo}
          currentUser={currentUser}
          onClose={closeWarrantyModal}
        />
      )}

      {/* 4. Checkout Order Modal */}
      {isCheckoutOpen && (
        <OrderConfirmationModal
          cartItems={cart}
          onClose={closeCheckoutModal}
          onOrderSuccess={handleOrderSuccess}
          onClearCart={() => updateCartState([])}
          onAddReview={(newReview) => {
            const addedReview = {
              id: String(Date.now()),
              name: newReview.name,
              location: newReview.location || 'مشتري معتمد',
              productName: newReview.productName,
              rating: newReview.rating,
              date: 'اليوم',
              comment: newReview.comment,
              verified: true
            };
            handleUpdateReviews([addedReview, ...reviews]);
          }}
          currentUser={currentUser}
          coupons={coupons}
          onOpenWarranty={(info) => openWarrantyModal(info)}
          shippingConfig={shippingConfig}
        />
      )}

      {/* 4.5 Order Tracking Modal (تتبع حالة الطلب للعميل المسجل وغير المسجل) */}
      <OrderTrackingModal
        isOpen={isTrackingOpen}
        onClose={closeTrackingModal}
        initialQuery={trackingSearchQuery}
        onOpenWarranty={() => openWarrantyModal()}
      />

      {/* 5. Our Store Branches Modal (فروعنا) */}
      {isBranchesOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 text-right">
            <div className="p-4 sm:p-5 border-b border-border-light flex justify-between items-center bg-gray-50">
              <h2 className="text-lg font-bold text-charcoal flex items-center gap-2 justify-end">
                <MapPin className="w-5 h-5 text-primary shrink-0" />
                <span>عناوين فروع ومراكز توزيع موربيدو</span>
              </h2>
              <button
                onClick={closeBranchesModal}
                className="p-1 rounded-full hover:bg-gray-200 text-gray-500 cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {/* Google Maps Banner Button */}
              <a
                href="https://maps.app.goo.gl/agdBHUrr38R198EA8"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#004D95] hover:bg-[#003A70] text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2.5 transition-all shadow-md hover:shadow-lg active:scale-98 cursor-pointer text-xs sm:text-sm"
              >
                <MapPin className="w-5 h-5 text-[#49B2A4] animate-bounce shrink-0" />
                <span>فتح موقع الفرع والمعرض على خرائط جوجل (Google Maps)</span>
              </a>

              {/* Branch 1 */}
              <div className="border-b border-border-light pb-4 text-xs sm:text-sm">
                <h4 className="font-bold text-primary mb-1">المصنع والمنطقة الصناعية (الدقهلية)</h4>
                <p className="text-[#5f5e5e] mb-1">جمصة - المنطقة الصناعية - المرحلة الثانية بلوك 35 د و 36 د</p>
                <p className="text-[11px] text-muted-gray flex items-center gap-1 justify-end">
                  <span>من الساعة ٩ صباحاً وحتى ٥ مساءً</span>
                  <Clock className="w-3.5 h-3.5 text-primary" />
                </p>
              </div>

              {/* Branch 2 */}
              <div className="border-b border-border-light pb-4 text-xs sm:text-sm">
                <h4 className="font-bold text-primary mb-1">فرع القاهرة الرئيسي (المعرض والمبيعات)</h4>
                <p className="text-[#5f5e5e] mb-1">مدينة نصر - طريق النصر - بجوار مول سيتي ستارز الشهير</p>
                <p className="text-[11px] text-muted-gray flex items-center gap-1 justify-end">
                  <span>من الساعة ١٠ صباحاً وحتى ١٠ مساءً طوال الأسبوع</span>
                  <Clock className="w-3.5 h-3.5 text-primary" />
                </p>
              </div>

              {/* Branch 3 */}
              <div className="pb-2 text-xs sm:text-sm">
                <h4 className="font-bold text-primary mb-1">موزعينا المعتمدين بجمهورية مصر العربية</h4>
                <p className="text-[#5f5e5e] mb-2">تتوفر منتجاتنا الفاخرة لدى أكثر من ١٥٠ معرضاً معتمداً في جميع المحافظات (القاهرة، الدلتا، الصعيد، الإسكندرية).</p>
                <div className="bg-primary/10 p-3 rounded-xl border border-primary/20 text-xs text-primary leading-relaxed font-bold">
                  تواصل معنا عبر رقم الهاتف والواتساب الموحد <a href="tel:01034462884" className="underline text-charcoal font-black dir-ltr dir-left dir-auto">01034462884</a> لمعرفة أقرب معرض أو موزع معتمد بجوار منزلك وسيقوم المندوب بالتوجيه فوراً.
                </div>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-border-light flex justify-end">
              <button
                onClick={closeBranchesModal}
                className="bg-primary text-white font-bold text-sm px-6 py-2 rounded-lg cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Auth Modal (تسجيل الدخول / إنشاء حساب) */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={closeAuthModal}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* 7. Help & Policy Info Pages Modal */}
      {isInfoModalOpen && (
        <InfoPagesModal
          initialTab={infoModalTab}
          onClose={closeInfoModal}
          onOpenWarranty={() => openWarrantyModal()}
        />
      )}

      {/* 8. Developer Profile Modal (ياسين صبري العوامي) */}
      {isDeveloperModalOpen && (
        <DeveloperModal
          onClose={closeDeveloperModal}
        />
      )}

      {/* User Profile & Order History Modal */}
      {isProfileOpen && currentUser && (
        <UserProfileModal
          isOpen={isProfileOpen}
          onClose={closeProfileModal}
          currentUser={currentUser}
          onUpdateUser={(updatedUser) => {
            setCurrentUser(updatedUser);
            triggerToast('تم تحديث بيانات ملفك الشخصي بنجاح!');
          }}
          onLogout={handleLogout}
          onOpenWarranty={(info) => {
            if (info) setScannedWarrantyInfo(info);
            setIsWarrantyOpen(true);
          }}
        />
      )}

      {/* 8. Favorites Drawer */}
      <FavoritesDrawer
        isOpen={isFavoritesOpen}
        onClose={closeFavoritesModal}
        favorites={favorites}
        onRemoveFavorite={(product) => handleToggleFavorite(product)}
        onClearAllFavorites={() => setFavorites([])}
        onAddToCart={(product) => handleAddToCart(product, 1)}
        onAddAllToCart={() => {
          favorites.forEach(p => handleAddToCart(p, 1));
          setFavorites([]);
          closeFavoritesModal();
          triggerToast('🎉 تمت إضافة جميع منتجاتك المفضلة إلى سلة الشراء بنجاح!');
        }}
        onOpenProductDetails={(product) => openProductModal(product)}
      />

      {/* 9. AI Chatbot Widget */}
      {!isAdminDashboardOpen && !isProfileOpen && !isAuthOpen && !mobileMenuOpen && (
        <AIChatbot
          favorites={favorites}
          onOpenFavorites={openFavoritesModal}
          onAddToCart={(p) => handleAddToCart(p, 1)}
          products={products}
        />
      )}

      {/* 9. Welcoming Cart Reminder Popup */}
      {showCartReminder && cart.length > 0 && (
        <div className="fixed bottom-24 md:bottom-6 left-6 z-40 max-w-sm w-[calc(100vw-3rem)] bg-white rounded-2xl border border-primary/20 shadow-[0_20px_50px_rgba(0,0,0,0.15)] p-5 text-right flex flex-col gap-3.5 animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div className="flex items-start justify-between gap-3 flex-row-reverse">
            <button
              onClick={() => setShowCartReminder(false)}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg hover:bg-gray-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 flex-row-reverse">
              <div className="w-10 h-10 rounded-xl bg-[#49B2A4]/10 text-[#49B2A4] flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm sm:text-base text-charcoal">مرحباً بعودتك! 👋</h4>
                <p className="text-xs text-[#49B2A4] font-medium mt-0.5">لقد حفظنا منتجاتك المفضلة بالسلة</p>
              </div>
            </div>
          </div>

          <p className="text-xs text-gray-600 leading-relaxed">
            لاحظنا وجود منتجات فاخرة تركتها بانتظارك في عربة تسوقك. سارع بإكمال طلبك الآن لتنعم بتجربة نوم فندقية مثالية من موربيدو!
          </p>

          {/* Cart items list mini preview */}
          <div className="bg-gray-50 rounded-xl p-2.5 max-h-36 overflow-y-auto space-y-2 border border-gray-100 flex flex-col">
            {cart.slice(0, 2).map((item) => (
              <div key={item.product.id} className="flex items-center justify-between gap-2 text-xs flex-row-reverse text-right">
                <div className="flex items-center gap-2 flex-row-reverse">
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="w-8 h-8 rounded-lg object-cover border border-gray-200"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-right">
                    <span className="font-bold text-gray-800 line-clamp-1 text-[11px]">{item.product.name}</span>
                    <span className="text-[10px] text-muted-gray">الكمية: {item.quantity}</span>
                  </div>
                </div>
                <span className="font-mono text-primary font-bold text-[11px] shrink-0">{(item.product.price * item.quantity).toLocaleString('ar-EG')} ج.م</span>
              </div>
            ))}
            {cart.length > 2 && (
              <p className="text-[10px] text-center text-muted-gray font-bold pt-1 border-t border-dashed border-gray-200">
                وهناك {cart.length - 2} منتجات أخرى في انتظارك...
              </p>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex gap-2.5 justify-end">
            <button
              onClick={() => setShowCartReminder(false)}
              className="px-3.5 py-1.5 text-xs text-gray-500 hover:text-gray-700 font-bold transition-all hover:bg-gray-50 rounded-xl cursor-pointer"
            >
              تصفح المتجر
            </button>
            <button
              onClick={() => {
                openCartModal();
                setShowCartReminder(false);
              }}
              className="bg-primary hover:bg-[#3ca092] text-white px-4 py-2 rounded-xl text-xs font-extrabold shadow-md shadow-primary/20 transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer flex-row-reverse"
            >
              <span>عرض السلة وإكمال الشراء</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* AI Chatbot */}
      <AIChatbot />

      {/* PWA Mobile App Install Prompt Banner */}
      <PWAInstallPrompt />

    </div>
  );
}
