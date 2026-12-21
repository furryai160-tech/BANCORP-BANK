import React, { useMemo, useState } from 'react';
import {
  Calendar,
  DollarSign,
  ShoppingCart,
  Users,
  Star,
  BarChart3,
  Zap,
  Gift,
  TicketPercent,
  Package,
  Truck,
  ShieldCheck,
  Palette,
  Moon,
  ArrowLeft,
} from 'lucide-react';

interface AdminLuxuryOverviewProps {
  orders: any[];
  products: any[];
  reviews: any[];
  currentUserName?: string;
  onNavigateTab: (tabId: string) => void;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  pending: { label: 'معلق', cls: 'bg-[#FFF0DB] text-[#B86E00]' },
  reviewing: { label: 'قيد المراجعة', cls: 'bg-[#EDE9FE] text-[#6D28D9]' },
  delivering: { label: 'قيد التوصيل', cls: 'bg-[#E0F2FE] text-[#0369A1]' },
  delivered: { label: 'تم التسليم', cls: 'bg-[#DCFCE7] text-[#15803D]' },
  cancelled: { label: 'ملغي', cls: 'bg-[#F1F5F9] text-[#64748B]' },
};

const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function SalesChart({ data }: { data: { day: string; value: number }[] }) {
  const [hoverIdx, setHoverIdx] = useState<number>(data.length > 5 ? 5 : 0);
  const maxVal = Math.max(30000, ...data.map((d) => d.value));
  const w = 520;
  const h = 210;
  const padX = 38;
  const padTop = 26;
  const padBot = 30;
  const innerW = w - padX * 2;
  const innerH = h - padTop - padBot;

  const pts = data.map((d, i) => ({
    ...d,
    x: padX + (i / Math.max(1, data.length - 1)) * innerW,
    y: padTop + (1 - d.value / maxVal) * innerH,
  }));

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${h - padBot} L ${pts[0].x} ${h - padBot} Z`;
  const ticks = [0, Math.round(maxVal / 3), Math.round((maxVal * 2) / 3), maxVal];

  return (
    <div className="w-full" dir="ltr">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[210px] overflow-visible">
        <defs>
          <linearGradient id="overviewAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0E88C7" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#65BFC6" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => {
          const y = padTop + (1 - tick / maxVal) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="#E2EDF5"
                strokeWidth="1"
                strokeDasharray={tick === 0 ? '0' : '4 4'}
              />
              <text x={padX - 8} y={y + 4} textAnchor="end" fill="#6B86A3" fontSize="10" fontWeight="600">
                {tick === 0 ? '0' : `${Math.round(tick / 1000)}k`}
              </text>
            </g>
          );
        })}
        <path d={areaPath} fill="url(#overviewAreaGrad)" />
        <path d={linePath} fill="none" stroke="#0E88C7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p, idx) => (
          <g key={p.day} onMouseEnter={() => setHoverIdx(idx)} className="cursor-pointer">
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === idx ? 7 : 4.5}
              fill="#075A8D"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <text x={p.x} y={h - 8} textAnchor="middle" fill="#4D6A88" fontSize="10.5" fontWeight="600">
              {p.day}
            </text>
            {hoverIdx === idx && (
              <g>
                <rect x={p.x - 42} y={p.y - 32} width="84" height="22" rx="7" fill="#073B65" />
                <text x={p.x} y={p.y - 17} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
                  {Math.round(p.value).toLocaleString('en-US')} ج.م
                </text>
              </g>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function AdminLuxuryOverview({
  orders,
  products,
  reviews,
  currentUserName,
  onNavigateTab,
}: AdminLuxuryOverviewProps) {
  const totalSales = useMemo(
    () => orders.reduce((s, o) => s + (Number(o.total) || 0), 0),
    [orders]
  );

  const avgRating = useMemo(() => {
    if (!reviews || reviews.length === 0) return '4.9';
    return (reviews.reduce((s, r) => s + (Number(r.rating) || 5), 0) / reviews.length).toFixed(1);
  }, [reviews]);

  const weeklyData = useMemo(() => {
    const totals = [12000, 16500, 12500, 16000, 21500, 27400, 21800];
    if (orders.length > 0) {
      const realByDay: Record<number, number> = {};
      orders.forEach((o) => {
        const d = o.created_at ? new Date(o.created_at) : null;
        if (d && !isNaN(d.getTime())) {
          realByDay[d.getDay()] = (realByDay[d.getDay()] || 0) + (Number(o.total) || 0);
        }
      });
      if (Object.keys(realByDay).length > 0) {
        return DAYS_AR.map((day, idx) => ({ day, value: realByDay[idx] || 0 }));
      }
    }
    return ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map((day, i) => ({
      day,
      value: totals[i],
    }));
  }, [orders]);

  const todayLabel = new Date().toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-5 text-right animate-in fade-in duration-300">
      {/* 1. Hero Welcome Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-[#DCEFFA] dark:border-[#1E4770] bg-gradient-to-l from-[#EAF5FC] via-[#E4F2FB] to-[#FFFFFF] dark:from-[#0B233D] dark:via-[#0D2C4D] dark:to-[#071A2F] min-h-[185px] flex items-center shadow-[0_8px_28px_rgba(7,59,101,0.06)]">
        <img
          src="/themes/gfcgh-luxury/images/hero_bedroom_mattress_1797793697926.jpg"
          alt="Morbido Luxury Bedroom"
          className="hidden md:block absolute inset-y-0 left-0 w-[56%] h-full object-cover object-center"
        />
        <div className="hidden md:block absolute inset-0 bg-gradient-to-l from-[#EAF5FC] via-[#EAF5FC]/92 to-transparent dark:from-[#0B233D] dark:via-[#0B233D]/90 dark:to-transparent" />
        <div className="relative z-10 w-full px-6 sm:px-10 py-8 flex flex-col items-start">
          <h2 className="text-2xl sm:text-3xl font-black text-[#073B65] dark:text-white mb-1.5">
            مرحباً بك في لوحة تحكم موربيدو
          </h2>
          <p className="text-sm sm:text-base text-[#4D6A88] dark:text-[#A4C3DC] font-medium mb-4">
            {currentUserName ? `أهلاً ${currentUserName} — ` : ''}إدارة متجرك بكل سهولة واحترافية
          </p>
          <div className="inline-flex items-center gap-2 bg-white dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] px-4 py-2 rounded-full text-xs sm:text-sm font-bold text-[#073B65] dark:text-[#DCEFFA] shadow-xs">
            <Calendar className="w-4 h-4 text-[#075A8D] dark:text-[#65BFC6]" />
            <span>{todayLabel}</span>
          </div>
        </div>
      </section>

      {/* 2. 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'إجمالي المبيعات',
            value: `${Math.round(totalSales).toLocaleString('en-US')}`,
            unit: 'ج.م',
            delta: '+15%',
            icon: DollarSign,
            iconBg: 'bg-[#073B65]',
          },
          {
            label: 'إجمالي الطلبات',
            value: orders.length.toLocaleString('en-US'),
            unit: '',
            delta: '+8%',
            icon: ShoppingCart,
            iconBg: 'bg-[#075A8D]',
          },
          {
            label: 'المنتجات النشطة',
            value: products.length.toLocaleString('en-US'),
            unit: '',
            delta: '+12%',
            icon: Users,
            iconBg: 'bg-[#0E7490]',
          },
          {
            label: 'متوسط التقييمات',
            value: avgRating,
            unit: '/ 5',
            delta: '+0.2',
            icon: Star,
            iconBg: 'bg-[#1FA5C9]',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white rounded-2xl border border-[#E2EDF5] p-5 shadow-[0_6px_22px_rgba(7,59,101,0.04)] flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={`w-12 h-12 rounded-2xl ${kpi.iconBg} text-white flex items-center justify-center shadow-sm shrink-0`}>
                <kpi.icon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5" dir="ltr">
                  <span className="text-xl sm:text-2xl font-black text-[#073B65] dark:text-white tabular-nums">
                    {kpi.value}
                  </span>
                  {kpi.unit && <span className="text-xs font-bold text-[#4D6A88] dark:text-[#A4C3DC]">{kpi.unit}</span>}
                </div>
                <div className="text-xs font-bold text-[#4D6A88] dark:text-[#A4C3DC] truncate mt-0.5">{kpi.label}</div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-bold tabular-nums shrink-0" dir="ltr">
              ↑ {kpi.delta}
            </span>
          </div>
        ))}
      </section>

      {/* 3. Middle 3-Column Row */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Quick Management 2x3 */}
        <div className="xl:col-span-3 bg-white rounded-2xl border border-[#E2EDF5] p-5 shadow-[0_6px_22px_rgba(7,59,101,0.04)]">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4 text-[#075A8D]" />
            <h3 className="text-base font-black text-[#073B65]">إدارة سريعة</h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { tab: 'bulk_pricing', label: 'إدارة العروض', icon: Gift },
              { tab: 'coupons', label: 'كوبونات الخصم', icon: TicketPercent },
              { tab: 'products', label: 'إدارة المنتجات', icon: Package },
              { tab: 'users', label: 'إدارة المستخدمين', icon: Users },
              { tab: 'shipping', label: 'أسعار الشحن', icon: Truck },
              { tab: 'invoices', label: 'إعدادات الضمان', icon: ShieldCheck },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="p-3.5 rounded-2xl bg-[#F4F8FC] dark:bg-[#06182A] hover:bg-[#E4F2FB] dark:hover:bg-[#14395E] border border-[#DCEFFA] dark:border-[#1E4770] hover:border-[#65BFC6] flex flex-col items-center justify-center gap-2 text-center transition-all cursor-pointer"
              >
                <item.icon className="w-6 h-6 text-[#075A8D] dark:text-[#65BFC6]" strokeWidth={1.8} />
                <span className="text-[11px] font-bold text-[#073B65] dark:text-[#DCEFFA]">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 7-Day Sales Area Chart */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-[#E2EDF5] p-5 shadow-[0_6px_22px_rgba(7,59,101,0.04)] flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="w-4 h-4 text-[#075A8D]" />
            <h3 className="text-base font-black text-[#073B65]">المبيعات خلال آخر 7 أيام</h3>
          </div>
          <div className="flex-1 flex items-center">
            <SalesChart data={weeklyData} />
          </div>
        </div>

        {/* Recent Orders Table */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E2EDF5] p-5 shadow-[0_6px_22px_rgba(7,59,101,0.04)] flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-black text-[#073B65]">آخر الطلبات</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#075A8D] hover:underline cursor-pointer"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs min-w-[380px]">
              <thead>
                <tr className="text-[#6B86A3] border-b border-[#E2EDF5]">
                  <th className="text-right py-2 font-bold">رقم الطلب</th>
                  <th className="text-right py-2 font-bold">العميل</th>
                  <th className="text-right py-2 font-bold">المبلغ</th>
                  <th className="text-right py-2 font-bold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EDF5]">
                {orders.slice(0, 5).map((ord) => {
                  const st = STATUS_META[ord.status] || STATUS_META.pending;
                  return (
                    <tr key={ord.id} className="hover:bg-[#F7FAFD] transition-colors">
                      <td className="py-3 font-extrabold text-[#073B65] tabular-nums" dir="ltr">#{ord.id}</td>
                      <td className="py-3 font-semibold text-[#102F50] truncate max-w-[110px]">
                        {ord.customerName || ord.customer_name || 'عميل'}
                      </td>
                      <td className="py-3 font-bold text-[#073B65] tabular-nums">
                        {Math.round(Number(ord.total) || 0).toLocaleString('en-US')} ج.م
                      </td>
                      <td className="py-3">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[#6B86A3] font-semibold">
                      لا توجد طلبات مسجلة حالياً
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 4. Bottom 4 Feature Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            tab: 'security',
            title: 'إعدادات الأمان',
            desc: 'حماية متجرك وبياناتك',
            cta: 'إعدادات الأمان',
            icon: ShieldCheck,
          },
          {
            tab: 'reviews',
            title: 'إدارة التقييمات',
            desc: `مراجعة وإدارة آراء العملاء (${reviews.length})`,
            cta: 'عرض التقييمات',
            icon: Star,
          },
          {
            tab: 'designer_phrases',
            title: 'نصوص وبانرات الموقع',
            desc: 'تخصيص محتوى المتجر والسلايدر',
            cta: 'تعديل النصوص',
            icon: Moon,
            img: '/themes/gfcgh-luxury/images/sleep_advisor_banner_1797793699544.jpg',
          },
          {
            tab: 'themes',
            title: 'إدارة تصاميم الموقع',
            desc: 'تخصيص شكل متجرك وتصميمه',
            cta: 'إدارة التصاميم',
            icon: Palette,
          },
        ].map((card) => (
          <div
            key={card.title}
            className="relative rounded-2xl overflow-hidden border border-[#DCEFFA] dark:border-[#1E4770] bg-gradient-to-l from-[#EFF7FC] to-[#FFFFFF] dark:from-[#0B233D] dark:to-[#0F2F52] p-5 flex flex-col justify-between min-h-[148px] shadow-[0_6px_22px_rgba(7,59,101,0.04)]"
          >
            {card.img && (
              <>
                <img src={card.img} alt={card.title} className="absolute inset-0 w-full h-full object-cover object-left opacity-25 dark:opacity-20" />
                <div className="absolute inset-0 bg-gradient-to-l from-[#EFF7FC] via-[#EFF7FC]/85 to-transparent dark:from-[#0B233D] dark:via-[#0B233D]/85 dark:to-transparent" />
              </>
            )}
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div>
                <h4 className="text-base font-black text-[#073B65] dark:text-white">{card.title}</h4>
                <p className="text-xs text-[#4D6A88] dark:text-[#A4C3DC] mt-1 font-medium">{card.desc}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#06182A] border border-[#DCEFFA] dark:border-[#1E4770] text-[#075A8D] dark:text-[#65BFC6] flex items-center justify-center shrink-0 shadow-xs">
                <card.icon className="w-5 h-5" />
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab(card.tab)}
              className="relative z-10 self-start mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#073B65] hover:bg-[#075A8D] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <span className="text-white">{card.cta}</span>
              <ArrowLeft className="w-3.5 h-3.5 text-white" />
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
