import React, { useState, useEffect } from 'react';
import { Smartphone, Download, X, Sparkles, CheckCircle2 } from 'lucide-react';

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState<boolean>(false);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);

  useEffect(() => {
    // Check if user previously dismissed prompt
    const isDismissed = localStorage.getItem('morbido_pwa_dismissed');
    if (isDismissed) return;

    // Listen for beforeinstallprompt event
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Also show mock fallback banner on mobile browsers if standard prompt doesn't trigger
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile && !isDismissed) {
      const timer = setTimeout(() => {
        setShowPrompt(true);
      }, 3500);
      return () => clearTimeout(timer);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      // Direct instructions for mobile users
      alert('📌 لتثبيت التطبيق على هاتفك:\n1. اضغط على خيارات المتصفح (⋮ أو أيقونة المشاركة ⎋)\n2. اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen)');
      setIsInstalled(true);
    }
    setShowPrompt(false);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem('morbido_pwa_dismissed', 'true');
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md bg-gradient-to-r from-[#0F1E2E] via-[#162D45] to-[#0A1624] text-white p-4 rounded-2xl shadow-2xl z-50 border border-[#49B2A4]/30 dir-rtl text-right animate-bounce-short">
      <div className="flex items-start justify-between gap-3">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-[#004D95] to-[#49B2A4] p-0.5 shrink-0 shadow-md">
          <div className="w-full h-full bg-[#0F1E2E] rounded-[10px] flex items-center justify-center text-emerald-400">
            <Smartphone className="w-6 h-6 animate-pulse" />
          </div>
        </div>

        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#49B2A4]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>تطبيق متجر موربيدو بد</span>
          </div>
          <h4 className="text-sm font-extrabold text-white">
            ثبّت التطبيق على شاشة هاتفك
          </h4>
          <p className="text-[11px] text-gray-300 leading-relaxed font-light">
            احصل على سرعة فائقة، تتبع فوري لطلباتك وضمانك، وعروض حصرية فورية بدون فتح المتصفح!
          </p>
        </div>

        <button
          onClick={handleDismiss}
          className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          title="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 pt-3 border-t border-white/10 flex items-center gap-2">
        <button
          onClick={handleInstallClick}
          className="flex-1 bg-gradient-to-r from-[#004D95] to-[#49B2A4] hover:opacity-95 text-white font-black text-xs py-2.5 px-4 rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>تثبيت التطبيق الآن مجاناً</span>
        </button>

        <button
          onClick={handleDismiss}
          className="bg-white/10 hover:bg-white/20 text-gray-200 font-bold text-xs py-2.5 px-3 rounded-xl transition-colors cursor-pointer"
        >
          لاحقاً
        </button>
      </div>
    </div>
  );
}
