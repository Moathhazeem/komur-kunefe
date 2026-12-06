import React from 'react';
import { Clock3, Home, Phone, ShoppingBag, UtensilsCrossed } from 'lucide-react';

interface MobileNavProps {
  currentTab: string;
  cartCount: number;
  onNavigate: (tab: string) => void;
  onOpenCart: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ currentTab, cartCount, onNavigate, onOpenCart }) => (
  <nav className="safe-area-pb fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-[#17120F]/95 px-2 pt-2 text-[#F7F0E5] shadow-2xl backdrop-blur-xl md:hidden" aria-label="تنقل سريع">
    <div className="grid grid-cols-5 items-end gap-1">
      <button type="button" onClick={() => onNavigate('home')} aria-current={currentTab === 'home' ? 'page' : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border-0 bg-transparent px-1 text-[10px] font-bold shadow-none transition-colors active:border-transparent active:text-[#DAB775] active:shadow-none ${currentTab === 'home' ? 'text-[#DAB775]' : 'text-[#A99B90]'}`}>
        <Home className="h-5 w-5" /><span>الرئيسية</span>
      </button>
      <button type="button" onClick={() => onNavigate('menu')} aria-current={currentTab === 'menu' || currentTab === 'product-details' ? 'page' : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border-0 bg-transparent px-1 text-[10px] font-bold shadow-none transition-colors active:border-transparent active:text-[#DAB775] active:shadow-none ${currentTab === 'menu' || currentTab === 'product-details' ? 'text-[#DAB775]' : 'text-[#A99B90]'}`}>
        <UtensilsCrossed className="h-5 w-5" /><span>المنيو</span>
      </button>
      <button type="button" onClick={onOpenCart} className="relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border-0 bg-transparent px-1 text-[10px] font-bold text-[#A99B90] shadow-none transition-colors active:border-transparent active:text-[#DAB775] active:shadow-none" aria-label="عرض السلة" aria-haspopup="dialog">
        <span className="relative flex items-center justify-center">
          <ShoppingBag className="h-5 w-5" />
          {cartCount > 0 && <span className="absolute -right-3 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F7F0E5] px-1 text-[9px] font-black text-[#C7652D]">{cartCount}</span>}
        </span>
        <span>اطلب الآن</span>
      </button>
      <button type="button" onClick={() => onNavigate('track')} aria-current={currentTab === 'track' ? 'page' : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border-0 bg-transparent px-1 text-[10px] font-bold shadow-none transition-colors active:border-transparent active:text-[#DAB775] active:shadow-none ${currentTab === 'track' ? 'text-[#DAB775]' : 'text-[#A99B90]'}`}>
        <Clock3 className="h-5 w-5" /><span>تتبع طلبي</span>
      </button>
      <a href="https://wa.me/970562606061" target="_blank" rel="noopener noreferrer" className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border-0 bg-transparent text-[10px] font-bold text-[#77D6A6] shadow-none active:border-transparent active:text-[#DAB775] active:shadow-none">
        <Phone className="h-5 w-5" /><span>واتساب</span>
      </a>
    </div>
  </nav>
);
