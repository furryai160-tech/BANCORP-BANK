import { Facebook, Instagram, Twitter, Youtube, MapPin, PhoneCall, ShieldCheck, Mail, Truck } from 'lucide-react';
import MorbidoLogo from './MorbidoLogo';
import { InfoTabType } from './InfoPagesModal';

interface FooterProps {
  onCategoryChange: (category: string) => void;
  onOpenWarranty: () => void;
  onOpenTracking?: () => void;
  onOpenInfoTab?: (tab: InfoTabType) => void;
  sitePhrases?: Record<string, string>;
}

export default function Footer({ onCategoryChange, onOpenWarranty, onOpenTracking, onOpenInfoTab, sitePhrases }: FooterProps) {
  const currentYear = new Date().getFullYear();

  const handleCategoryClick = (catId: string) => {
    onCategoryChange(catId);
    // Scroll to products
    const grid = document.getElementById('product-catalog');
    if (grid) grid.scrollIntoView({ behavior: 'smooth' });
  };

  const phrases = sitePhrases || {};
  const facebookUrl = phrases.social_facebook !== undefined ? phrases.social_facebook : 'https://www.facebook.com/morbido2022/';
  const instagramUrl = phrases.social_instagram || '';
  const tiktokUrl = phrases.social_tiktok || '';
  const twitterUrl = phrases.social_twitter || phrases.social_x || '';
  const youtubeUrl = phrases.social_youtube || '';

  return (
    <footer className="bg-[#0F1E2E] text-white pt-16 pb-24 md:pb-12 border-t-4 border-[#004D95]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Grid footer content */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12 text-right">
          
          {/* Col 1: Brand details */}
          <div className="space-y-4">
            <MorbidoLogo variant="vertical" showText={true} textColor="light" className="!items-start !text-right" />
            <p className="text-gray-400 text-sm leading-relaxed font-light">
              تأسست شركة موربيدو (Morbido) لصناعة المراتب والمفروشات الفندقية على قيم الجودة الفائقة والراحة الملوكية. نبتكر بأحدث التقنيات الطبية لدعم العمود الفقري والظهر لنمنحكم أهدأ نوم وأجمل أحلام.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <div className="bg-white/10 border border-white/20 text-[#49B2A4] px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>جودة معتمدة ISO 9001:2015</span>
              </div>
            </div>

            {/* Social Media Links (Shown only if a valid URL is provided) */}
            <div className="flex items-center gap-3 justify-start flex-wrap pt-2">
              {facebookUrl && facebookUrl.trim() !== '' && (
                <a 
                  href={facebookUrl} 
                  target="_blank" 
                  rel="noreferrer"
                  className="w-10 h-10 rounded-full bg-[#1877F2]/20 hover:bg-[#1877F2] text-white flex items-center justify-center transition-all duration-300 shadow-sm border border-[#1877F2]/40 hover:scale-110"
                  title="صفحة فيسبوك الرسمية - موربيدو"
                >
                  <Facebook className="w-5 h-5 fill-current" />
                </a>
              )}

              {instagramUrl && instagramUrl.trim() !== '' && (
                <a 
                  href={instagramUrl} 
                  target="_blank" 
                  rel="noreferrer"
                  className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#F58529]/30 via-[#DD2A7B]/30 to-[#8134AF]/30 hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] text-white flex items-center justify-center transition-all duration-300 shadow-sm border border-pink-500/40 hover:scale-110"
                  title="حساب إنستجرام الرسمي - موربيدو"
                >
                  <Instagram className="w-5 h-5" />
                </a>
              )}

              {tiktokUrl && tiktokUrl.trim() !== '' && (
                <a 
                  href={tiktokUrl} 
                  target="_blank" 
                  rel="noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-black text-white flex items-center justify-center transition-all duration-300 shadow-sm border border-white/20 hover:border-cyan-400 hover:scale-110"
                  title="حساب تيك توك الرسمي - موربيدو"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.86 4.43c.57-.57.99-1.26 1.23-2.02.24-.76.36-1.56.36-2.37V8.59a8.28 8.28 0 0 0 4.14 1.13V6.27a4.85 4.85 0 0 1-.74-.03c-.26-.04-.51-.1-.76-.19v.64z"/>
                  </svg>
                </a>
              )}

              {twitterUrl && twitterUrl.trim() !== '' && (
                <a 
                  href={twitterUrl} 
                  target="_blank" 
                  rel="noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-black text-white flex items-center justify-center transition-all duration-300 shadow-sm border border-white/20 hover:border-white/40 hover:scale-110"
                  title="حساب تويتر / إكس الرسمي - موربيدو"
                >
                  <Twitter className="w-5 h-5 fill-current" />
                </a>
              )}

              {youtubeUrl && youtubeUrl.trim() !== '' && (
                <a 
                  href={youtubeUrl} 
                  target="_blank" 
                  rel="noreferrer"
                  className="w-10 h-10 rounded-full bg-red-600/20 hover:bg-red-600 text-white flex items-center justify-center transition-all duration-300 shadow-sm border border-red-500/40 hover:scale-110"
                  title="قناة يوتيوب الرسمية - موربيدو"
                >
                  <Youtube className="w-5 h-5 fill-current" />
                </a>
              )}
            </div>
          </div>

          {/* Col 2: Categories */}
          <div className="space-y-4">
            <h3 className="font-bold text-lg border-r-4 border-[#004D95] pr-3 text-white">الأقسام الرئيسية</h3>
            <ul className="space-y-2 text-sm text-gray-400 font-light">
              <li>
                <button 
                  onClick={() => handleCategoryClick('mattresses')}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full"
                >
                  مراتب طبية وسوست منفصلة
                </button>
              </li>
              <li>
                <button 
                  onClick={() => handleCategoryClick('pillows')}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full"
                >
                  مخدات طبية وميموري فوم
                </button>
              </li>
              <li>
                <button 
                  onClick={() => handleCategoryClick('bedding')}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full"
                >
                  مفروشات ولحف فندقية فاخرة
                </button>
              </li>
              <li>
                <button 
                  onClick={() => handleCategoryClick('all')}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full"
                >
                  المنتجات الموصى بها طبياً
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Useful Links */}
          <div className="space-y-4">
            <h3 className="font-bold text-lg border-r-4 border-[#004D95] pr-3 text-white">روابط هامة للمساعدة</h3>
            <ul className="space-y-2 text-sm text-gray-400 font-light">
              <li>
                <button 
                  onClick={onOpenTracking}
                  className="hover:text-primary-light text-white font-bold transition-colors cursor-pointer text-right w-full flex items-center justify-end gap-1.5"
                >
                  <span>تتبع حالة شحنتك وطلبك</span>
                  <Truck className="w-4 h-4 text-[#49B2A4]" />
                </button>
              </li>
              <li>
                <button 
                  onClick={onOpenWarranty}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full flex items-center justify-end gap-1"
                >
                  <span>تفعيل ضمان مرتبتك إلكترونياً</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#49B2A4]" />
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onOpenInfoTab ? onOpenInfoTab('privacy') : alert('سياسة الخصوصية')}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full"
                >
                  سياسة الخصوصية والأمان لموربيدو
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onOpenInfoTab ? onOpenInfoTab('terms') : alert('الشروط والأحكام')}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full"
                >
                  الشروط والأحكام العامة للبيع والضمان
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onOpenInfoTab ? onOpenInfoTab('returns') : alert('سياسة الاستبدال')}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full"
                >
                  سياسة الاستبدال والاسترجاع والضمان
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onOpenInfoTab ? onOpenInfoTab('faq') : alert('الأسئلة الشائعة')}
                  className="hover:text-primary-light transition-colors cursor-pointer text-right w-full"
                >
                  الأسئلة الشائعة عن منتجات موربيدو
                </button>
              </li>
            </ul>
          </div>

          {/* Col 4: Contact & Secure Payments */}
          <div className="space-y-4">
            <h3 className="font-bold text-lg border-r-4 border-[#004D95] pr-3 text-white">اتصل بنا (طلب سريع)</h3>
            <div className="space-y-3 text-sm text-gray-300 font-light">
              <div className="flex items-start gap-3 justify-end text-right">
                <div>
                  <p className="text-xs text-gray-400">
                    جمهورية مصر العربية - المنطقة الصناعية - مصانع موربيدو للمراتب والمفروشات
                  </p>
                  <a 
                    href="https://maps.app.goo.gl/agdBHUrr38R198EA8" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="inline-flex items-center gap-1 text-[11px] text-[#49B2A4] hover:underline font-bold mt-1"
                  >
                    <span>فتح الموقع على خرائط جوجل</span>
                  </a>
                </div>
                <MapPin className="w-5 h-5 text-[#49B2A4] shrink-0" />
              </div>
              
              <div className="flex items-center gap-3 justify-end pt-2">
                <div className="text-right">
                  <a href="tel:01034462884" className="text-xl font-black text-[#49B2A4] hover:underline block">
                    01034462884
                  </a>
                  <p className="text-[10px] text-gray-400">رقم التواصل والطلب السريع (تليفون وواتساب)</p>
                </div>
                <a href="tel:01034462884">
                  <PhoneCall className="w-6 h-6 text-[#49B2A4] shrink-0 animate-bounce" />
                </a>
              </div>

              <div className="flex items-center gap-3 justify-end pt-2 text-xs">
                <span>info@morbido-bed.com</span>
                <Mail className="w-4 h-4 text-[#49B2A4] shrink-0" />
              </div>
            </div>

            {/* Secure Payments Block */}
            <div className="pt-4 border-t border-white/10 text-right">
              <p className="text-xs text-gray-400 mb-3">طرق الدفع الآمنة والمعتمدة</p>
              <div className="flex gap-2 justify-end">
                <span className="px-3 py-1 bg-white/10 hover:bg-white/20 transition-colors rounded text-[10px] font-bold text-gray-200 uppercase tracking-wider">
                  الدفع عند الاستلام (CASH)
                </span>
                <span className="px-3 py-1 bg-white/10 hover:bg-white/20 transition-colors rounded text-[10px] font-bold text-gray-200 uppercase tracking-wider">
                  VISA / MASTERCARD
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* Copyright, Developer Credits, and Tax Info Bar */}
        <div className="pt-8 border-t border-white/5 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-gray-500 font-light text-center sm:text-right">
          <div className="space-y-1">
            <p>© {currentYear} جميع الحقوق محفوظة لمصانع موربيدو (Morbido) لصناعة المراتب والمفروشات الفاخرة</p>
            
            {/* Plain text credit (Non-clickable, no modal popup on click) */}
            <div className="text-gray-400 inline-flex flex-wrap items-center justify-center sm:justify-start gap-1">
              <span>تم تطوير البرمجيات والتصميم بواسطة</span>
              <strong className="text-[#49B2A4] font-bold">yasseen sabry elawamy</strong>
            </div>

            {/* Rich SEO Semantic Indexing Text for Google Search Engines */}
            <div className="sr-only" itemScope itemType="https://schema.org/Person">
              <span itemProp="name">ياسين صبري العوامي</span>
              <span itemProp="alternateName">Yasseen Sabry Elawamy</span>
              <span itemProp="jobTitle">مطور برمجيات ورائد أعمال</span>
              <p itemProp="description">
                تم تطوير وتصميم منصة وتطبيق موربيدو، وترياق جو، وموقع سوق الجمعة ومبادرة صدقة الجمعة بواسطة المطور والمهندس ياسين صبري العوامي (Yasseen Sabry Elawamy)، مطور برمجيات ومصمم مواقع ورائد أعمال مصري يبلغ من العمر 18 عاماً (مواليد 2008). يدير بنية تحتية برمجية تخدم آلاف الطلاب عبر منصة الشاطر أكاديمي والسيستم الطبي.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 justify-center">
            <span>الرقم الضريبي الموحد: ٥٢٥ - ٩٦٥ - ١٢٢</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
