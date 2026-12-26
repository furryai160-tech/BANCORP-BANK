import React, { useState } from 'react';
import { Palette, Check, Trash2, RotateCcw, Sparkles, ShieldCheck, AlertTriangle, Image as ImageIcon } from 'lucide-react';
import { BUILTIN_THEMES, DEFAULT_THEME_ID } from '../../themes/registry';
import { useTheme } from '../../themes/ThemeProvider';

interface ThemeManagerTabProps {
  triggerToast: (msg: string) => void;
  sitePhrases?: Record<string, string>;
  onUpdatePhrases?: (phrases: Record<string, string>) => void;
}

export default function ThemeManagerTab({ triggerToast, sitePhrases = {}, onUpdatePhrases }: ThemeManagerTabProps) {
  const { activeThemeId, deletedThemeIds, activateTheme, deleteTheme, restoreTheme } = useTheme();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const heroSliderMode: 'classic' | 'new_banners' =
    sitePhrases?.hero_slider_mode === 'new_banners' ? 'new_banners' : 'classic';

  const handleSetHeroMode = (mode: 'classic' | 'new_banners') => {
    if (!onUpdatePhrases) return;
    onUpdatePhrases({ ...sitePhrases, hero_slider_mode: mode });
    triggerToast(
      mode === 'new_banners'
        ? 'تم تفعيل صور البانرات الفاخرة الجديدة (3 صور MORBIDO)!'
        : 'تم الرجوع إلى السلايدر القديم بنجاح!'
    );
  };

  const visibleThemes = BUILTIN_THEMES.filter((t) => !deletedThemeIds.includes(t.id));
  const deletedThemes = BUILTIN_THEMES.filter((t) => deletedThemeIds.includes(t.id));
  const activeTheme = BUILTIN_THEMES.find((t) => t.id === activeThemeId);

  const handleActivate = async (themeId: string, nameAr: string) => {
    setBusyId(themeId);
    try {
      await activateTheme(themeId);
      triggerToast(`تم تفعيل التصميم "${nameAr}" على الموقع بنجاح!`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (themeId: string, nameAr: string) => {
    setBusyId(themeId);
    try {
      const res = await deleteTheme(themeId);
      if (res.ok) {
        triggerToast(`تم حذف التصميم "${nameAr}" وإزالته من قائمة التصاميم المتاحة.`);
      } else if (res.error) {
        triggerToast(res.error);
      }
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (themeId: string, nameAr: string) => {
    setBusyId(themeId);
    try {
      await restoreTheme(themeId);
      triggerToast(`تم استعادة التصميم "${nameAr}" بنجاح.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-l from-[#073B65] via-[#004D95] to-[#0E7490] rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center shrink-0">
              <Palette className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white">إدارة تصاميم الواجهة الأمامية (Themes)</h3>
              <p className="text-sm text-sky-100 mt-1">
                يمكنك التبديل الفوري بين التصاميم، تفعيل أي تصميم للزوار، أو حذف التصاميم غير المطلوبة. يتم حفظ الاختيار ومزامنته مباشرة مع قاعدة البيانات.
              </p>
            </div>
          </div>
          {activeTheme && (
            <div className="bg-white/15 backdrop-blur rounded-xl px-4 py-2.5 border border-white/20 shrink-0">
              <div className="text-[11px] text-sky-100 font-semibold">التصميم المفعّل حالياً</div>
              <div className="text-sm font-black text-white flex items-center gap-1.5 mt-0.5">
                <Sparkles className="w-4 h-4 text-amber-300" />
                {activeTheme.nameAr}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hero Slider Banners Switcher (القديم / الجديد) */}
      <div className="bg-white rounded-2xl border border-[#DCEFFA] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF5FC] text-[#075A8D] flex items-center justify-center">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-black text-[#073B65]">صور البانر الرئيسي (Hero Slider)</h4>
              <p className="text-xs text-[#4D6A88]">بدّل بضغطة واحدة بين السلايدر القديم وبانرات MORBIDO الفاخرة الجديدة (الـ 3 صور).</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#EAF5FC] text-[#073B65]">
            {heroSliderMode === 'new_banners' ? 'المفعّل: البانرات الجديدة ✨' : 'المفعّل: السلايدر القديم'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Option 1: Classic Slider */}
          <div
            className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 transition-all ${
              heroSliderMode === 'classic' ? 'border-[#075A8D] bg-[#F4F8FC]' : 'border-slate-200 bg-white'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <h5 className="font-black text-slate-900 text-sm">السلايدر القديم (النصوص المتحركة)</h5>
                {heroSliderMode === 'classic' && (
                  <span className="bg-emerald-500 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Check className="w-3 h-3" /> مفعّل
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                السلايدر الأصلي بنصوص وعناوين قابلة للتعديل من تبويب نصوص وبانرات الموقع.
              </p>
            </div>
            <button
              type="button"
              disabled={heroSliderMode === 'classic'}
              onClick={() => handleSetHeroMode('classic')}
              className="w-full py-2.5 rounded-xl bg-[#073B65] hover:bg-[#075A8D] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {heroSliderMode === 'classic' ? 'يعمل الآن على الموقع' : 'تفعيل السلايدر القديم'}
            </button>
          </div>

          {/* Option 2: New 3 Luxury Banners */}
          <div
            className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 transition-all ${
              heroSliderMode === 'new_banners' ? 'border-[#075A8D] bg-[#F4F8FC]' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="font-black text-slate-900 text-sm">البانرات الجديدة الفاخرة (3 صور MORBIDO)</h5>
                {heroSliderMode === 'new_banners' && (
                  <span className="bg-emerald-500 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Check className="w-3 h-3" /> مفعّل
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {['/hero/hero-slide-01.jpg', '/hero/hero-slide-02.jpg', '/hero/hero-slide-03.jpg'].map((src, i) => (
                  <img
                    key={src}
                    src={src}
                    alt={`Hero Banner ${i + 1}`}
                    className="w-full h-16 object-cover rounded-lg border border-[#DCEFFA]"
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={heroSliderMode === 'new_banners'}
              onClick={() => handleSetHeroMode('new_banners')}
              className="w-full py-2.5 rounded-xl bg-[#073B65] hover:bg-[#075A8D] disabled:opacity-50 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {heroSliderMode === 'new_banners' ? 'يعمل الآن على الموقع' : 'تفعيل البانرات الجديدة'}
            </button>
          </div>
        </div>
      </div>

      {/* Warning note about alternate themes */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-amber-900">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm leading-relaxed">
          <strong className="font-bold">ملاحظة مهمة:</strong> عند تفعيل التصميم الفاخر الجديد (<span className="font-mono">GFCGH Luxury</span>)، سيظهر للأدمن زر عائم أسفل الشاشة للرجوع السريع إلى لوحة التحكم والتبديل بين التصاميم في أي وقت.
        </div>
      </div>

      {/* Available Themes Grid */}
      <div>
        <h4 className="text-base font-black text-slate-800 mb-3 flex items-center gap-2">
          <span>التصاميم المتاحة ({visibleThemes.length})</span>
        </h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {visibleThemes.map((theme) => {
            const isActive = theme.id === activeThemeId;
            const isDefault = theme.id === DEFAULT_THEME_ID;
            const isConfirming = confirmDeleteId === theme.id;
            const isBusy = busyId === theme.id;

            return (
              <div
                key={theme.id}
                className={`rounded-2xl border-2 overflow-hidden bg-white transition-all shadow-sm hover:shadow-md flex flex-col ${
                  isActive ? 'border-[#004D95] ring-2 ring-[#004D95]/15' : 'border-slate-200'
                }`}
              >
                {/* Preview Header */}
                <div className={`relative h-44 bg-gradient-to-br ${theme.previewGradient} overflow-hidden`}>
                  {theme.thumbnail ? (
                    <img
                      src={theme.thumbnail}
                      alt={theme.nameAr}
                      className="w-full h-full object-cover opacity-90 hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white/90 gap-2 p-4 text-center">
                      <ShieldCheck className="w-12 h-12 text-white/80" />
                      <span className="font-black text-lg tracking-wide">MORBIDO STORE</span>
                      <span className="text-xs text-white/75">الواجهة الأساسية المتصلة بكل أنظمة المتجر</span>
                    </div>
                  )}

                  {/* Badges */}
                  <div className="absolute top-3 right-3 flex items-center gap-2">
                    {isActive && (
                      <span className="bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        مفعّل حالياً
                      </span>
                    )}
                    {theme.badge && !isActive && (
                      <span className="bg-slate-900/75 backdrop-blur text-white text-xs font-bold px-3 py-1 rounded-full">
                        {theme.badge}
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-3 left-3 bg-slate-900/70 backdrop-blur text-white text-[11px] font-mono px-2.5 py-1 rounded-lg">
                    v{theme.version}
                  </div>
                </div>

                {/* Details */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h5 className="font-black text-slate-900 text-base">{theme.nameAr}</h5>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">{theme.nameEn} • ID: {theme.id}</p>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 mt-3 leading-relaxed">
                      {theme.descriptionAr}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    {isActive ? (
                      <div className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs sm:text-sm font-bold text-center flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" />
                        يعمل الآن على الموقع
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleActivate(theme.id, theme.nameAr)}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#004D95] hover:bg-[#003a73] text-white text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Sparkles className="w-4 h-4" />
                        {isBusy ? 'جاري التفعيل...' : 'تفعيل هذا التصميم'}
                      </button>
                    )}

                    {!isDefault && (
                      isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(theme.id, theme.nameAr)}
                            className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(theme.id)}
                          className="py-2.5 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                          title="حذف هذا التصميم"
                        >
                          <Trash2 className="w-4 h-4" />
                          حذف
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Deleted / Hidden Themes Section */}
      {deletedThemes.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-black text-slate-700">
            تصاميم محذوفة / مخفية ({deletedThemes.length})
          </h4>
          <div className="space-y-2">
            {deletedThemes.map((theme) => (
              <div
                key={theme.id}
                className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3"
              >
                <div>
                  <div className="font-bold text-slate-800 text-sm">{theme.nameAr}</div>
                  <div className="text-xs text-slate-500 font-mono">{theme.id}</div>
                </div>
                <button
                  type="button"
                  disabled={busyId === theme.id}
                  onClick={() => handleRestore(theme.id, theme.nameAr)}
                  className="py-2 px-3.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  استعادة
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
