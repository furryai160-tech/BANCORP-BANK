import React from 'react';
import { Star, CheckCircle, Quote, ThumbsUp } from 'lucide-react';
import { INITIAL_REVIEWS } from '../data';

interface Review {
  id: number | string;
  name: string;
  location: string;
  productName: string;
  rating: number;
  date: string;
  comment: string;
  verified: boolean;
}

interface CustomerReviewsProps {
  reviews?: any[];
}

export default function CustomerReviews({ reviews }: CustomerReviewsProps) {
  const displayReviews = (reviews && reviews.length > 0) ? reviews : INITIAL_REVIEWS;


  return (
    <section className="space-y-6 text-right">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border-light pb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-charcoal">
            آراء وتجارب عملاء موربيدو الفعليين
          </h2>
          <p className="text-[#5f5e5e] text-xs sm:text-sm mt-1">
            ثقة عملائنا هي سر نجاحنا. تقييمات حقيقية مسجلة من مشترين معتمدين للمراتب والمخدات الطبية.
          </p>
        </div>

        <div className="flex items-center gap-2.5 bg-primary/10 text-primary px-4 py-2 rounded-2xl">
          <div className="text-right">
            <p className="text-sm font-black">٤.٩ من ٥</p>
            <p className="text-[10px] text-muted-gray">متوسط تقييم العملاء</p>
          </div>
          <div className="flex text-amber-500">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="w-4 h-4 fill-amber-500" />
            ))}
          </div>
        </div>
      </div>

      {displayReviews.length === 0 ? (
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-8 text-center space-y-3">
          <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto text-primary shadow-sm border border-gray-100">
            <Star className="w-6 h-6 text-amber-500" />
          </div>
          <h3 className="font-bold text-charcoal text-base">لا توجد تقييمات مضافة حتى الآن</h3>
          <p className="text-muted-gray text-xs max-w-sm mx-auto leading-relaxed">
            كن أول من يشاركنا تجربته الحقيقية مع منتجات موربيدو الطبية والفندقية.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {displayReviews.map((rev) => (
            <div 
              key={rev.id} 
              className="bg-white rounded-2xl border border-border-light p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow relative text-right"
              dir="rtl"
            >
              {/* Top quote icon */}
              <Quote className="absolute top-4 left-4 w-10 h-10 text-primary/5 shrink-0" />

              <div className="space-y-3">
                {/* Stars & Date */}
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-gray-400 font-light">{rev.date || 'اليوم'}</span>
                  <div className="flex text-amber-500" dir="ltr">
                    {Array.from({ length: Math.min(5, Math.max(1, Number(rev.rating) || 5)) }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-500 stroke-amber-500" />
                    ))}
                  </div>
                </div>

                {/* Comment text */}
                <p className="text-xs sm:text-sm text-charcoal leading-relaxed font-light">
                  "{rev.comment}"
                </p>
              </div>

              {/* Author info & verified tag */}
              <div className="border-t border-border-light pt-4 flex flex-col space-y-1">
                <div className="flex items-center justify-start gap-1.5 flex-row-reverse">
                  <span className="font-extrabold text-charcoal text-xs sm:text-sm">{rev.name}</span>
                  <span className="text-xs text-gray-400 font-light">({rev.location || 'مصر'})</span>
                </div>
                
                <div className="flex items-center justify-end gap-1 text-[10px] text-primary font-medium">
                  <span>قيم: {rev.productName || 'مستلزمات موربيدو الطبية'}</span>
                  <CheckCircle className="w-3.5 h-3.5 text-primary shrink-0" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Trust reassurance banner below reviews */}
      <div className="bg-[#1a1c1c] text-white rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3 justify-end text-right">
          <div>
            <h4 className="font-extrabold text-sm sm:text-base text-primary-light">هل ترغب في مشاركة تجربتك معنا؟</h4>
            <p className="text-xs text-gray-400 leading-relaxed font-light">
              آراء عملائنا الكرام تساعدنا على مواصلة تطوير أفضل المراتب والمستلزمات الفندقية الطبية.
            </p>
          </div>
        </div>

        <button 
          onClick={() => alert('مرحباً بك! نرحب بمشاركتك لآرائك وتقييماتك على صفحتنا الرسمية أو عبر خدمة العملاء على الرقم 01034462884.')}
          className="bg-primary hover:bg-primary-hover text-white px-5 py-2.5 rounded-xl font-bold text-xs shrink-0 cursor-pointer transition-all hover:scale-105"
        >
          أضف تقييمك الآن
        </button>
      </div>
    </section>
  );
}
