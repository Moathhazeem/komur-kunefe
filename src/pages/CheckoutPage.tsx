import { MIN_REDEMPTION_GOODS } from '../club/types';
import React, { useEffect, useState } from 'react';
import { ShoppingBag, ArrowLeft, Trash2, Plus, Minus, MapPin, CheckCircle2, MessageCircle, Printer, User } from 'lucide-react';
import { CartItem, Order, Offer, Product, StoreSettings } from '../types';
import { api } from '../services/api';
import { PaymentModal, PaymentResult } from '../components/PaymentModal';
import { ReceiptPrintModal } from '../components/ReceiptPrintModal';
import { MenuProductThumbnail } from '../components/MenuProductThumbnail';
import { resolveMenuProductImage, resolveOrderItemImage } from '../utils/menuArtwork';
import { MAX_TRAYS, trayQuantity } from '../tray/model';
import { useAuth } from '../contexts/AuthContext';
import { readVoucher, clearVoucher, remainingTime, type Voucher } from '../geo/voucher';

interface CheckoutPageProps {
  cart: CartItem[];
  products?: Product[];
  settings: StoreSettings | null;
  onEditTray: (id: string) => void;
  onUpdateQuantity: (index: number, quantity: number) => void;
  onRemoveItem: (index: number) => void;
  onClearCart: () => void;
  onNavigate: (tab: string) => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  cart,
  products,
  settings,
  onEditTray,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onNavigate,
}) => {
  // Signed-in customers use their saved profile name; guests enter their full name.
  const { user, club, refresh } = useAuth();
  const [blocks,setBlocks]=useState(0);
  const requestKey=React.useRef<string | undefined>(undefined);
  useEffect(()=>{if(user)void refresh();},[user?.id,refresh]);
  const [customerName, setCustomerName] = useState('');
  useEffect(() => {
    if (user?.name) setCustomerName(user.name);
  }, [user?.name]);
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [pickupTime, setPickupTime] = useState('خلال 20-30 دقيقة');
  const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>(() => localStorage.getItem('komur_fulfillment') === 'delivery' ? 'delivery' : 'pickup');
  const [notes, setNotes] = useState(user?.dietaryNotes || '');
  const [deliveryAddress, setDeliveryAddress] = useState(user?.addresses[0] || '');

  useEffect(() => {
    localStorage.setItem('komur_fulfillment', fulfillment);
  }, [fulfillment]);

  // State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Offer | null>(null);
  const [geoVoucher,setGeoVoucher]=useState<Voucher|null>(readVoucher);
  const [useGeo,setUseGeo]=useState(false);
  const [geoClock,setGeoClock]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>{setGeoClock(Date.now());setGeoVoucher(readVoucher());},1000);return()=>clearInterval(timer);},[]);
  const geoActive=useGeo&&geoVoucher&&geoVoucher.expiresAt>geoClock?geoVoucher:null;
  const [offers, setOffers] = useState<Offer[]>([]);
  useEffect(() => { api.getOffers().then(setOffers).catch(() => setOffers([])); }, []);

  // Delivery is a single order-level fee, regardless of the number of delivered items.
  const subtotal = cart.reduce((sum, item) => sum + item.variant.price * item.quantity, 0);
  const deliveryFee = fulfillment === 'delivery' ? 15 : 0;
  const discountAmount = Math.round(subtotal * (geoActive?15:appliedCoupon?.discountPercent??0)) / 100;
  const goods=Math.max(0,subtotal-discountAmount);
  const remaining = Math.max(0, Math.round((MIN_REDEMPTION_GOODS - goods) * 100) / 100);
  const maxBlocks=club?.rules.enabled && remaining === 0 ? Math.max(0,Math.min(Math.floor(club.member.balance/club.rules.block),Math.floor(goods/club.rules.value))) : 0;
  const used=Math.min(maxBlocks,blocks);
  const rewardDiscount=used*(club?.rules.value??0);
  const embersSpent=used*(club?.rules.block??0);
  const total=goods-rewardDiscount+deliveryFee;
  useEffect(()=>{requestKey.current=undefined;},[cart,customerPhone,customerName,fulfillment,deliveryAddress,notes,pickupTime,appliedCoupon,embersSpent,geoActive?.token]);
  const applyCoupon = () => {
    setUseGeo(false);
    const code = couponCode.trim().toUpperCase();
    const today = new Date().toISOString().slice(0, 10);
    const offer = offers.find((item) => item.type === 'coupon' && item.isActive && item.couponCode?.toUpperCase() === code && item.discountPercent > 0 && item.discountPercent <= 100 && (!item.startDate || item.startDate <= today) && (!item.endDate || item.endDate >= today));
    if (!offer) { setAppliedCoupon(null); setCouponMessage('الكوبون مش شغّال أو مش متاح الآن'); return; }
    setAppliedCoupon(offer);
    setCouponMessage(`اتطبّق خصم ${offer.discountPercent}%`);
  };

  // Detect UTM source from URL query parameter
  const getTrafficSource = (): 'website' | 'instagram' | 'facebook' | 'whatsapp' => {
    const params = new URLSearchParams(window.location.search);
    const utm = (params.get('utm_source') || '').toLowerCase();
    if (utm.includes('insta')) return 'instagram';
    if (utm.includes('face') || utm.includes('fb')) return 'facebook';
    if (utm.includes('wa') || utm.includes('what')) return 'whatsapp';
    return 'website';
  };

  const handleOpenPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if(useGeo&&!geoActive){setUseGeo(false);alert('انتهى خصم جمر. راجع المجموع قبل المتابعة.');return;}
    if ((!user && customerName.trim().split(/\s+/).filter(Boolean).length < 2) || !customerPhone.trim()) {
      alert(!user && customerName.trim().split(/\s+/).filter(Boolean).length < 2 ? 'اكتب اسمك الكامل ورقم التليفون عشان نكمل' : 'اكتب رقم التليفون عشان نكمل');
      return;
    }
    setShowPaymentModal(true);
  };

  const handlePaymentConfirmed = async (result: PaymentResult) => {
    setShowPaymentModal(false);
    if(useGeo&&(!geoActive||geoActive.expiresAt<=Date.now())){setUseGeo(false);alert('انتهى خصم جمر. راجع المجموع قبل المتابعة.');return;}
    setIsSubmitting(true);

    try {
      if (user) requestKey.current ??= crypto.randomUUID();
      const newOrder = await api.createOrder({
        requestKey:requestKey.current, embersSpent, rewardDiscount,

        customerName: customerName.trim(),
        fulfillment,
        deliveryAddress: fulfillment === 'delivery' ? deliveryAddress.trim() : undefined,
        customerPhone: customerPhone.trim(),
        pickupTime,
        notes: notes.trim(),
        items: cart.map((i) => ({
          tray: i.tray,
          productId: i.product.id,
          name: i.product.name,
          category: i.product.category,
          variantId: i.variant.id,
          variantName: i.variant.name,
          price: i.variant.price,
          quantity: i.quantity,
          image: resolveMenuProductImage(i.product, products),
        })),
        total,
        subtotal,
        discountAmount,
        couponCode: geoActive?undefined:appliedCoupon?.couponCode,
        geoVoucher: geoActive?.token,
        paymentMethod: result.paymentMethod,
        paymentStatus: result.paymentStatus,
        transactionId: result.transactionId,
        source: getTrafficSource(),
      });

      if(geoActive)clearVoucher(geoActive.token);
      setPlacedOrder(newOrder);
      if(user)void refresh();
      setFulfillment('pickup');
      onClearCart();
    } catch (err: any) {
      alert(err.message || 'صار خطأ وإحنا بنحفظ الطلب. جرّب كمان مرة.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getWhatsAppOrderLink = (ord: Order) => {
    const lines = [
      `*طلب جديد من موقع كُومُر كُونافيه — كنافة ع الفحم* 🔥`,
      `*رقم الطلب:* ${ord.orderNumber}`,
      `*الاسم:* ${ord.customerName}`,
      `*الهاتف:* ${ord.customerPhone}`,
      `*موعد الاستلام:* ${ord.pickupTime}`,
      `---------------------`,
      `*الأصناف:*`,
      ...ord.items.map((i) => `• ${i.name} (${i.variantName}) × ${i.quantity} = ${i.price * i.quantity} ₪`),
      `---------------------`,
      ord.rewardDiscount ? `*خصم الجمرات:* ${ord.rewardDiscount} ₪` : '',
      `*المجموع النهائي:* ${ord.total} شيكل`,
      `*طريقة الدفع:* عند استلام الطلب`,
      ord.notes ? `*ملاحظات:* ${ord.notes}` : '',
      ord.fulfillment === 'delivery' ? `*عنوان التوصيل:* ${ord.deliveryAddress || ''} · رسوم التوصيل: ${ord.deliveryFee || 0} شيكل` : `\nاستلام من فرع رفيديا - الشارع الرئيسي، نابلس`,
    ].filter(Boolean);

    return `https://wa.me/${settings?.whatsapp || '970562606061'}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  // If order is placed successfully
  if (placedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-right space-y-8 animate-soft-slide-up">

        {/* Success Card */}
        <div className="bg-[#F7F0E5] border-2 border-[#DAB775]/50 rounded-[30px] p-6 sm:p-10 shadow-[0_20px_60px_rgba(53,36,26,.1)] space-y-6">
          <div className="text-center space-y-3">
            <div className="w-18 h-18 rounded-full bg-emerald-50 border-2 border-emerald-500 text-emerald-600 mx-auto flex items-center justify-center shadow-xs">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 font-heading">
              وصلنا طلبك بنجاح!
            </h1>
            <p className="text-sm sm:text-base text-slate-600">
              شكراً إنك اخترت <span className="text-[#C7652D] font-bold">Kömür Künefe — كنافة ع الفحم</span>.
            </p>
            <div className="pt-2">
              <span className="inline-block bg-[#F0E8DC] text-[#C7652D] border border-[#DAB775]/60 px-5 py-2 rounded-2xl text-xl font-black tracking-wider">
                رقم الطلب: {placedOrder.orderNumber}
              </span>
            </div>
          </div>

          {/* Live Order Tracker */}
          <div className="bg-orange-50/50 p-5 sm:p-6 rounded-2xl border border-orange-100 space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              متابعة حالة الطلب المباشرة
            </h3>

            {/* Steps visual */}
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="space-y-1.5">
                <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-black mx-auto flex items-center justify-center">
                  ✓
                </div>
                <span className="font-bold text-slate-800 block">جديد</span>
                <span className="text-[10px] text-slate-500">تم التأكيد</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-8 h-8 rounded-full bg-orange-500 text-white font-black mx-auto flex items-center justify-center animate-pulse shadow-xs">
                  2
                </div>
                <span className="font-bold text-orange-600 block">قيد التحضير</span>
                <span className="text-[10px] text-slate-500">على جمر الفحم</span>
              </div>

              <div className="space-y-1.5 opacity-60">
                <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 font-black mx-auto flex items-center justify-center">
                  3
                </div>
                <span className="font-bold text-slate-500 block">جاهز للاستلام</span>
                <span className="text-[10px] text-slate-400">في المحل</span>
              </div>

              <div className="space-y-1.5 opacity-60">
                <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 font-black mx-auto flex items-center justify-center">
                  4
                </div>
                <span className="font-bold text-slate-500 block">تم التسليم</span>
                <span className="text-[10px] text-slate-400">صحتين وهنا</span>
              </div>
            </div>
          </div>

          {/* Pickup Details & Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-1.5">
              <span className="text-slate-400 block">طريقة الاستلام:</span>
              <span className="font-bold text-slate-900 text-sm block">{placedOrder.fulfillment === 'delivery' ? 'توصيل' : 'استلام من المحل (فرع رفيديا)'}</span>
              {placedOrder.fulfillment === 'delivery' ? <span className="text-slate-600 block">العنوان: {placedOrder.deliveryAddress}</span> : <span className="text-slate-600 block">{settings?.branch || 'رفيديا - الشارع الرئيسي، نابلس، فلسطين'}</span>}
              <span className="text-orange-600 font-bold block pt-1">موعد الطلب: {placedOrder.pickupTime}</span>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-1.5">
              <span className="text-slate-400 block">بيانات الدفع والطلب:</span>
              <span className="font-bold text-slate-900 text-sm block">المجموع: {placedOrder.total} شيكل</span>
              <span className="text-slate-600 block">
                طريقة الدفع: الدفع عند استلام الطلب
              </span>
              <span className="text-emerald-700 font-bold block pt-1">الاسم: {placedOrder.customerName} ({placedOrder.customerPhone})</span>
            </div>
          </div>

          {/* Ordered Items Summary */}
          <div className="bg-white p-4 rounded-xl border border-[#35241A]/10 space-y-2.5 text-xs">
            <span className="text-slate-500 font-bold block">الأصناف المطلوبة ({placedOrder.items.length}):</span>
            <div className="divide-y divide-slate-100">
              {placedOrder.items.map((item, idx) => (
                <div key={`${item.productId}-${item.variantId}-${idx}`} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <MenuProductThumbnail
                      src={resolveOrderItemImage(item, products)}
                      alt={item.name}
                      isHealthySyrup={item.productId === 'healthy-syrup'}
                      className="h-11 w-11 shrink-0 rounded-xl border border-[#35241A]/10 bg-[#F0E8DC]"
                    />
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 block truncate">{item.name}</span>
                      <span className="text-[11px] text-slate-500 block">{item.variantName} × {item.quantity}</span>
                    </div>
                  </div>
                  <span className="font-bold text-orange-600 shrink-0">{item.price * item.quantity} ₪</span>
                </div>
              ))}
            </div>
          </div>

          {!!placedOrder.embersDue && <p className="font-bold text-center">بتكسب {placedOrder.embersDue} جمرة بعد استلام طلبك.</p>}
          {!!placedOrder.rewardDiscount && <p className="text-center">خصم الجمرات {placedOrder.rewardDiscount} ₪</p>}
          {/* Actions: Direct WhatsApp & Print */}
          <div className="space-y-3 pt-2">
            <a
              href={getWhatsAppOrderLink(placedOrder)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-xs"
            >
              <MessageCircle className="w-5 h-5 text-emerald-600" />
              <span>ابعت تفاصيل الطلب ع واتساب المحل (+970 562 606 061)</span>
            </a>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowPrintModal(true)}
                className="flex-1 py-3 px-4 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <Printer className="w-4 h-4 text-orange-600" />
                <span>عرض وطباعة إيصال الطلب</span>
              </button>

              <button
                onClick={() => {
                  setPlacedOrder(null);
                  onNavigate('menu');
                }}
                className="py-3 px-6 rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-bold transition-colors"
              >
                طلب صنف تاني
              </button>
            </div>
          </div>

        </div>

        {/* Print Modal */}
        <ReceiptPrintModal
          isOpen={showPrintModal}
          onClose={() => setShowPrintModal(false)}
          order={placedOrder}
          settings={settings}
        />
      </div>
    );
  }

  // If cart is empty
  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-20 h-20 rounded-full bg-orange-50 border border-orange-200 text-orange-500 mx-auto flex items-center justify-center">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 font-heading">
          سلتك فاضية الآن
        </h2>
        <p className="text-sm text-slate-500">
          تصفّح المنيو واختار اللي بشتهيه قلبك من أطيب أصناف الكنافة النابلسية المخبوزة ع الفحم!        </p>
        <button
          onClick={() => onNavigate('menu')}
          className="mt-4 px-8 py-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold text-sm shadow-md hover:scale-105 transition-all"
        >
          شوف المنيو الآن
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 text-right space-y-8 animate-soft-slide-up">

      {/* Page Title */}
      <div className="border-b border-orange-100 pb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 font-heading">
            سلة الطلب والدفع
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            طريقة الاستلام: {fulfillment === 'delivery' ? 'توصيل ع العنوان اللي رح تكتبه تحت' : 'استلام من الفرع (رفيديا)'}
          </p>
        </div>
        <button
          onClick={() => onNavigate('menu')}
          className="text-xs font-bold text-orange-600 hover:underline flex items-center gap-1"
        >
          <span>ضيف كمان أصناف</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

        {/* Left Col (7/12 on LG): Cart items & Customer Form */}
        <div className="lg:col-span-7 space-y-6">
          <fieldset className="rounded-[24px] border border-[#35241A]/10 bg-white p-4 sm:p-5 shadow-[0_12px_35px_rgba(53,36,26,.06)]">
            <legend className="px-2 text-base font-black text-slate-900">طريقة الاستلام للطلب بالكامل</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 p-4 ${fulfillment === 'pickup' ? 'border-[#C7652D] bg-[#F0E8DC]' : 'border-[#35241A]/10 bg-white hover:border-[#C7652D]/35'}`}>
                <span className="flex items-center gap-3"><input type="radio" name="order-fulfillment" value="pickup" checked={fulfillment === 'pickup'} onChange={() => setFulfillment('pickup')} className="h-5 w-5 accent-[#C7652D]" /><span className="text-sm font-black text-[#211814]">استلام من الفرع</span></span>
                <strong className="text-sm font-black text-[#C7652D]">0 ₪</strong>
              </label>
              <label className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 p-4 ${fulfillment === 'delivery' ? 'border-[#C7652D] bg-[#F0E8DC]' : 'border-[#35241A]/10 bg-white hover:border-[#C7652D]/35'}`}>
                <span className="flex items-center gap-3"><input type="radio" name="order-fulfillment" value="delivery" checked={fulfillment === 'delivery'} onChange={() => setFulfillment('delivery')} className="h-5 w-5 accent-[#C7652D]" /><span className="text-sm font-black text-[#211814]">توصيل</span></span>
                <strong className="text-sm font-black text-[#C7652D]">15 ₪ للطلب</strong>
              </label>
            </div>
            <p className="mt-3 text-xs text-slate-500">رسوم التوصيل بتنضاف مرة وحدة ع الطلب كامل.</p>
          </fieldset>

          {/* Cart Items List */}
          <div className="bg-white border border-[#35241A]/10 rounded-[24px] p-4 sm:p-6 space-y-4 shadow-[0_12px_35px_rgba(53,36,26,.06)]">
            <h3 className="text-base font-bold text-slate-900 font-heading flex items-center justify-between">
              <span>الأصناف المختارة ({cart.length})</span>
              <button
                onClick={onClearCart}
                className="text-xs text-slate-400 hover:text-red-500 font-normal transition-colors"
              >
                تفريغ السلة
              </button>
            </h3>

            <div className="divide-y divide-slate-100 space-y-3 pt-1">
              {cart.map((item, idx) => (
                <div key={idx} className={`pt-3 first:pt-0 flex items-center justify-between gap-3 ${item.tray ? 'flex-wrap' : ''}`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <MenuProductThumbnail
                      src={resolveMenuProductImage(item.product, products)}
                      alt={item.product.name}
                      isHealthySyrup={item.product.id === 'healthy-syrup'}
                      className="h-14 w-14 shrink-0 rounded-xl border border-[#35241A]/10 bg-[#F0E8DC]"
                    />
                    <div className="space-y-0.5 min-w-0">
                      <h4 className="text-sm font-bold text-slate-800 font-heading truncate">
                        {item.product.name}
                      </h4>
                      <span className="text-xs text-orange-800 font-medium block break-words">
                        {item.variant.name} ({item.variant.price} ₪)
                      </span>
                      {item.tray && <button type="button" className="min-h-11 font-bold text-sm text-orange-900 underline" onClick={() => onEditTray(item.tray!.id)}>تعديل الصينية</button>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3">
                    {/* Quantity controls */}
                    <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
                      <button
                        onClick={() => onUpdateQuantity(idx, item.quantity - 1)}
                        className="min-w-[36px] min-h-[36px] p-2 flex items-center justify-center hover:text-slate-900 text-slate-500 active:scale-95 transition-all"
                        aria-label="إنقاص"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <output aria-label={'الكمية: ' + item.product.name} className="w-6 text-center text-xs font-bold text-slate-800">
                        <bdi key={item.quantity} className="cart-quantity">{item.quantity}</bdi>
                      </output>
                      <button
                        disabled={!!item.tray && trayQuantity(cart, item.tray.id) >= MAX_TRAYS}
                        onClick={() => onUpdateQuantity(idx, item.quantity + 1)}
                        className="min-w-[36px] min-h-[36px] p-2 flex items-center justify-center hover:text-slate-900 text-slate-500 active:scale-95 transition-all"
                        aria-label="زيادة"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-left min-w-[60px]">
                      <span className="text-sm font-bold text-orange-600">
                        {item.variant.price * item.quantity} ₪
                      </span>
                    </div>

                    <button
                      onClick={() => onRemoveItem(idx)}
                      className="min-w-[44px] min-h-[44px] p-2 flex items-center justify-center rounded-xl text-slate-300 hover:text-red-500 hover:bg-red-50 active:scale-95 transition-colors"
                      title="حذف"
                      aria-label="حذف الصنف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Customer Details Form */}
          <form id="checkout-form" onSubmit={handleOpenPayment} className="bg-white border border-[#35241A]/10 rounded-[24px] p-4 sm:p-6 space-y-4 shadow-[0_12px_35px_rgba(53,36,26,.06)]">
            <h3 className="text-base font-bold text-slate-900 font-heading flex items-center gap-2">
              <User className="w-4 h-4 text-orange-500" />
              <span>بيانات الاستلام والتواصل</span>
            </h3>

            <div className={`grid grid-cols-1 ${user ? '' : 'sm:grid-cols-2'} gap-4 text-sm`}>
              {!user && <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  الاسم الكامل <span className="text-orange-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: أحمد كنعان"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-100 rounded-xl px-3.5 py-2.5 text-slate-800 placeholder-slate-400 focus:outline-none transition-all"
                />
              </div>}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  رقم الهاتف أو الواتساب <span className="text-orange-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="059xxxxxxx أو 056xxxxxxx"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-100 rounded-xl px-3.5 py-2.5 text-slate-800 placeholder-slate-400 focus:outline-none transition-all dir-ltr text-right"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  موعد الاستلام المفضل
                </label>
                <select
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-100 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none transition-all"
                >
                  <option value="خلال 20-30 دقيقة">خلال 20-30 دقيقة (أسرع وقت)</option>
                  <option value="خلال 45 دقيقة">خلال 45 دقيقة</option>
                  <option value="خلال ساعة">خلال ساعة</option>
                  <option value="في وقت محدد الليلة (يرجى كتابته بالملاحظات)">في وقت محدد الليلة (اكتبه بالملاحظات)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ملاحظات للتحضير (اختياري)
                </label>
                <input
                  type="text"
                  placeholder="مثال: قطر خفيف، زيادة فستق، تقطيع مربعات..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-100 rounded-xl px-3.5 py-2.5 text-slate-800 placeholder-slate-400 focus:outline-none transition-all"
                />
              </div>
            </div>

            {fulfillment === 'delivery' && <div>
              <label htmlFor="delivery-address" className="mb-1 block text-xs font-bold text-slate-700">عنوان التوصيل <span className="text-orange-500">*</span></label>
              <textarea id="delivery-address" required value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} placeholder="المدينة، الحي، الشارع، وأقرب معلم" className="w-full min-h-[64px] resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100" rows={2} />
            </div>}
            {/* Pickup Policy Notice */}
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
              <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900">طريقة الاستلام: </strong>
                <span>
                  {fulfillment === 'delivery' ? 'رح نوصّل الطلب كامل، ورسوم التوصيل محسوبة مرة وحدة.' : 'استلام من المحل (فرع رفيديا - الشارع الرئيسي). رح نحمّرلك الكنافة ع الفحم عشان تكون بأعلى سخونة وقرمشة أول ما توصل.'}
                </span>
              </div>
            </div>

          </form>

        </div>

        {/* Right Col (5/12 on LG): Order Summary & Payment Button */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#17120F] text-[#F7F0E5] border border-[#DAB775]/20 rounded-[24px] p-6 space-y-5 sticky top-24 shadow-xl">
            <h3 className="text-lg font-bold text-[#F7F0E5] font-heading border-b border-white/10 pb-3">
              ملخص الطلب
            </h3>

            <div className="space-y-2.5 text-sm">
              <div className="rounded-xl border border-[#DAB775]/25 bg-white/5 p-3 space-y-2"><label className="block text-xs font-bold">كوبون الخصم</label><div className="flex gap-2"><input value={couponCode} onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setUseGeo(false); setAppliedCoupon(null); setCouponMessage(''); }} placeholder="KOMUR10" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white px-3 py-2 text-sm text-slate-900" /><button type="button" onClick={applyCoupon} className="rounded-lg bg-[#DAB775] px-4 py-2 text-xs font-black text-[#211814]">تطبيق</button></div>{couponMessage && <p className={`text-xs ${appliedCoupon ? 'text-emerald-300' : 'text-rose-300'}`}>{couponMessage}</p>}</div>
              <div className="flex justify-between text-[#BDAFA2]">
                <span>مجموع الأصناف ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
                <span className="font-bold text-[#F7F0E5]">{subtotal} ₪</span>
              </div>
              {club?.rules.enabled && <section className="kc kc-use" aria-label="جمراتي">
                <div className="kc-between"><b>نادي كُومُر</b><b>{club.member.balance} جمرة</b></div>
                {remaining > 0 ? <small aria-live="polite">باقي {remaining} ₪ لتوصل لحدّ الاستبدال ({MIN_REDEMPTION_GOODS} ₪ بعد الكوبون، بدون التوصيل).</small> : maxBlocks>0 ? <div className="kc-between">
                  <button type="button" disabled={used===0} aria-label="تقليل الاستبدال" onClick={()=>setBlocks(used-1)}><Minus size={18}/></button>
                  <span aria-live="polite">{used ? `خصم ${rewardDiscount} ₪ · ${embersSpent} جمرة`:`استبدل ${club.rules.block} بـ ${club.rules.value} ₪`}</span>
                  <button type="button" disabled={used>=maxBlocks} aria-label="زيادة الاستبدال" onClick={()=>setBlocks(used+1)}><Plus size={18}/></button>
                </div> : <small>كل {club.rules.block} جمرة بتعطيك {club.rules.value} ₪ خصم على الأصناف.</small>}
                <p>بتكسب {Math.floor((goods-rewardDiscount)*club.rules.rate)} جمرة عند الاستلام.</p>
              </section>}
              {!user && <button type="button" className="text-[#ffd795] underline min-h-11" onClick={()=>onNavigate('auth')}>سجّل دخولك لتجمع جمرات مع طلبك</button>}
              {geoVoucher&&geoVoucher.expiresAt>geoClock&&<button type="button" className="w-full rounded-lg border border-[#DAB775] p-3 text-sm font-bold text-[#DAB775]" onClick={()=>{setUseGeo(v=>!v);setAppliedCoupon(null);setCouponCode('');setCouponMessage('');}}>{geoActive?'إلغاء خصم جمر 15%':'استخدم خصم جمر 15%'} · <b dir="ltr">{remainingTime(geoVoucher,geoClock)}</b></button>}
              {geoActive&&<div className="flex justify-between text-emerald-300"><span>خصم جمر (15%)</span><span>−{discountAmount} ₪</span></div>}
              {appliedCoupon && <div className="flex justify-between text-emerald-300"><span>خصم {appliedCoupon.couponCode} ({appliedCoupon.discountPercent}%)</span><span>−{discountAmount} ₪</span></div>}
              <div className="flex justify-between text-[#BDAFA2]">
                <span>رسوم التجهيز والتغليف الفاخر</span>
                <span className="text-emerald-600 font-bold">مجاناً</span>
              </div>
              <div className="flex justify-between text-[#BDAFA2]">
                <span>التوصيل</span>
                <span className="text-xs text-orange-600 font-bold">{fulfillment === 'delivery' ? `توصيل (${deliveryFee} ₪ للطلب)` : 'استلام من الفرع (0 ₪)'}</span>
              </div>
              <div className="pt-3 border-t border-white/10 flex justify-between items-baseline">
                <span className="text-base font-bold text-[#F7F0E5]">المجموع النهائي:</span>
                <div className="text-left">
                  <span className="text-2xl font-black text-[#DAB775] font-heading">{total}</span>
                  <span className="text-xs font-bold text-slate-500 mr-1">شيكل</span>
                </div>
              </div>
            </div>

            {/* Pluggable Payment Provider Button */}
            <div className="pt-2 space-y-3">
              <button
                type="submit"
                form="checkout-form"
                disabled={isSubmitting}
                className="w-full py-4 rounded-full bg-[#C7652D] hover:bg-[#A94E20] text-white font-black text-base shadow-md shadow-[#C7652D]/20 flex items-center justify-center gap-2"
              >
                <span>متابعة وتأكيد الطلب</span>
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="text-center text-[11px] text-slate-400 space-y-1">
                <p>ما بنطلب بيانات بطاقة</p>
                <p>{fulfillment === 'delivery' ? 'رسوم التوصيل بتنحسب مرة وحدة للطلب' : 'الدفع عند الاستلام من فرع رفيديا'}</p>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* Payment Gateway Modal */}
      <PaymentModal
        isOpen={showPaymentModal}
        totalAmount={total}
        onClose={() => setShowPaymentModal(false)}
        onPaymentSuccess={handlePaymentConfirmed}
      />

    </div>
  );
};
