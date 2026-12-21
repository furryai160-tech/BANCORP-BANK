import { ComponentType } from 'react';

export interface ThemeDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  version: string;
  isDefault?: boolean;
  /** Tailwind gradient or hex preview color */
  previewGradient: string;
  accentColor: string;
  badge?: string;
  /** Thumbnail image URL (served from /public) */
  thumbnail?: string;
  /** Optional lazy loader for full-page alternate storefront themes */
  loader?: () => Promise<{ default: ComponentType<any> }>;
}

export interface ThemeSettings {
  activeThemeId: string;
  /** IDs of themes removed/hidden by admin */
  deletedThemeIds: string[];
  updatedAt?: string;
}

export const DEFAULT_THEME_ID = 'classic';

export const BUILTIN_THEMES: ThemeDefinition[] = [
  {
    id: 'classic',
    nameAr: 'التصميم الكلاسيكي (موربيدو الأصلي)',
    nameEn: 'Classic Morbido Store',
    descriptionAr: 'الواجهة الحالية الكاملة المرتبطة مباشرة بكل المنتجات، الطلبات، السلة، الكوبونات، والضمان.',
    version: '1.0.0',
    isDefault: true,
    previewGradient: 'from-[#004D95] via-[#0062BD] to-[#49B2A4]',
    accentColor: '#004D95',
    badge: 'الافتراضي',
  },
  {
    id: 'gfcgh-luxury',
    nameAr: 'التصميم الفاخر الجديد (GFCGH Luxury)',
    nameEn: 'GFCGH Luxury Storefront',
    descriptionAr: 'تصميم عصري فاخر للمراتب والمفروشات مع دعم الوضع الليلي/النهاري، اللغتين العربية والإنجليزية، ومستشار النوم الذكي.',
    version: '1.0.0',
    previewGradient: 'from-[#073B65] via-[#075A8D] to-[#65BFC6]',
    accentColor: '#073B65',
    badge: 'جديد',
    thumbnail: '/themes/gfcgh-luxury/images/hero_bedroom_mattress_1797793697926.jpg',
    loader: () => import('./gfcgh-luxury/GfcghLuxuryApp.jsx'),
  },
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  activeThemeId: DEFAULT_THEME_ID,
  deletedThemeIds: [],
};

export function getThemeById(id: string): ThemeDefinition | undefined {
  return BUILTIN_THEMES.find((t) => t.id === id);
}
