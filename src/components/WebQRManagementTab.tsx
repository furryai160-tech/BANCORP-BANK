import React, { useState, useEffect, useRef } from 'react';
import {
  QrCode,
  Phone,
  MessageCircle,
  CreditCard,
  Facebook,
  Instagram,
  Globe,
  MapPin,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  ExternalLink,
  Smartphone,
  Eye,
  AlertCircle,
  Sparkles,
  Layers,
  Power,
  Image as ImageIcon
} from 'lucide-react';
import { WebQRConfig, WebQRCashAccount } from '../types';
import {
  DEFAULT_WEB_QR_CONFIG,
  fetchWebQRConfigFromSupabase,
  syncWebQRConfigToSupabase,
  subscribeToWebQRConfig
} from '../lib/supabase';

interface WebQRManagementTabProps {
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const WebQRManagementTab: React.FC<WebQRManagementTabProps> = ({ onNotify }) => {
  const [config, setConfig] = useState<WebQRConfig>(DEFAULT_WEB_QR_CONFIG);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [livePreviewTab, setLivePreviewTab] = useState<'preview' | 'info'>('preview');

  // Modal for Add/Edit Cash Account
  const [showAccountModal, setShowAccountModal] = useState<boolean>(false);
  const [editingAccount, setEditingAccount] = useState<WebQRCashAccount | null>(null);

  // Modal Form State
  const [accName, setAccName] = useState('');
  const [accNumber, setAccNumber] = useState('');
  const [accUrl, setAccUrl] = useState('');
  const [accType, setAccType] = useState<WebQRCashAccount['type']>('vodafone');
  const [accNotes, setAccNotes] = useState('');

  // Load config on mount
  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      setLoading(true);
      const data = await fetchWebQRConfigFromSupabase();
      if (isMounted) {
        setConfig(data);
        setLoading(false);
      }
    };
    init();

