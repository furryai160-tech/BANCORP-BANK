import React from 'react';
import { Award, ShieldCheck, CheckCircle2, FileCheck, Truck } from 'lucide-react';
// @ts-ignore
import isoBadgeImg from '../assets/images/iso_gold_seal_1785541198857.jpg';

interface ISOBannerProps {
  onOpenWarranty?: () => void;
  sitePhrases?: Record<string, string>;
}

export default function ISOBanner({ onOpenWarranty, sitePhrases }: ISOBannerProps) {
  // Option for Designer to completely hide this banner
  if (sitePhrases?.iso_banner_hidden === 'true') {
    return null;
  }

  const badgeTag = sitePhrases?.iso_banner_badge || 'علامة جودة معتمدة رسمياً | ISO 9001:2015';
  const bannerTitle = sitePhrases?.iso_banner_title || 'شهادة الجودة العالمية ISO 9001:2015 المعتمدة والتوصيل المجاني';
  const bannerDesc = sitePhrases?.iso_banner_desc || 'تخضع جميع مراتب ومفروشات موربيدو براند لأعلى معايير الجودة والتصنيع الفندقي العالمي مع شحن وتوصيل مجاني بالكامل والدفع بعد المعاينة والتجربة!';
  
  const feat1 = sitePhrases?.iso_banner_feat1 || 'توصيل مجاني والدفع بعد المعاينة';
  const feat2 = sitePhrases?.iso_banner_feat2 || 'ضمان معتمد صريح 10 سنوات';
  const feat3 = sitePhrases?.iso_banner_feat3 || 'خامات صحية ومطابقة للمواصفات';

  const hideImage = sitePhrases?.iso_banner_hide_image === 'true';
  const sealText = sitePhrases?.iso_banner_seal_text || 'مستند جودة موثق رسمياً';

  return (
    <section className="bg-gradient-to-br from-[#0F1E2E] via-[#003B73] to-[#071320] rounded-2xl sm:rounded-3xl p-4 sm:p-6 text-white shadow-xl relative overflow-hidden border border-[#49B2A4]/30 text-right my-5">
      {/* Decorative Glows */}
      <div className="absolute top-0 left-0 w-64 h-64 bg-[#49B2A4]/15 rounded-full blur-2xl -ml-20 -mt-20 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-2xl -mr-20 -mb-20 pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-4 sm:gap-6">
        
        {/* Text Content */}
        <div className="flex-1 space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 bg-amber-400/20 text-amber-300 border border-amber-400/40 px-3 py-1 rounded-full text-[11px] font-black shadow-sm">
            <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{badgeTag}</span>
          </div>

          <h2 className="text-lg sm:text-xl lg:text-2xl font-black text-white leading-tight">
            {bannerTitle}
          </h2>

          <p className="text-blue-100/90 text-xs sm:text-sm leading-relaxed font-normal">
            {bannerDesc}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md border border-white/15 rounded-lg px-3 py-1.5 text-xs font-bold text-amber-300 shadow-sm hover:bg-white/15 transition-all">
              <Truck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="whitespace-nowrap">{feat1}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md border border-white/15 rounded-lg px-3 py-1.5 text-xs font-bold text-[#6FE1D3] shadow-sm hover:bg-white/15 transition-all">
              <ShieldCheck className="w-3.5 h-3.5 text-[#49B2A4] shrink-0" />
              <span className="whitespace-nowrap">{feat2}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md border border-white/15 rounded-lg px-3 py-1.5 text-xs font-bold text-sky-200 shadow-sm hover:bg-white/15 transition-all">
              <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="whitespace-nowrap">{feat3}</span>
            </div>
          </div>
        </div>

        {/* Badge Image */}
        {!hideImage && (
          <div className="relative shrink-0 flex flex-col items-center justify-center">
            <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-gradient-to-b from-amber-300/30 via-[#004D95]/40 to-amber-500/10 p-1.5 border-2 border-amber-400/50 shadow-xl flex items-center justify-center relative">
              <img 
                src={isoBadgeImg} 
                alt="ISO 9001 Certified Quality Badge" 
                className="w-full h-full object-cover rounded-full border border-amber-400/30 shadow-inner"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="text-[10px] font-bold text-amber-300 mt-1.5 tracking-wider uppercase bg-[#0F1E2E]/80 px-2.5 py-0.5 rounded-full border border-amber-400/30 shadow-md">
              {sealText}
            </span>
          </div>
        )}

      </div>
    </section>
  );
}
