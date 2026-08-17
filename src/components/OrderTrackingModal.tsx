import React, { useState, useEffect } from 'react';
import { 
  X, Search, PackageCheck, Truck, Clock, CheckCircle2, 
  AlertCircle, ChevronRight, Phone, MessageSquare, 
  MapPin, ShoppingBag, CreditCard, ShieldCheck, ArrowRight, RefreshCw 
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { getOrdersFromDatabase } from '../lib/supabase';

interface OrderTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
  onOpenWarranty?: () => void;
}

export default function OrderTrackingModal({ 
  isOpen, 
  onClose, 
  initialQuery = '',
  onOpenWarranty
}: OrderTrackingModalProps) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchResults, setSearchResults] = useState<Order[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadAllOrders();
      if (initialQuery) {
        setSearchQuery(initialQuery);
      }
    }
  }, [isOpen, initialQuery]);

  const loadAllOrders = async () => {
    setIsLoading(true);
    try {
      const fetched = await getOrdersFromDatabase();
      setOrders(fetched);
      if (searchQuery.trim()) {
        performSearch(searchQuery.trim(), fetched);
      }
    } catch (e) {
      console.error('Error fetching orders for tracking:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const cleanString = (val: string) => {
    return (val || '').toLowerCase().replace(/\s+/g, '').replace(/[-_#]/g, '');
  };

  const cleanPhone = (phone: string) => {
    return (phone || '').replace(/\D/g, '').replace(/^20/, '').replace(/^0/, '');
  };

  const performSearch = (query: string, sourceOrders = orders) => {
    if (!query.trim()) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }

    const q = cleanString(query);
    const qPhone = cleanPhone(query);

    const matched = sourceOrders.filter((order) => {
      const orderIdClean = cleanString(order.id);
      const phoneClean = cleanPhone(order.phone);
      const nameClean = cleanString(order.customerName);

      // Match by exact or partial order ID (e.g. FBO-123456 or 123456)
      if (orderIdClean.includes(q)) return true;
      // Match by phone number (Egyptian format or international)
      if (qPhone && phoneClean && (phoneClean.includes(qPhone) || qPhone.includes(phoneClean))) return true;
      // Match by customer name if long enough
      if (q.length >= 3 && nameClean.includes(q)) return true;

      return false;
    });

    setSearchResults(matched);
    setHasSearched(true);
    if (matched.length === 1) {
      setExpandedOrderId(matched[0].id);
    } else {
      setExpandedOrderId(null);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(searchQuery);
  };

  const getTimelineSteps = (status: OrderStatus) => {
    const isCancelled = status === 'cancelled';

    const steps = [
      { key: 'pending', title: 'تم استلام الطلب', icon: Clock, desc: 'تم تسجيل الطلب وتأكيده بنجاح' },
      { key: 'reviewing', title: 'قيد المراجعة والتجهيز', icon: PackageCheck, desc: 'جاري تغليف وتجهيز المنتجات بالمصنع' },
      { key: 'delivering', title: 'جاري التوصيل والشحن', icon: Truck, desc: 'شحنتك مع مندوب التوصيل في طريقها إليك' },
      { key: 'delivered', title: 'تم التسليم بنجاح', icon: CheckCircle2, desc: 'استلمت طلبك، نتمنى لك نوماً هانئاً!' },
    ];

    if (isCancelled) {
      return {
        steps,
        currentIndex: -1,
        isCancelled: true
      };
    }

    let currentIndex = 0;
    if (status === 'reviewing') currentIndex = 1;
    if (status === 'delivering') currentIndex = 2;
    if (status === 'delivered') currentIndex = 3;

    return {
      steps,
      currentIndex,
      isCancelled: false
    };
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200" dir="rtl">
      <div className="bg-white rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl border border-gray-100 flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#004D95] to-[#003366] text-white p-5 sm:p-6 flex items-center justify-between relative overflow-hidden shrink-0">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
          
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-[#49B2A4] border border-white/15 shadow-inner">
              <Truck className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black flex items-center gap-2">
                <span>تتبع حالة طلبك</span>
                <span className="text-[10px] bg-[#49B2A4] text-white px-2 py-0.5 rounded-full font-bold">فوري</span>
              </h3>
              <p className="text-xs text-white/80 mt-0.5">
                اكتب رقم هاتفك أو رقم الطلب لمعرفة خط سير الشحنة لحظة بلحظة
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer z-10 border border-white/10"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar Section */}
        <div className="p-4 sm:p-6 bg-slate-50 border-b border-gray-100 shrink-0">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="أدخل رقم الموبايل (مثال: 01012345678) أو رقم الطلب (مثال: FBO-123456)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-gray-200 text-charcoal rounded-2xl pl-4 pr-11 py-3 text-sm focus:ring-2 focus:ring-[#004D95] focus:outline-none shadow-sm transition-all font-medium placeholder:text-gray-400"
                autoFocus
              />
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                    setHasSearched(false);
                  }}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600 bg-gray-100 hover:bg-gray-200 px-2 py-0.5 rounded-md transition-all"
                >
                  مسح
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-[#004D95] hover:bg-[#003B73] text-white px-5 py-3 rounded-2xl font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">بحث عن الطلب</span>
            </button>
          </form>

          {/* Quick Suggestions / Helper note */}
          <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-[11px] text-gray-500 font-medium px-1">
            <span>💡 لا تحتاج لتسجيل حساب؛ تتبع فقط برقم الموبايل الذي سجلت به الطلب.</span>
            <button
              type="button"
              onClick={loadAllOrders}
              className="text-[#004D95] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>تحديث البيانات</span>
            </button>
          </div>
        </div>

        {/* Modal Body / Results */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          
          {!hasSearched && (
            <div className="text-center py-10 px-4 space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-[#004D95]/10 text-[#004D95] flex items-center justify-center mx-auto mb-2">
                <Truck className="w-8 h-8" />
              </div>
              <h4 className="font-extrabold text-charcoal text-base">بانتظار رقم طلبك أو هاتفك</h4>
              <p className="text-xs text-gray-500 max-w-md mx-auto leading-relaxed">
                أدخل رقم الموبايل أو كود الطلب الذي استلمته في رسالة تأكيد الشراء لتتبع خط سير الشحنة وحالة التوصيل والضمان.
              </p>
            </div>
          )}

          {hasSearched && searchResults.length === 0 && (
            <div className="text-center py-10 px-4 bg-amber-50/50 rounded-2xl border border-amber-200/60 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <AlertCircle className="w-7 h-7" />
              </div>
              <h4 className="font-extrabold text-charcoal text-base">لم نتمكن من العثور على طلبات مطابقة</h4>
              <p className="text-xs text-gray-600 max-w-md mx-auto leading-relaxed">
                تأكد من كتابة رقم الهاتف أو رقم الطلب بشكل صحيح. إذا كنت قد أتممت الطلب للتو، قد يستغرق دقيقة للظهور في النظام.
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <a
                  href="https://wa.me/201034462884?text=مرحباً، أود الاستفسار عن حالة طلبي من شركة موربيدو"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>تواصل معنا عبر واتساب للمساعدة</span>
                </a>
              </div>
            </div>
          )}

          {hasSearched && searchResults.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-gray-600 px-1">
                <span>تم العثور على ({searchResults.length}) طلب مرتبط بهذا البحث:</span>
              </div>

              {searchResults.map((order) => {
                const isExpanded = expandedOrderId === order.id || searchResults.length === 1;
                const { steps, currentIndex, isCancelled } = getTimelineSteps(order.status || 'pending');

                return (
                  <div 
                    key={order.id} 
                    className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:border-[#004D95]/40 transition-all duration-200"
                  >
                    {/* Order Summary Header */}
                    <div 
                      onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                      className="p-4 sm:p-5 bg-gradient-to-r from-gray-50 to-white cursor-pointer flex flex-wrap items-center justify-between gap-3 border-b border-gray-100"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#004D95]/10 text-[#004D95] flex items-center justify-center font-bold">
                          <ShoppingBag className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-charcoal text-sm sm:text-base font-mono">
                              #{order.id}
                            </span>
                            <span className="text-[11px] text-gray-500 font-medium">
                              ({order.createdAt || 'تاريخ حديث'})
                            </span>
                          </div>
                          <p className="text-xs text-gray-600 font-medium mt-0.5">
                            العميل: <span className="font-bold text-charcoal">{order.customerName}</span> • محافظة {order.city}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-left">
                          <p className="text-[11px] text-gray-500">إجمالي الطلب:</p>
                          <p className="text-sm font-black text-[#004D95] font-mono">
                            {order.total.toLocaleString('ar-EG')} ج.م
                          </p>
                        </div>
                        <ChevronRight className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
                      </div>
                    </div>

                    {/* Order Timeline Progress */}
                    <div className="p-4 sm:p-6 bg-white space-y-6">
                      
                      {isCancelled ? (
                        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-rose-800 text-xs font-bold">
                          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                          <div>
                            <p className="font-black text-sm">تم إلغاء هذا الطلب</p>
                            <p className="text-rose-700 font-medium mt-0.5">تم إلغاء الطلب بناءً على رغبتكم أو تعذر الوصول. يمكنك التواصل مع خدمة العملاء للمساعدة.</p>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs font-black text-charcoal mb-4 flex items-center gap-1.5">
                            <Truck className="w-4 h-4 text-[#004D95]" />
                            <span>مراحل تتبع الشحنة:</span>
                          </p>

                          {/* Desktop & Mobile Timeline */}
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 relative">
                            {steps.map((step, idx) => {
                              const isCompleted = idx <= currentIndex;
                              const isCurrent = idx === currentIndex;
                              const Icon = step.icon;

                              return (
                                <div 
                                  key={step.key}
                                  className={`relative p-3.5 rounded-2xl border transition-all ${
                                    isCurrent
                                      ? 'bg-[#004D95]/5 border-[#004D95] shadow-sm'
                                      : isCompleted
                                      ? 'bg-emerald-50/50 border-emerald-200'
                                      : 'bg-gray-50/60 border-gray-200 opacity-60'
                                  }`}
                                >
                                  <div className="flex sm:flex-col items-center sm:items-start gap-2.5">
                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 font-bold ${
                                      isCurrent
                                        ? 'bg-[#004D95] text-white animate-bounce'
                                        : isCompleted
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-gray-200 text-gray-500'
                                    }`}>
                                      <Icon className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <p className={`text-xs font-extrabold ${
                                        isCurrent ? 'text-[#004D95]' : isCompleted ? 'text-emerald-900' : 'text-gray-600'
                                      }`}>
                                        {step.title}
                                      </p>
                                      <p className="text-[10px] text-gray-500 leading-tight mt-0.5">
                                        {step.desc}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Payment Badge & Delivery info */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-100 text-xs">
                        <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                          <p className="text-gray-500 text-[11px] font-medium flex items-center gap-1">
                            <CreditCard className="w-3.5 h-3.5 text-[#004D95]" />
                            <span>طريقة وحالة الدفع:</span>
                          </p>
                          <div>
                            {order.paymentStatus === 'paid' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-50 text-emerald-800 border border-emerald-300">
                                💳 تم الدفع أونلاين (فواتيرك) ✅
                              </span>
                            ) : order.paymentMethod === 'fawaiterk' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-amber-50 text-amber-900 border border-amber-300">
                                💳 بانتظار إتمام الدفع أونلاين ⏳
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-blue-50 text-blue-900 border border-blue-300">
                                💵 الدفع عند الاستلام (كاش)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                          <p className="text-gray-500 text-[11px] font-medium flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#004D95]" />
                            <span>عنوان التوصيل المسجل:</span>
                          </p>
                          <p className="font-bold text-charcoal">
                            محافظة {order.city} - {order.address}
                          </p>
                        </div>
                      </div>

                      {/* Purchased Items Preview */}
                      {isExpanded && order.items && order.items.length > 0 && (
                        <div className="pt-2 border-t border-gray-100 space-y-2">
                          <p className="text-xs font-black text-charcoal">محتويات الشحنة ({order.items.length} منتجات):</p>
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {order.items.map((item, idx) => (
                              <div key={idx} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-xl text-xs">
                                <div className="flex items-center gap-2.5">
                                  {item.product?.image && (
                                    <img
                                      src={item.product.image}
                                      alt={item.product.name}
                                      className="w-10 h-10 rounded-lg object-cover border border-gray-200 bg-white shrink-0"
                                      referrerPolicy="no-referrer"
                                    />
                                  )}
                                  <div>
                                    <p className="font-bold text-charcoal">{item.product?.name || 'منتج موربيدو'}</p>
                                    <p className="text-[10px] text-gray-500">
                                      {item.selectedSize ? `المقاس: ${item.selectedSize} • ` : ''}الكمية: {item.quantity}
                                    </p>
                                  </div>
                                </div>
                                <span className="font-bold font-mono text-[#004D95]">
                                  {((item.product?.price || 0) * item.quantity).toLocaleString('ar-EG')} ج.م
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Action buttons footer for the order */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
                        <a
                          href={`https://wa.me/201034462884?text=${encodeURIComponent(
                            `مرحباً خدمة عملاء موربيدو، أود الاستفسار عن حالة طلبي رقم #${order.id} باسم ${order.customerName}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>استفسار واتساب عن الطلب</span>
                        </a>

                        {onOpenWarranty && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenWarranty();
                            }}
                            className="bg-[#004D95]/10 hover:bg-[#004D95]/20 text-[#004D95] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-[#49B2A4]" />
                            <span>تفعيل ضمان منتجات هذا الطلب</span>
                          </button>
                        )}
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500 shrink-0">
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#004D95]" />
            <span>خدمة العملاء: 01034462884</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl font-bold transition-all cursor-pointer"
          >
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
}
