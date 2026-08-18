import React from 'react';
import { X, Heart, ShoppingBag, Trash2, ArrowRight, Star, Bed } from 'lucide-react';
import { Product } from '../types';

interface FavoritesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  favorites: Product[];
  onRemoveFavorite: (product: Product) => void;
  onClearAllFavorites: () => void;
  onAddToCart: (product: Product) => void;
  onAddAllToCart: () => void;
  onOpenProductDetails: (product: Product) => void;
}

export default function FavoritesDrawer({
  isOpen,
  onClose,
  favorites,
  onRemoveFavorite,
  onClearAllFavorites,
  onAddToCart,
  onAddAllToCart,
  onOpenProductDetails,
}: FavoritesDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans dir-rtl text-right">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-fade-in"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-border-light relative z-10 animate-slide-left">
          
          {/* Drawer Header */}
          <div className="p-5 bg-gradient-to-r from-[#004D95] to-[#0F1E2E] text-white flex items-center justify-between border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-rose-400 shadow-inner">
                <Heart className="w-5 h-5 fill-rose-500 text-rose-500 animate-pulse" />
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight">قائمة المفضلة</h2>
                <p className="text-xs text-gray-300">
                  {favorites.length > 0 
                    ? `لديك ${favorites.length} منتج محفوض في المفضلة` 
                    : 'لم تقم بإضافة أي منتجات بعد'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-gray-300 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer"
              title="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Favorites Content List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 divide-y divide-gray-100">
            {favorites.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-4">
                <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center shadow-inner">
                  <Heart className="w-10 h-10 stroke-[1.5]" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-charcoal">قائمة المفضلة فارغة حالياً</h3>
                  <p className="text-xs text-muted-gray max-w-xs leading-relaxed">
                    اضغط على أيقونة القلب على أي من المراتب أو المخدات الفاخرة لحفظها هنا والعودة إليها لاحقاً!
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="bg-[#004D95] hover:bg-[#003C75] text-white font-bold text-xs px-6 py-3 rounded-xl shadow-lg transition-all active:scale-95 flex items-center gap-2 cursor-pointer mt-2"
                >
                  <Bed className="w-4 h-4" />
                  <span>تصفح منتجات النوم الآن</span>
                </button>
              </div>
            ) : (
              favorites.map((product) => (
                <div 
                  key={product.id}
                  className="pt-3 first:pt-0 flex items-center gap-3 bg-white hover:bg-gray-50/80 p-2 rounded-xl transition-all border border-transparent hover:border-gray-100 group"
                >
                  {/* Thumbnail Image */}
                  <div 
                    onClick={() => {
                      onOpenProductDetails(product);
                      onClose();
                    }}
                    className="w-20 h-20 rounded-xl overflow-hidden bg-gray-100 shrink-0 relative cursor-pointer border border-gray-200"
                  >
                    <img 
                      src={product.imageUrl} 
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                    {product.tag && (
                      <span className="absolute top-1 right-1 bg-amber-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded">
                        {product.tag}
                      </span>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 text-right space-y-1">
                    <h4 
                      onClick={() => {
                        onOpenProductDetails(product);
                        onClose();
                      }}
                      className="text-xs sm:text-sm font-bold text-charcoal truncate hover:text-[#004D95] cursor-pointer transition-colors"
                    >
                      {product.name}
                    </h4>

                    {product.rating && (
                      <div className="flex items-center gap-1 text-amber-500 text-[10px] font-bold">
                        <Star className="w-3 h-3 fill-amber-400 stroke-amber-400" />
                        <span>{product.rating}</span>
                      </div>
                    )}

                    <div className="flex items-baseline gap-2">
                      <span className="text-xs sm:text-sm font-black text-[#004D95]">
                        {product.price.toLocaleString('ar-EG')} ج.م
                      </span>
                      {Boolean(product.oldPrice && product.oldPrice > product.price) && (
                        <span className="text-[10px] text-gray-400 line-through">
                          {product.oldPrice.toLocaleString('ar-EG')} ج.م
                        </span>
                      )}
                    </div>


                    <div className="pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        className="bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-all shadow-sm active:scale-95 cursor-pointer"
                      >
                        <ShoppingBag className="w-3 h-3" />
                        <span>إضافة للسلة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveFavorite(product)}
                        className="text-gray-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                        title="حذف من المفضلة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Actions */}
          {favorites.length > 0 && (
            <div className="p-4 bg-gray-50 border-t border-border-light space-y-2">
              <button
                type="button"
                onClick={onAddAllToCart}
                className="w-full bg-[#004D95] hover:bg-[#003C75] text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>إضافة جميع المفضلة للسلة ({favorites.length})</span>
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={onClearAllFavorites}
                  className="text-rose-600 hover:text-rose-800 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الكل</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="text-gray-500 hover:text-gray-800 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <span>متابعة التسوق</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
