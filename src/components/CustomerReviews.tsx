import React, { useState, useEffect, useRef } from 'react';
import { 
  Star, 
  CheckCircle, 
  Quote, 
  ChevronRight, 
  ChevronLeft, 
  PlusCircle, 
  Sparkles, 
  X, 
  Send,
  ThumbsUp
} from 'lucide-react';
import { INITIAL_REVIEWS } from '../data';

export interface CustomerReview {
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
  reviews?: CustomerReview[];
  onAddReview?: (newReviews: CustomerReview[]) => void;
}

export default function CustomerReviews({ reviews, onAddReview }: CustomerReviewsProps) {
  const displayReviews: CustomerReview[] = (reviews && reviews.length > 0) ? reviews : INITIAL_REVIEWS;
  
  // Carousel Pagination State (6 reviews per page/slide)
  const ITEMS_PER_PAGE = 6;
  const totalPages = Math.max(1, Math.ceil(displayReviews.length / ITEMS_PER_PAGE));
  const [currentPage, setCurrentPage] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New review form state
  const [newName, setNewName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newProductName, setNewProductName] = useState('مرتبة رويال بوكت سوست فندقية');
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  // Auto-play timer
  useEffect(() => {
    if (!isAutoPlaying || totalPages <= 1) return;
    const interval = setInterval(() => {
      setCurrentPage((prev) => (prev + 1) % totalPages);
    }, 7500);
    return () => clearInterval(interval);
  }, [isAutoPlaying, totalPages]);

  const handlePrev = () => {
    setCurrentPage((prev) => (prev - 1 + totalPages) % totalPages);
  };

  const handleNext = () => {
    setCurrentPage((prev) => (prev + 1) % totalPages);
  };

  // Current slice of reviews
  const currentReviews = displayReviews.slice(
    currentPage * ITEMS_PER_PAGE,
    (currentPage + 1) * ITEMS_PER_PAGE
  );

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newComment.trim()) return;

    const newRev: CustomerReview = {
      id: Date.now().toString(),
      name: newName.trim(),
      location: newLocation.trim() || 'مصر',
      productName: newProductName.trim() || 'مستلزمات موربيدو الفندقية',
      rating: newRating,
      date: 'اليوم',
      comment: newComment.trim(),
      verified: true,
    };

    const updated = [newRev, ...displayReviews];
    if (onAddReview) {
      onAddReview(updated);
    } else {
      localStorage.setItem('morbido_reviews', JSON.stringify(updated));
    }

    setSubmittedSuccess(true);
    setTimeout(() => {
      setSubmittedSuccess(false);
      setIsModalOpen(false);
      setNewName('');
      setNewLocation('');
      setNewComment('');
      setCurrentPage(0);
    }, 1500);
  };

  return (
    <section 
      className="space-y-6 text-right select-none"
      onMouseEnter={() => setIsAutoPlaying(false)}
      onMouseLeave={() => setIsAutoPlaying(true)}
    >
      {/* Header with Title & Slider Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border-light pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-charcoal">
              آراء وتجارب عملاء موربيدو الفعليين
            </h2>
            <span className="bg-primary/10 text-primary text-xs font-extrabold px-2.5 py-0.5 rounded-full">
              {displayReviews.length} تقييم موثق
            </span>
          </div>
          <p className="text-[#5f5e5e] text-xs sm:text-sm mt-1">
            ثقة عملائنا هي سر نجاحنا. تقييمات حقيقية مسجلة من مشترين معتمدين للمراتب والمخدات الطبية.
          </p>
        </div>

        {/* Action Controls & Navigation Arrows */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          {/* Average Rating Badge */}
          <div className="hidden sm:flex items-center gap-2 bg-primary/10 text-primary px-3.5 py-1.5 rounded-xl text-right">
            <div>
              <p className="text-xs font-black">٤.٩ من ٥</p>
              <p className="text-[9px] text-muted-gray">متوسط التقييم</p>
            </div>
            <div className="flex text-amber-500">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-amber-500" />
              ))}
            </div>
          </div>

          {/* Navigation Arrows */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="التقييمات السابقة"
              className="w-10 h-10 rounded-xl border border-gray-200 bg-white hover:bg-primary hover:text-white hover:border-primary text-charcoal shadow-sm flex items-center justify-center transition-all cursor-pointer active:scale-95"
              title="الصفحة السابقة"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <span className="text-xs font-extrabold text-charcoal px-1.5 min-w-[50px] text-center">
              {currentPage + 1} / {totalPages}
            </span>

            <button
              type="button"
              onClick={handleNext}
              aria-label="التقييمات التالية"
              className="w-10 h-10 rounded-xl border border-gray-200 bg-white hover:bg-primary hover:text-white hover:border-primary text-charcoal shadow-sm flex items-center justify-center transition-all cursor-pointer active:scale-95"
              title="الصفحة التالية"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Reviews Grid (6 Reviews per slide) */}
      <div className="relative min-h-[380px]">
        <div 
          key={currentPage} 
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-in fade-in zoom-in-95 duration-300"
        >
          {currentReviews.map((rev) => (
            <div 
              key={rev.id} 
              className="bg-white rounded-2xl border border-border-light p-5 sm:p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 relative text-right group hover:border-primary/30"
              dir="rtl"
            >
              {/* Top quote icon */}
              <Quote className="absolute top-4 left-4 w-9 h-9 text-primary/5 group-hover:text-primary/10 transition-colors shrink-0" />

              <div className="space-y-3">
                {/* Stars & Date */}
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-gray-400 font-light">{rev.date || 'مؤخراً'}</span>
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
              <div className="border-t border-border-light pt-3.5 flex flex-col space-y-1">
                <div className="flex items-center justify-start gap-1.5 flex-row-reverse">
                  <span className="font-extrabold text-charcoal text-xs sm:text-sm">{rev.name}</span>
                  <span className="text-[11px] text-gray-400 font-light">({rev.location || 'مصر'})</span>
                </div>
                
                <div className="flex items-center justify-end gap-1 text-[10px] text-primary font-medium">
                  <span className="truncate max-w-[220px]">قيم: {rev.productName || 'مستلزمات موربيدو الطبية'}</span>
                  <CheckCircle className="w-3.5 h-3.5 text-primary shrink-0" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pagination Indicators / Bullets */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          {Array.from({ length: totalPages }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentPage(idx)}
              className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                currentPage === idx 
                  ? 'w-8 bg-primary shadow-sm' 
                  : 'w-2.5 bg-gray-300 hover:bg-gray-400'
              }`}
              aria-label={`انتقل إلى المجموعة ${idx + 1}`}
            />
          ))}
        </div>
      )}

      {/* Bottom Trust Banner + Add Review CTA */}
      <div className="bg-gradient-to-r from-[#1a1c1c] via-[#242727] to-primary text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row justify-between items-center gap-4 shadow-sm">
        <div className="text-right space-y-1">
          <div className="flex items-center gap-2 justify-end">
            <h4 className="font-black text-sm sm:text-base text-white">هل قمت بتجربة منتجات موربيدو؟</h4>
            <Sparkles className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-xs text-gray-300 leading-relaxed font-light">
            شاركنا رأيك وتجربتك الحقيقية وساعد العملاء الجدد في اختيار أفضل مستلزمات النوم الفندقية.
          </p>
        </div>

        <button 
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="bg-white text-primary hover:bg-primary-light hover:text-white px-6 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm shrink-0 cursor-pointer transition-all shadow-md hover:scale-105 active:scale-95 flex items-center gap-2"
        >
          <PlusCircle className="w-4 h-4" />
          <span>أضف تقييمك الآن</span>
        </button>
      </div>

      {/* Add Review Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative animate-in fade-in zoom-in-95 text-right border border-gray-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-full text-gray-400 hover:text-charcoal hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-primary mb-1">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h3 className="font-black text-lg text-charcoal">مشاركة تجربة وتقييم عميل</h3>
            </div>
            <p className="text-xs text-muted-gray mb-5">
              رأيك يهمنا جداً! أضف تقييمك ليظهر فوراً في قسم آراء وتجارب العملاء.
            </p>

            {submittedSuccess ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-6 rounded-2xl text-center space-y-2">
                <CheckCircle className="w-10 h-10 text-emerald-600 mx-auto" />
                <h4 className="font-extrabold text-base">تمت إضافة تقييمك بنجاح!</h4>
                <p className="text-xs text-emerald-700">شكراً لمشاركتك القيمة مع عائلة موربيدو.</p>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">الاسم الكريم *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="مثال: أ/ أحمد محمود"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-charcoal focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-charcoal mb-1">المحافظة / المنطقة</label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      placeholder="مثال: القاهرة - التجمع"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-charcoal focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-charcoal mb-1">المنتج الذي جربته</label>
                    <input
                      type="text"
                      value={newProductName}
                      onChange={(e) => setNewProductName(e.target.value)}
                      placeholder="مثال: مرتبة رويال بوكت سوست"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-charcoal focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">تقييمك (عدد النجوم)</label>
                  <div className="flex items-center gap-1.5 justify-end py-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setNewRating(star)}
                        className="p-1 cursor-pointer transition-transform hover:scale-125"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            star <= newRating 
                              ? 'text-amber-500 fill-amber-500' 
                              : 'text-gray-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="text-xs font-extrabold text-primary mr-2">
                      ({newRating} من 5 نجوم)
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">تفاصيل تجربتك ورأيك *</label>
                  <textarea
                    required
                    rows={3}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="اكتب تجربتك مع المنتج، جودة الخامات، وسرعة التوصيل..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-charcoal focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 bg-primary hover:bg-primary-hover text-white py-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all active:scale-98"
                  >
                    <Send className="w-4 h-4" />
                    <span>نشر التقييم الآن</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-3 rounded-xl border border-gray-200 text-charcoal text-xs font-bold hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