    const unsubscribe = subscribeToWebQRConfig((updatedConfig) => {
      if (isMounted) {
        setConfig(updatedConfig);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Auto-sync whenever config changes (debounced 600ms)
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      syncWebQRConfigToSupabase(config);
    }, 600);
    return () => clearTimeout(timer);
  }, [config]);

  // Save changes to Supabase and broadcast
  const handleSave = async () => {
    setSaving(true);
    const success = await syncWebQRConfigToSupabase(config);
    setSaving(false);
    if (success) {
      if (onNotify) onNotify('تم حفظ وتحديث صفحة الباركود WEB QR بنجاح على السحابة!', 'success');
      else alert('تم حفظ وتحديث صفحة الباركود WEB QR بنجاح ومزامنتها فورياً!');
    } else {
      if (onNotify) onNotify('تعذر الحفظ إلى السحابة، تم الحفظ محلياً فقط.', 'error');
    }
  };

  // Reset to default
  const handleResetDefaults = () => {
    if (confirm('هل أنت متأكد من استعادة الإعدادات الافتراضية لصفحة الباركود WEB QR؟')) {
      setConfig(JSON.parse(JSON.stringify(DEFAULT_WEB_QR_CONFIG)));
    }
  };

  // Open Modal for New Account
  const handleOpenAddModal = () => {
    setEditingAccount(null);
    setAccName('');
    setAccNumber('01034462884');
    setAccUrl('');
    setAccType('vodafone');
    setAccNotes('');
    setShowAccountModal(true);
  };

  // Open Modal for Edit Account
  const handleOpenEditModal = (acc: WebQRCashAccount) => {
    setEditingAccount(acc);
    setAccName(acc.name);
    setAccNumber(acc.numberOrQr);
    setAccUrl(acc.directUrl || '');
    setAccType(acc.type);
    setAccNotes(acc.notes || '');
    setShowAccountModal(true);
  };

  // Save Account from Modal
  const handleSaveAccountForm = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = accName.trim() || (accNumber.trim() ? `محفظة (${accNumber.trim()})` : 'حساب تحويل كاش');

    const currentAccounts = [...(config.vodafoneCash?.accounts || [])];

    if (editingAccount) {
      // Edit existing
      const updated = currentAccounts.map(item => {
        if (item.id === editingAccount.id) {
          return {
            ...item,
            name: finalName,
            numberOrQr: accNumber.trim(),
            directUrl: accUrl.trim() || undefined,
            type: accType,
            notes: accNotes.trim() || undefined,
          };
        }
        return item;
      });
      setConfig({
        ...config,
        vodafoneCash: {
          ...config.vodafoneCash,
          accounts: updated
        }
      });
    } else {
      // Add new
      const newAcc: WebQRCashAccount = {
        id: `voda_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: finalName,
        numberOrQr: accNumber.trim(),
        directUrl: accUrl.trim() || undefined,
        type: accType,
        enabled: true,
        notes: accNotes.trim() || undefined,
      };
      setConfig({
        ...config,
        vodafoneCash: {
          ...config.vodafoneCash,
          accounts: [...currentAccounts, newAcc]
        }
      });
    }

    setShowAccountModal(false);
  };

  // Toggle Account Enabled/Disabled
  const handleToggleAccount = (id: string) => {
    const currentAccounts = [...(config.vodafoneCash?.accounts || [])];
    const updated = currentAccounts.map(acc => {
      if (acc.id === id) {
        return { ...acc, enabled: !acc.enabled };
      }
      return acc;
    });
    setConfig({
      ...config,
      vodafoneCash: {
        ...config.vodafoneCash,
        accounts: updated
      }
    });
  };

  // Delete Account
  const handleDeleteAccount = (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذا الحساب من خيارات التحويل؟')) {
      const currentAccounts = [...(config.vodafoneCash?.accounts || [])];
      const updated = currentAccounts.filter(acc => acc.id !== id);
      setConfig({
        ...config,
        vodafoneCash: {
          ...config.vodafoneCash,
          accounts: updated
        }
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16 text-slate-400 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm font-bold">جاري تحميل إعدادات صفحة الباركود والتحويلات...</p>
        </div>
      </div>
    );
  }

  const activeCashAccounts = (config.vodafoneCash?.accounts || []).filter(a => a.enabled !== false);

  return (
    <div className="space-y-6 text-right font-sans dir-rtl">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-red-950 border border-red-900/40 rounded-3xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-96 h-96 bg-red-600/10 rounded-full blur-3xl pointer-events-none -ml-20 -mt-20"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-red-600 to-rose-500 flex items-center justify-center text-white shadow-lg shadow-red-900/40">
              <QrCode className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-white">إدارة صفحة الباركود والتحويلات (WEB QR)</h2>
                <span className="bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                  مزامنة حية مع السحابة
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                تحكم كامل في أرقام فودافون كاش، إنستاباي، روابط التواصل، وتعطيل أو تفعيل أي حساب بضغطة زر
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleResetDefaults}
              type="button"
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-300 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الافتراضي</span>
            </button>

            <button
              onClick={handleSave}
              disabled={saving}
              type="button"
              className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-5 py-2.5 rounded-2xl text-xs font-black transition-all shadow-lg shadow-red-900/50 flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ ونشر التعديلات'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Form Controls & Mobile Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Column: Form Settings (8 cols) */}
        <div className="lg:col-span-7 space-y-6">

          {/* 1. Page Identity & QR Destination */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
              <Sparkles className="w-4 h-4 text-red-400" />
              <h3 className="font-bold text-white text-sm">هوية الصفحة والرابط الموجه للباركود</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">اسم البراند الرئيسي:</label>
                <input
                  type="text"
                  value={config.brandName}
                  onChange={(e) => setConfig({ ...config, brandName: e.target.value })}
                  placeholder="موربيدو"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white font-medium focus:ring-1 focus:ring-red-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">الوصف الفرعي (العنوان):</label>
                <input
                  type="text"
                  value={config.brandSub}
                  onChange={(e) => setConfig({ ...config, brandSub: e.target.value })}
                  placeholder="لصناعة المراتب والمفروشات"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white font-medium focus:ring-1 focus:ring-red-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">الشعار التسويقي (Tagline):</label>
                <input
                  type="text"
                  value={config.brandTagline}
                  onChange={(e) => setConfig({ ...config, brandTagline: e.target.value })}
                  placeholder="كل ما تحتاجه لنوم وراحة أفضل"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white font-medium focus:ring-1 focus:ring-red-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">عنوان قسم الأزرار:</label>
                <input
                  type="text"
                  value={config.sectionLabel}
                  onChange={(e) => setConfig({ ...config, sectionLabel: e.target.value })}
                  placeholder="تواصل معنا"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white font-medium focus:ring-1 focus:ring-red-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-400 font-bold mb-1">
                  رابط توجيه الباركود (QR Code Target URL):
                </label>
                <input
                  type="url"
                  value={config.pageUrl}
                  onChange={(e) => setConfig({ ...config, pageUrl: e.target.value })}
                  placeholder="https://www.morbido-bed.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white font-mono text-xs focus:ring-1 focus:ring-red-500 focus:outline-none dir-ltr text-right"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  هذا الرابط هو الذي يتم إنشاء صورة الباركود QR منه في أعلى الصفحة
                </span>
              </div>

              {/* Logo URL Control */}
              <div className="sm:col-span-2 bg-slate-950/70 border border-slate-800/90 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-slate-300 font-bold flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-teal-400" />
                    <span>رابط صورة الشعار (Logo Image URL / Path):</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, logoUrl: 'morbido-logo.png' })}
                    className="text-[10px] bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-500/30 px-2 py-0.5 rounded-lg transition-all cursor-pointer"
                  >
                    استعادة الشعار الأصلي (morbido-logo.png)
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-white p-1 border border-slate-700 shrink-0 flex items-center justify-center overflow-hidden shadow-inner">
                    <img
                      src={config.logoUrl || 'morbido-logo.png'}
                      alt="Logo Preview"
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'morbido-logo.png';
                      }}
                    />
                  </div>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={config.logoUrl || ''}
                      onChange={(e) => setConfig({ ...config, logoUrl: e.target.value })}
                      placeholder="morbido-logo.png أو رابط خارجي https://..."
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono text-xs focus:ring-1 focus:ring-teal-500 focus:outline-none dir-ltr text-right"
                    />
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      يمكنك وضع اسم الملف المحلي مثل <code className="text-teal-400">morbido-logo.png</code> أو رابط صورة مباشر من الإنترنت (<code className="text-teal-400">https://...</code>).
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Direct Contact: Phone & WhatsApp */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
              <Phone className="w-4 h-4 text-emerald-400" />
              <h3 className="font-bold text-white text-sm">الاتصال المباشر والواتساب (Phone & WhatsApp)</h3>
            </div>

            {/* Phone Card */}
            <div className="bg-slate-950/80 border border-slate-800/80 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-600/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
                    <Phone className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-white text-xs">زر الاتصال الهاتفي المباشر</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.phone.enabled}
                    onChange={(e) => setConfig({
                      ...config,
                      phone: { ...config.phone, enabled: e.target.checked }
                    })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
              </div>

              {config.phone.enabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <label className="block text-slate-400 mb-1">رقم الاتصال (مع كود الدولة):</label>
                    <input
                      type="text"
                      value={config.phone.number}
                      onChange={(e) => setConfig({
                        ...config,
                        phone: { ...config.phone, number: e.target.value }
                      })}
                      placeholder="+201034462884"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-white font-mono text-xs focus:ring-1 focus:ring-emerald-500 focus:outline-none dir-ltr text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">النص التوضيحي للزر:</label>
                    <input
                      type="text"
                      value={config.phone.subText}
                      onChange={(e) => setConfig({
                        ...config,
                        phone: { ...config.phone, subText: e.target.value }
                      })}
                      placeholder="010 3446 2884 · متاحون طوال اليوم"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* WhatsApp Card */}
            <div className="bg-slate-950/80 border border-slate-800/80 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-teal-600/20 text-teal-400 flex items-center justify-center font-bold text-xs">
                    <MessageCircle className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-white text-xs">زر التواصل عبر الواتساب</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.whatsapp.enabled}
                    onChange={(e) => setConfig({
                      ...config,
                      whatsapp: { ...config.whatsapp, enabled: e.target.checked }
                    })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-teal-500"></div>
                </label>
              </div>

              {config.whatsapp.enabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <label className="block text-slate-400 mb-1">رقم الواتساب (أرقام فقط):</label>
                    <input
                      type="text"
                      value={config.whatsapp.number}
                      onChange={(e) => setConfig({
                        ...config,
                        whatsapp: { ...config.whatsapp, number: e.target.value }
                      })}
                      placeholder="201034462884"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-white font-mono text-xs focus:ring-1 focus:ring-teal-500 focus:outline-none dir-ltr text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">النص التوضيحي للزر:</label>
                    <input
                      type="text"
                      value={config.whatsapp.subText}
                      onChange={(e) => setConfig({
                        ...config,
                        whatsapp: { ...config.whatsapp, subText: e.target.value }
                      })}
                      placeholder="010 3446 2884 · رد سريع وفوري"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-white text-xs focus:ring-1 focus:ring-teal-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Vodafone Cash & Custom Wallets Management */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-red-500" />
                <div>
                  <h3 className="font-bold text-white text-sm">إدارة أرقام ومحافظ فودافون كاش</h3>
                  <p className="text-[11px] text-slate-400">
                    أضف أي عدد من الأرقام أو الحسابات مع إمكانية التعطيل والتفعيل الفوري
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label className="relative inline-flex items-center cursor-pointer" title="تفعيل/تعطيل كارت فودافون كاش بالكامل">
                  <input
                    type="checkbox"
                    checked={config.vodafoneCash.enabled}
                    onChange={(e) => setConfig({
                      ...config,
                      vodafoneCash: { ...config.vodafoneCash, enabled: e.target.checked }
                    })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-red-600"></div>
                </label>

                <button
                  onClick={handleOpenAddModal}
                  type="button"
                  className="bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة رقم / محفظة</span>
                </button>
              </div>
            </div>

            {config.vodafoneCash.enabled && (
              <div className="space-y-3">
                {/* Accounts List */}
                {(!config.vodafoneCash?.accounts || config.vodafoneCash.accounts.length === 0) ? (
                  <div className="bg-slate-950/60 border border-dashed border-slate-800 rounded-2xl p-6 text-center text-slate-500 text-xs">
                    لا توجد حسابات مضافة حالياً. اضغط على "إضافة رقم / محفظة" لإضافة أرقام التحويل.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {config.vodafoneCash.accounts.map((acc, index) => (
                      <div
                        key={acc.id || index}
                        className={`border rounded-2xl p-3.5 transition-all flex items-center justify-between gap-3 ${
                          acc.enabled
                            ? 'bg-slate-950/90 border-slate-800 hover:border-slate-700'
                            : 'bg-slate-950/40 border-slate-900 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                            acc.enabled ? 'bg-red-600/20 text-red-400 border border-red-500/30' : 'bg-slate-800 text-slate-500'
                          }`}>
                            {index + 1}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white text-xs truncate">
                                {acc.name || (acc.numberOrQr ? `محفظة (${acc.numberOrQr})` : 'حساب تحويل كاش')}
                              </span>
                              <span className="bg-slate-800 text-slate-400 text-[10px] px-2 py-0.2 rounded-md font-mono">
                                {acc.type}
                              </span>
                              {!acc.enabled && (
                                <span className="bg-amber-500/20 text-amber-400 text-[9px] px-1.5 py-0.2 rounded font-bold">
                                  معطّل حالياً
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-0.5">
                              <span className="font-mono text-red-300">{acc.numberOrQr}</span>
                              {acc.directUrl && (
                                <span className="truncate max-w-[200px] text-slate-500 text-[10px] font-mono">
                                  {acc.directUrl}
                                </span>
                              )}
                              {acc.notes && (
                                <span className="text-slate-500 text-[10px] truncate max-w-[150px]">
                                  ({acc.notes})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Toggle Switch */}
                          <button
                            onClick={() => handleToggleAccount(acc.id)}
                            type="button"
                            className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                              acc.enabled
                                ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            }`}
                            title={acc.enabled ? 'اضغط لتعطيل الحساب' : 'اضغط لتفعيل الحساب'}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span className="text-[10px] hidden sm:inline">{acc.enabled ? 'مفعل' : 'معطل'}</span>
                          </button>

                          {/* Edit */}
                          <button
                            onClick={() => handleOpenEditModal(acc)}
                            type="button"
                            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
                            title="تعديل البيانات"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => handleDeleteAccount(acc.id)}
                            type="button"
                            className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-all cursor-pointer"
                            title="حذف الحساب"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. InstaPay Account */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-purple-600/20 text-purple-400 flex items-center justify-center font-bold text-xs">
                  IP
                </div>
                <h3 className="font-bold text-white text-sm">حساب إنستاباي (InstaPay)</h3>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.instapay.enabled}
                  onChange={(e) => setConfig({
                    ...config,
                    instapay: { ...config.instapay, enabled: e.target.checked }
                  })}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
              </label>
            </div>

            {config.instapay.enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-slate-400 font-bold mb-1">عنوان حساب إنستاباي (Username / IPA):</label>
                  <input
                    type="text"
                    value={config.instapay.username}
                    onChange={(e) => setConfig({
                      ...config,
                      instapay: { ...config.instapay, username: e.target.value }
                    })}
                    placeholder="pbhek201004065363@instapay"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white font-mono text-xs focus:ring-1 focus:ring-purple-500 focus:outline-none dir-ltr text-right"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-400 font-bold mb-1">رابط التحويل المباشر من إنستاباي (Deep link):</label>
                  <input
                    type="url"
                    value={config.instapay.directUrl}
                    onChange={(e) => setConfig({
                      ...config,
                      instapay: { ...config.instapay, directUrl: e.target.value }
                    })}
                    placeholder="https://ipn.eg/S/pbhek201004065363/instapay/1suv4B"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white font-mono text-xs focus:ring-1 focus:ring-purple-500 focus:outline-none dir-ltr text-right"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">نص زر التحويل:</label>
                  <input
                    type="text"
                    value={config.instapay.buttonText}
                    onChange={(e) => setConfig({
                      ...config,
                      instapay: { ...config.instapay, buttonText: e.target.value }
                    })}
                    placeholder="اضغط للتحويل عبر إنستاباي"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white text-xs focus:ring-1 focus:ring-purple-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5. Social Links & Website */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
              <Globe className="w-4 h-4 text-blue-400" />
              <h3 className="font-bold text-white text-sm">روابط التواصل والموقع والخريطة</h3>
            </div>

            <div className="space-y-3 text-xs">
              {/* Facebook */}
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  f
                </div>
                <input
                  type="url"
                  value={config.socialLinks.facebook.url}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      facebook: { ...config.socialLinks.facebook, url: e.target.value }
                    }
                  })}
                  placeholder="رابط صفحة الفيسبوك"
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none dir-ltr text-right"
                />
                <input
                  type="checkbox"
                  checked={config.socialLinks.facebook.enabled}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      facebook: { ...config.socialLinks.facebook, enabled: e.target.checked }
                    }
                  })}
                  className="w-4 h-4 rounded text-blue-600 bg-slate-950 border-slate-800"
                  title="تفعيل / تعطيل"
                />
              </div>

              {/* Instagram */}
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  IG
                </div>
                <input
                  type="url"
                  value={config.socialLinks.instagram.url}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      instagram: { ...config.socialLinks.instagram, url: e.target.value }
                    }
                  })}
                  placeholder="رابط حساب إنستجرام"
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white font-mono text-xs focus:ring-1 focus:ring-pink-500 focus:outline-none dir-ltr text-right"
                />
                <input
                  type="checkbox"
                  checked={config.socialLinks.instagram.enabled}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      instagram: { ...config.socialLinks.instagram, enabled: e.target.checked }
                    }
                  })}
                  className="w-4 h-4 rounded text-pink-600 bg-slate-950 border-slate-800"
                  title="تفعيل / تعطيل"
                />
              </div>

              {/* TikTok */}
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  TT
                </div>
                <input
                  type="url"
                  value={config.socialLinks.tiktok.url}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      tiktok: { ...config.socialLinks.tiktok, url: e.target.value }
                    }
                  })}
                  placeholder="رابط حساب تيك توك"
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white font-mono text-xs focus:ring-1 focus:ring-slate-500 focus:outline-none dir-ltr text-right"
                />
                <input
                  type="checkbox"
                  checked={config.socialLinks.tiktok.enabled}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      tiktok: { ...config.socialLinks.tiktok, enabled: e.target.checked }
                    }
                  })}
                  className="w-4 h-4 rounded text-slate-400 bg-slate-950 border-slate-800"
                  title="تفعيل / تعطيل"
                />
              </div>

              {/* Website */}
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-teal-900/60 text-teal-400 flex items-center justify-center font-bold text-xs shrink-0">
                  <Globe className="w-3.5 h-3.5" />
                </div>
                <input
                  type="url"
                  value={config.socialLinks.website.url}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      website: { ...config.socialLinks.website, url: e.target.value }
                    }
                  })}
                  placeholder="رابط المتجر الإلكتروني الرئيسي"
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white font-mono text-xs focus:ring-1 focus:ring-teal-500 focus:outline-none dir-ltr text-right"
                />
                <input
                  type="checkbox"
                  checked={config.socialLinks.website.enabled}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      website: { ...config.socialLinks.website, enabled: e.target.checked }
                    }
                  })}
                  className="w-4 h-4 rounded text-teal-500 bg-slate-950 border-slate-800"
                  title="تفعيل / تعطيل"
                />
              </div>

              {/* Maps */}
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-red-900/60 text-red-400 flex items-center justify-center font-bold text-xs shrink-0">
                  <MapPin className="w-3.5 h-3.5" />
                </div>
                <input
                  type="url"
                  value={config.socialLinks.maps.url}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      maps: { ...config.socialLinks.maps, url: e.target.value }
                    }
                  })}
                  placeholder="رابط عنوان المصنع على خرائط جوجل"
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-white font-mono text-xs focus:ring-1 focus:ring-red-500 focus:outline-none dir-ltr text-right"
                />
                <input
                  type="checkbox"
                  checked={config.socialLinks.maps.enabled}
                  onChange={(e) => setConfig({
                    ...config,
                    socialLinks: {
                      ...config.socialLinks,
                      maps: { ...config.socialLinks.maps, enabled: e.target.checked }
                    }
                  })}
                  className="w-4 h-4 rounded text-red-500 bg-slate-950 border-slate-800"
                  title="تفعيل / تعطيل"
                />
              </div>
            </div>
          </div>

          {/* 6. Footer Info */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-white text-sm pb-3 border-b border-slate-800">
              حقوق النشر والفوتر
            </h3>
            <div className="text-xs">
              <label className="block text-slate-400 font-bold mb-1">نص حقوق الملكية:</label>
              <input
                type="text"
                value={config.footer.copyrightText}
                onChange={(e) => setConfig({
                  ...config,
                  footer: { ...config.footer, copyrightText: e.target.value }
                })}
                placeholder="© 2026 Morbido · لصناعة المراتب والمفروشات · جميع الحقوق محفوظة"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white text-xs focus:ring-1 focus:ring-red-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Live Mobile Preview (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="sticky top-6">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-red-400" />
                  <h3 className="font-bold text-white text-sm">معاينة الهاتف المباشرة</h3>
                </div>
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setLivePreviewTab('preview')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                      livePreviewTab === 'preview' ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    الشاشة
                  </button>
                  <button
                    type="button"
                    onClick={() => setLivePreviewTab('info')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                      livePreviewTab === 'info' ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    معلومات الربط
                  </button>
                </div>
              </div>

              {livePreviewTab === 'preview' ? (
                /* Mobile Mockup Frame */
                <div className="mx-auto max-w-[320px] bg-[#060f1e] border-4 border-slate-700 rounded-[36px] p-4 shadow-2xl relative overflow-hidden space-y-4 text-center">
                  {/* Speaker Notch */}
                  <div className="w-20 h-3.5 bg-slate-800 rounded-full mx-auto mb-2"></div>

                  {/* Logo in Mockup */}
                  <div className="w-16 h-16 bg-white rounded-full mx-auto p-1 shadow-md flex items-center justify-center overflow-hidden border border-teal-500/30">
                    <img
                      src={config.logoUrl || 'morbido-logo.png'}
                      alt="Logo Preview"
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'morbido-logo.png';
                      }}
                    />
                  </div>

                  {/* Brand Titles */}
                  <div className="space-y-0.5">
                    <h4 className="font-black text-white text-base tracking-wide">{config.brandName || 'موربيدو'}</h4>
                    <p className="text-[11px] text-slate-400">{config.brandSub}</p>
                    <p className="text-[10px] text-amber-400 font-medium pt-0.5">✦ {config.brandTagline || 'كل ما تحتاجه لنوم وراحة أفضل'} ✦</p>
                  </div>

                  {/* Divider */}
                  <div className="h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent"></div>

                  {/* Buttons Mockup */}
                  <div className="space-y-2 text-right">
                    {/* Phone */}
                    {config.phone.enabled && (
                      <div className="bg-slate-900/90 border border-slate-700/80 p-2.5 rounded-2xl flex items-center gap-2.5 text-xs shadow-sm">
                        <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Phone className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-white block text-[11px]">اتصل بنا</span>
                          <span className="text-[9px] text-slate-400 truncate block">{config.phone.subText}</span>
                        </div>
                        <span className="text-slate-500 text-xs">‹</span>
                      </div>
                    )}

                    {/* WhatsApp */}
                    {config.whatsapp.enabled && (
                      <div className="bg-slate-900/90 border border-slate-700/80 p-2.5 rounded-2xl flex items-center gap-2.5 text-xs shadow-sm">
                        <div className="w-7 h-7 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                          <MessageCircle className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-white block text-[11px]">تواصل معنا على واتساب</span>
                          <span className="text-[9px] text-slate-400 truncate block">{config.whatsapp.subText}</span>
                        </div>
                        <span className="text-slate-500 text-xs">‹</span>
                      </div>
                    )}

                    {/* Vodafone Cash */}
                    {config.vodafoneCash.enabled && (
                      <div className="bg-gradient-to-br from-red-950/60 to-slate-900 border border-red-800/60 p-3 rounded-2xl space-y-2 text-xs shadow">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-xl bg-red-600 text-white flex items-center justify-center font-bold text-[10px]">
                              VF
                            </div>
                            <div>
                              <span className="text-[9px] text-red-300 block">{config.vodafoneCash.cardTitle}</span>
                              <span className="font-black text-white text-[11px] block">{config.vodafoneCash.brandText}</span>
                            </div>
                          </div>
                          <span className="text-[10px] text-red-400 font-bold bg-red-900/40 px-2 py-0.5 rounded-full">
                            {activeCashAccounts.length} حسابات نشطة
                          </span>
                        </div>

                        {activeCashAccounts.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            {activeCashAccounts.slice(0, 2).map((acc, i) => (
                              <div key={i} className="bg-black/40 border border-red-900/30 p-2 rounded-xl flex items-center justify-between text-[10px]">
                                <span className="font-bold text-slate-200 truncate max-w-[170px]">{acc.name || (acc.numberOrQr ? `محفظة (${acc.numberOrQr})` : 'محفظة كاش')}</span>
                                <span className="text-red-400 font-mono font-bold">تحويل ‹</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* InstaPay */}
                    {config.instapay.enabled && (
                      <div className="bg-slate-900/90 border border-purple-800/60 p-2.5 rounded-2xl flex items-center gap-2.5 text-xs shadow-sm">
                        <div className="w-7 h-7 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                          IP
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-white block text-[11px]">إنستاباي</span>
                          <span className="text-[9px] font-mono text-purple-300 truncate block">{config.instapay.username}</span>
                        </div>
                        <span className="text-purple-400 text-xs font-bold">‹</span>
                      </div>
                    )}

                    {/* Social links indicators */}
                    <div className="flex items-center justify-center gap-2 pt-2 text-slate-400 text-[10px]">
                      {config.socialLinks.facebook.enabled && <span>فيسبوك</span>}
                      {config.socialLinks.instagram.enabled && <span>• إنستجرام</span>}
                      {config.socialLinks.tiktok.enabled && <span>• تيك توك</span>}
                      {config.socialLinks.website.enabled && <span>• الموقع</span>}
                    </div>
                  </div>

                  {/* Mockup Footer */}
                  <div className="text-center pt-3 border-t border-slate-800 text-[9px] text-slate-500">
                    {config.footer.copyrightText}
                  </div>
                </div>
              ) : (
                /* Information & Live Sync Status Tab */
                <div className="space-y-4 text-xs text-slate-300">
                  <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                    <h4 className="font-bold text-white text-sm flex items-center gap-2">
                      <Layers className="w-4 h-4 text-red-400" />
                      آلية الربط والمزامنة الحية
                    </h4>
                    <p className="text-slate-400 leading-relaxed">
                      عند الضغط على <strong>"حفظ ونشر التعديلات"</strong>، يتم حفظ الإعدادات مباشرة في جدول السحابة <code className="text-red-400">store_data</code> بمفتاح <code className="text-red-400">web_qr_config</code>.
                    </p>
                    <p className="text-slate-400 leading-relaxed">
                      صفحة <strong>WEB QR</strong> تستمع لحظياً لأي تحديث عبر Supabase Realtime Channels وتقوم بتحديث أرقام الكاش وجميع البطاقات في أجهزة العملاء فوراً بدون إعادة تحميل الصفحة!
                    </p>
                  </div>

                  <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                    <h4 className="font-bold text-white text-xs">حالة الحسابات الحالية</h4>
                    <ul className="space-y-1 text-slate-400">
                      <li>• عدد حسابات فودافون كاش الكلية: <strong>{(config.vodafoneCash?.accounts || []).length}</strong></li>
                      <li>• الحسابات المفعلة والمتاحة للعملاء: <strong className="text-emerald-400">{activeCashAccounts.length}</strong></li>
                      <li>• الحسابات المعطلة مؤقتاً: <strong className="text-amber-400">{(config.vodafoneCash?.accounts || []).length - activeCashAccounts.length}</strong></li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* ADD / EDIT CASH ACCOUNT MODAL */}
      {showAccountModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[99999] flex items-center justify-center p-4 text-right animate-in fade-in duration-200 dir-rtl font-sans">
          <div className="bg-slate-900 border border-slate-700 text-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 relative overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="bg-red-600/20 p-2.5 rounded-2xl text-red-400 border border-red-500/30">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-white text-base">
                    {editingAccount ? 'تعديل بيانات حساب الكاش' : 'إضافة محفظة أو رقم كاش جديد'}
                  </h3>
                  <p className="text-[11px] text-slate-400">إدارة محافظ التحويل المباشر لصفحة الباركود</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveAccountForm} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  اسم صاحب المحفظة أو الحساب <span className="text-slate-500 font-normal">(اختياري):</span>
                </label>
                <input
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="اختياري - يمكنك تركه فارغاً وسيتم اعتماد الرقم تلقائياً"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-xs focus:ring-1 focus:ring-red-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    رقم المحفظة / الهاتف:
                  </label>
                  <input
                    type="text"
                    value={accNumber}
                    onChange={(e) => setAccNumber(e.target.value)}
                    placeholder="01034462884"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white font-mono text-xs focus:ring-1 focus:ring-red-500 focus:outline-none dir-ltr text-right"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    نوع المحفظة / الشبكة:
                  </label>
                  <select
                    value={accType}
                    onChange={(e) => setAccType(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-xs focus:ring-1 focus:ring-red-500 focus:outline-none"
                  >
                    <option value="vodafone">فودافون كاش (Vodafone Cash)</option>
                    <option value="instapay">إنستاباي (InstaPay)</option>
                    <option value="orange">أورانج كاش (Orange Cash)</option>
                    <option value="etisalat">اتصالات كاش (Etisalat Cash)</option>
                    <option value="wepay">وي باي (WE Pay)</option>
                    <option value="bank">تحويل بنكي / حساب مصرفي</option>
                    <option value="other">محفظة أو خيار آخر</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  رابط التحويل المباشر (Direct Deep-link إن وجد):
                </label>
                <input
                  type="url"
                  value={accUrl}
                  onChange={(e) => setAccUrl(e.target.value)}
                  placeholder="http://vf.eg/vfcash?id=mt&qrId=JOZa9x"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white font-mono text-xs focus:ring-1 focus:ring-red-500 focus:outline-none dir-ltr text-right"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  يمكن تركه فارغاً وسيتم التحويل عبر الاتصال بالرقم مباشرة
                </span>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  ملاحظات أو وصف إضافي:
                </label>
                <input
                  type="text"
                  value={accNotes}
                  onChange={(e) => setAccNotes(e.target.value)}
                  placeholder="مثال: حساب فودافون كاش الرئيسي للفرع"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-white text-xs focus:ring-1 focus:ring-red-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2.5 rounded-xl font-black text-xs shadow-lg shadow-red-900/40 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingAccount ? 'حفظ التعديلات' : 'تأكيد الإضافة'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
