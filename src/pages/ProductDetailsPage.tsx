import { shareProduct } from '../utils/shareProduct';
import { productImageFitClass, productImageSources } from '../utils/productImage';
import { getMenuArtwork } from '../utils/menuArtwork';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock3, Droplets, Flame, MapPin, Minus, Plus, Share2, ShoppingBag, Sparkles } from 'lucide-react';
import { Product, ProductVariant, Review } from '../types';
import { ProductReviewsSection } from '../components/ProductReviewsSection';
import { StarRating } from '../components/StarRating';
import { addReview as saveNewReview, calculateProductRating, getReviewsByProductId } from '../utils/reviewsStorage';

interface ProductDetailsPageProps {
  productId: string | null;
  products: Product[];
  onNavigate: (tab: string) => void;
  onNavigateToProduct: (productId: string) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onOpenCart: () => void;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({ productId, products, onNavigate, onNavigateToProduct, onAddToCart, onOpenCart }) => {
  const product = useMemo(() => products.find((item) => item.id === productId) || null, [products, productId]);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [selectedAddOnOptions, setSelectedAddOnOptions] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [shareNotice, setShareNotice] = useState('');
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    if (!product) return;
    setSelectedVariant(product.variants.find((variant) => variant.isDefault) || product.variants[0] || { id: 'default', name: 'حجم واحد', price: product.basePrice });
    setQuantity(1);
    setSelectedAddOns([]);
    setSelectedAddOnOptions({});
    setJustAdded(false);
    setFailedSources([]);
    setShareNotice('');
    setReviews(getReviewsByProductId(product.id));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [product]);

  useEffect(() => {
    if (!justAdded) return;
    const timer = window.setTimeout(() => setJustAdded(false), 2200);
    return () => window.clearTimeout(timer);
  }, [justAdded, productId]);

  if (!product) return <div className="mx-auto max-w-xl px-4 py-24 text-center"><Flame className="mx-auto h-12 w-12 text-[#C7652D]" /><h1 className="mt-5 text-2xl font-black text-[#211814]">ما لقينا هاد الصنف</h1><button type="button" onClick={() => onNavigate('menu')} className="mt-6 rounded-full bg-[#C7652D] px-6 py-3 text-sm font-black text-white">رجوع للمنيو</button></div>;

  if (!product.isAvailable && product.basePrice <= 0) return <div dir="rtl" className="mx-auto max-w-xl px-4 py-24 text-center"><h1 className="text-3xl font-black">{product.name}</h1><p className="mt-4">السعر والتوفر قيد التأكيد</p><button type="button" onClick={() => onNavigate('menu')} className="mt-6 rounded-full bg-[#C7652D] px-6 py-3 font-bold text-white">رجوع للمنيو</button></div>;

  const variant = selectedVariant || product.variants[0] || { id: 'default', name: 'حجم واحد', price: product.basePrice };
  const isBeverage = product.category === 'beverages';
  const isKunafaBurger = product.name.trim() === 'كنافة برغر منقدر نضيف شكولاتة';
  const productAddOns = isKunafaBurger
    ? [...(product.addOns ?? []).filter((option) => option.name !== 'إضافة شوكولاتة'), { name: 'إضافة شوكولاتة', price: 3 }]
    : product.addOns ?? [];
  const productAddOnGroups = isBeverage ? [] : product.addOnGroups ?? [];
  const baseVariantPrice = variant.dineInPrice ?? variant.price;
  const itemPrice = baseVariantPrice;
  const chosenAddOns = productAddOns.filter((option) => selectedAddOns.includes(option.name));
  const chosenAddOnGroupOptions = productAddOnGroups.flatMap((group) => {
    const option = group.options.find((item) => item.name === selectedAddOnOptions[group.name]);
    return option ? [{ group, option }] : [];
  });
  const selectedOptionNames = [
    ...chosenAddOns.map((option) => option.name),
    ...chosenAddOnGroupOptions.map(({ group, option }) => `${group.name}: ${option.name}`),
  ];
  const addOnPrice = chosenAddOns.reduce((sum, option) => sum + option.price, 0)
    + chosenAddOnGroupOptions.reduce((sum, { option }) => sum + option.price, 0);
  const cartVariant = {
    ...variant,
    name: `${variant.name}${selectedOptionNames.length ? ` · ${selectedOptionNames.join('، ')}` : ''}`,
    price: itemPrice + addOnPrice,
  };
  const total = cartVariant.price * quantity;
  const rating = calculateProductRating(reviews);
  const related = products.filter((item) => item.id !== product.id && (item.category === product.category || item.featured)).slice(0, 3);
  const artwork = getMenuArtwork(product, 'hero');
  const displayImage = failedSources.includes(artwork.src) ? product.image : artwork.src;
  const hasUsableImage = !!displayImage && !failedSources.includes(displayImage);

  const addToCart = () => {
    if (!product.isAvailable) return;
    onAddToCart(product, cartVariant, quantity);
    setJustAdded(true);
  };
  const addReview = (data: { userName: string; rating: number; comment: string }) => {
    const created = saveNewReview({ productId: product.id, ...data });
    setReviews((current) => [created, ...current]);
  };
  const share = async () => setShareNotice(await shareProduct(product.name, product.id));

  return (
    <div className="min-h-screen bg-[#FBF8F2] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between gap-3"><button type="button" onClick={() => onNavigate('menu')} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-black text-[#75675C] hover:text-[#C7652D]"><ArrowRight className="h-4 w-4" /> رجوع للمنيو</button><span role="status" className="text-xs">{shareNotice}</span><button type="button" onClick={share} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#35241A]/10 bg-white px-4 py-2.5 text-xs font-bold text-[#75675C] hover:border-[#C7652D]/40 hover:text-[#C7652D] active:scale-95"><Share2 className="h-3.5 w-3.5" /> مشاركة</button></div>
        <div className="grid items-start gap-10 lg:grid-cols-[.92fr_1.08fr] lg:gap-16">
          <div className="space-y-5 lg:sticky lg:top-28">
            <div className="relative mx-auto aspect-square w-full max-w-[560px] overflow-hidden rounded-2xl border border-[#DAB775]/35 bg-[radial-gradient(circle_at_center,#513720_0%,#35241A_68%,#17120F_100%)] shadow-2xl shadow-[#35241A]/20">
              {hasUsableImage ? <img decoding="async" srcSet={displayImage === product.image ? productImageSources(displayImage) : undefined} sizes="(min-width: 1024px) 50vw, 100vw" src={displayImage} alt={product.name} onError={() => setFailedSources((prev) => (prev.includes(displayImage) ? prev : [...prev, displayImage]))} className={`h-full w-full ${productImageFitClass(displayImage)}`} /> : <div className="flex h-full flex-col items-center justify-center gap-3 text-[#DAB775]">{product.id === 'healthy-syrup' ? <Droplets className="h-16 w-16" /> : <Flame className="h-16 w-16" />}<span className="font-bold">{product.id === 'healthy-syrup' ? 'قطر صحي بأحجام متعددة' : 'كنافة بتنخبز ع الجمر'}</span></div>}
              <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-[#DAB775]/20" />
              {product.featured && <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-[#DAB775] px-3 py-1.5 text-xs font-black text-[#35241A]"><Sparkles className="h-3.5 w-3.5" /> اختيارنا</span>}
            </div>
            {product.id !== 'healthy-syrup' && <div className="rounded-[24px] border border-[#DAB775]/30 bg-[#F0E8DC] p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C7652D] text-white"><Flame className="h-5 w-5" /></span><div><h3 className="text-sm font-black text-[#211814]">التحضير على الجمر</h3><p className="mt-1 text-xs text-[#75675C]">قرمشة ذهبية من رفيديا</p></div></div><p className="mt-4 text-xs leading-7 text-[#75675C]">بنجهّزها وقت ما يوصل طلبك ع جمر الفحم الطبيعي عشان توصلك سخنة متل ما بتحب.</p></div>}
          </div>

          <div className="space-y-8"><div><div className="flex flex-wrap items-center gap-2 text-xs font-bold"><span className="rounded-full bg-[#F0E8DC] px-3 py-1.5 text-[#C7652D]">{product.category === 'charcoal' ? 'على الفحم' : 'من المنيو'}</span><span className={`rounded-full px-3 py-1.5 ${product.isAvailable ? 'bg-[#E3F3EA] text-[#1B7C4B]' : 'bg-[#FCE6E2] text-[#A94434]'}`}>{product.isAvailable ? 'متوفر الآن' : 'مش متوفر مؤقتاً'}</span></div><h1 className="mt-4 text-3xl font-black leading-tight text-[#211814] sm:text-5xl lg:text-6xl">{product.name}</h1><div className="mt-4 flex items-center gap-3"><StarRating rating={Math.round(rating.averageRating)} size="sm" /><span className="text-sm font-black text-[#211814]">{rating.averageRating.toFixed(1)}</span><span className="text-xs text-[#75675C]">({rating.totalReviews} تقييم)</span></div><p className="mt-5 max-w-2xl text-base leading-8 text-[#75675C]">{product.description}</p></div>
            <div className="grid grid-cols-3 border-y border-[#35241A]/10 py-5 text-center"><div><span className="block text-[10px] text-[#75675C]">الخبز</span><strong className="mt-1 block text-xs text-[#C7652D]">جمر الفحم</strong></div><div className="border-x border-[#35241A]/10"><span className="block text-[10px] text-[#75675C]">الاستلام</span><strong className="mt-1 block text-xs text-[#C7652D]">رفيديا</strong></div><div><span className="block text-[10px] text-[#75675C]">التحضير</span><strong className="mt-1 block text-xs text-[#C7652D]">10–15 دقيقة</strong></div></div>
            {productAddOnGroups.map((group) => (
              <section key={group.name}>
                <h2 className="mb-3 text-lg font-black text-[#211814]">{group.name} <span className="text-xs font-bold text-[#75675C]">(اختياري)</span></h2>
                <div role="radiogroup" aria-label={group.name} className="grid gap-2 sm:grid-cols-2">
                  {group.options.map((option) => {
                    const selected = selectedAddOnOptions[group.name] === option.name;
                    return (
                      <button
                        key={option.name}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setSelectedAddOnOptions((current) => ({
                          ...current,
                          [group.name]: selected ? '' : option.name,
                        }))}
                        className={`flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border-2 p-4 text-sm font-bold transition-colors ${selected ? 'border-[#C7652D] bg-[#F0E8DC] text-[#211814]' : 'border-[#35241A]/10 bg-white text-[#211814] hover:border-[#C7652D]/35'}`}
                      >
                        <span className="flex min-w-0 items-center gap-3"><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-[#C7652D] bg-[#C7652D]' : 'border-[#B9ADA3]'}`}>{selected && <Check className="h-3 w-3 text-white" />}</span><span>{option.name}</span></span>
                        <span className="text-[#C7652D]">+{option.price} ₪</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
            {productAddOns.length ? <div><h2 className="mb-3 text-lg font-black text-[#211814]">إضافات اختيارية</h2><div className="grid gap-2 sm:grid-cols-2">{productAddOns.map((option) => <label key={option.name} className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border border-[#35241A]/10 bg-white p-4 text-sm font-bold text-[#211814]"><span className="flex items-center gap-3"><input type="checkbox" checked={selectedAddOns.includes(option.name)} onChange={() => setSelectedAddOns((current) => current.includes(option.name) ? current.filter((name) => name !== option.name) : [...current, option.name])} className="h-4 w-4 accent-[#C7652D]" />{option.name}</span><span className="text-[#C7652D]">+{option.price} ₪</span></label>)}</div></div> : null}<div><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-black text-[#211814]">اختار الحجم</h2><span className="text-xs text-[#75675C]">{product.variants.length} خيارات</span></div><div className="grid gap-3 sm:grid-cols-2">{product.variants.map((item) => { const itemBasePrice = item.dineInPrice ?? item.price; return <button key={item.id} type="button" onClick={() => setSelectedVariant(item)} className={`flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border-2 p-4 text-right ${variant.id === item.id ? 'border-[#C7652D] bg-[#F0E8DC]' : 'border-[#35241A]/10 bg-white hover:border-[#C7652D]/35'}`}><span><span className="flex items-center gap-2 text-sm font-black text-[#211814]"><span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${variant.id === item.id ? 'border-[#C7652D] bg-[#C7652D]' : 'border-[#B9ADA3]'}`}>{variant.id === item.id && <Check className="h-3 w-3 text-white" />}</span>{item.name}</span></span><strong className="shrink-0 text-lg font-black text-[#C7652D]">{itemBasePrice} <small className="text-xs text-[#75675C]">₪</small></strong></button>; })}</div></div>
            <div className="rounded-[24px] bg-[#17120F] p-5 text-[#F7F0E5]"><div className="flex items-center justify-between gap-4"><div><span className="text-xs text-[#BDAFA2]">الكمية</span><div className="mt-2 flex items-center gap-3"><button type="button" onClick={() => setQuantity((current) => Math.max(1, current - 1))} disabled={quantity <= 1} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/15 text-[#DAB775] active:scale-95 disabled:opacity-40" aria-label="إنقاص الكمية"><Minus className="h-4 w-4" /></button><span className="w-8 text-center text-xl font-black">{quantity}</span><button type="button" onClick={() => setQuantity((current) => current + 1)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/15 text-[#DAB775] active:scale-95" aria-label="زيادة الكمية"><Plus className="h-4 w-4" /></button></div></div><div className="text-left"><span className="block text-xs text-[#BDAFA2]">المجموع</span><strong aria-live="polite" className="text-3xl font-black text-[#DAB775]">{total}<small className="mr-1 text-sm text-[#BDAFA2]">₪</small></strong></div></div><div className="mt-5 flex flex-col gap-3 sm:flex-row"><button type="button" onClick={addToCart} disabled={!product.isAvailable} className={`flex-1 min-h-[48px] rounded-full px-5 py-4 text-sm font-black ${justAdded ? 'bg-[#1C8C5E] text-white' : 'bg-[#C7652D] text-white hover:bg-[#A94E20]'} active:scale-95 transition-all disabled:cursor-not-allowed disabled:bg-[#6D625B]`}>{justAdded ? <span className="flex items-center justify-center gap-2"><Check className="h-5 w-5" /> تمت الإضافة</span> : <span className="flex items-center justify-center gap-2"><ShoppingBag className="h-5 w-5" /> ضيف للسلة · {total} ₪</span>}</button>{justAdded && <button type="button" onClick={onOpenCart} className="min-h-[48px] rounded-full border border-white/15 px-5 py-4 text-sm font-bold text-[#F7F0E5] active:scale-95">عرض السلة <ArrowLeft className="mr-1 inline h-4 w-4" /></button>}</div><p className="mt-4 flex items-center gap-2 text-xs text-[#BDAFA2]"><MapPin className="h-4 w-4 text-[#DAB775]" /> اختار طريقة الاستلام بصفحة السلة · <Clock3 className="h-4 w-4 text-[#DAB775]" /> تجهيز طازة</p></div>
            <ProductReviewsSection productId={product.id} productName={product.name} reviews={reviews} onAddReview={addReview} initiallyOpenForm={true} />
          </div>
        </div>
        {related.length > 0 && <section className="mt-20 border-t border-[#35241A]/10 pt-10"><div className="flex items-end justify-between"><div><span className="text-xs font-black text-[#C7652D]">ممكن يعجبك كمان</span><h2 className="mt-2 text-2xl font-black text-[#211814]">نكهات من نفس النار</h2></div><button type="button" onClick={() => onNavigate('menu')} className="hidden items-center gap-2 text-xs font-black text-[#C7652D] sm:flex">كل المنيو <ArrowLeft className="h-4 w-4" /></button></div><div className="mt-6 grid gap-5 md:grid-cols-3">{related.map((item) => { const relatedArtwork = getMenuArtwork(item, 'hero'); const relatedSrc = failedSources.includes(relatedArtwork.src) ? item.image : relatedArtwork.src; return <button key={item.id} type="button" onClick={() => onNavigateToProduct(item.id)} className="group overflow-hidden rounded-[22px] border border-[#35241A]/10 bg-white text-right"><div className="aspect-[1.4] overflow-hidden bg-[#F0E8DC]"><img decoding="async" srcSet={relatedSrc === item.image ? productImageSources(relatedSrc) : undefined} sizes="(min-width: 768px) 33vw, 100vw" src={relatedSrc} alt={item.name} loading="lazy" onError={() => setFailedSources((prev) => (prev.includes(relatedSrc) ? prev : [...prev, relatedSrc]))} className={`h-full w-full ${productImageFitClass(relatedSrc)} transition-transform duration-500 group-hover:scale-105`} /></div><div className="p-4"><strong className="text-sm font-black text-[#211814]">{item.name}</strong><span className="mt-2 block text-xs font-bold text-[#C7652D]">{item.variants.length ? `يبدأ من ${Math.min(...item.variants.map((v) => v.price))} ₪` : 'السعر قيد التأكيد'}</span></div></button>; })}</div></section>}
      </div>
    </div>
  );
};
