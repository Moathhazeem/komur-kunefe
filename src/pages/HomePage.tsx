import React, { useState } from 'react';
import { ArrowLeft, ArrowUpLeft, BadgeCheck, Flame, Leaf, MapPin, Phone, Plus, ShoppingBag, Star } from 'lucide-react';
import type { Offer, Product, ProductVariant, Review, StoreSettings } from '../types';
import { getMenuArtwork } from '../utils/menuArtwork';
import './home.css';
import './home-identity.css';

interface HomePageProps {
  products: Product[];
  offers: Offer[];
  reviews: Review[];
  settings: StoreSettings | null;
  onNavigate: (tab: string) => void;
  onNavigateToProduct: (productId: string) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onOpenDeliverySurvey: () => void;
}

const categories = [
  { id: 'all', label: 'مختاراتنا' },
  { id: 'charcoal', label: 'كنافة على الجمر' },
  { id: 'nutella', label: 'شوكولاتة' },
  { id: 'oriental', label: 'حلويات شرقية' },
  { id: 'beverages', label: 'مشروبات' },
] as const;
const signatureIds = ['menu-mix', 'menu-3', 'menu-5', 'menu-6', 'menu-8'];
const benefits = [
  { Icon: Flame, title: 'على الجمر', text: 'نكهة بتحكي عن أصلها' },
  { Icon: Leaf, title: 'مكونات مختارة', text: 'نهتم بأدق التفاصيل' },
  { Icon: BadgeCheck, title: 'بطريقتنا الخاصة', text: 'من التحضير لأول لقمة' },
];
const priceText = (value: number) => new Intl.NumberFormat('ar-PS', { maximumFractionDigits: 2 }).format(value);

function ProductPhoto({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);
  const src = product.image || getMenuArtwork(product, 'hero').src;
  return src && !failed ? <img src={src} alt={product.name} loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <span className="kh-photo-fallback"><Flame size={32} aria-hidden="true" /><span>{product.name}</span></span>;
}

export const HomePage: React.FC<HomePageProps> = ({ products, offers, reviews, settings, onNavigate, onNavigateToProduct, onAddToCart, onOpenDeliverySurvey }) => {
  const [category, setCategory] = useState<string>('all');
  const [cartFeedback, setCartFeedback] = useState<string>('');
  const heroProduct = products.find(p => p.id === 'menu-mix');
  const heroPhoto = heroProduct?.image || '/media/product-photos/istanbul-mix.webp';
  const available = products.filter(p => p.isAvailable && p.basePrice > 0 && p.variants.some(v => v.price > 0));
  const signature = signatureIds.map(id => available.find(p => p.id === id)).filter((p): p is Product => !!p);
  const selected = category === 'all'
    ? [...signature, ...available.filter(p => !signatureIds.includes(p.id))].slice(0, 4)
    : available.filter(p => p.category === category).slice(0, 4);
  const now = Date.now();
  const offer = offers.find(o => o.isActive && (!o.startDate || Date.parse(o.startDate) <= now) && (!o.endDate || Date.parse(o.endDate + (o.endDate.length === 10 ? 'T23:59:59' : '')) >= now));
  const approvedReviews = reviews.filter(r => r.isApproved === true && !r.isDemo && r.comment?.trim()).slice(0, 3);
  const openProduct = (p: Product) => onNavigateToProduct(p.id);
  const quickOrder = (p: Product) => {
    const valid = p.variants.filter(v => v.price > 0);
    if (valid.length === 1 && !p.addOns?.length && !p.addOnGroups?.length && valid[0].takeawayPrice == null) {
      onAddToCart(p, valid[0], 1);
      setCartFeedback(p.name);
    } else openProduct(p);
  };
  const openHero = () => heroProduct?.isAvailable ? openProduct(heroProduct) : onNavigate('menu');
  return (
    <div className="kh-home" dir="rtl">
      <section className="kh-hero" aria-labelledby="kh-title">
        <div className="kh-hero-photo">
          <img src={heroPhoto} alt="كنافة اسطنبولية مكس بالفستق الحلبي" fetchPriority="high" decoding="async" />
          <div className="kh-photo-caption"><span className="kh-small-dot" /> من مطبخ كُومُر <span lang="tr" dir="ltr">KÖMÜR / 01</span></div>
        </div>
        <div className="kh-hero-copy">
          <p className="kh-kicker"><span /> كنافة على الجمر <bdi lang="tr">KÖMÜR KÜNEFE</bdi></p>
          <h1 id="kh-title">كنافة الجمر.<br /><em>بطعم أصيل.</em></h1>
          <p className="kh-lead">قرمشة ذهبية، فستق حلبي ونكهة الجمر اللي بتخلّي كل لقمة حكاية.</p>
          <div className="kh-actions"><button className="kh-button kh-button-gold" type="button" onClick={() => onNavigate('menu')}>اطلب الآن <ShoppingBag size={19} aria-hidden="true" /></button><button className="kh-button kh-button-outline" type="button" onClick={() => onNavigate('story')}>حكايتنا <ArrowLeft size={17} aria-hidden="true" /></button></div>
          {heroProduct?.isAvailable && heroProduct.basePrice > 0 && <button className="kh-hero-feature" type="button" onClick={openHero}><span><small>جرّب اليوم</small><strong>{heroProduct.name}</strong></span><span className="kh-hero-price">{priceText(heroProduct.basePrice)} ₪ <ArrowUpLeft size={16} aria-hidden="true" /></span></button>}
        </div>
      </section>
      <div className="kh-benefits kh-wrap">{benefits.map(({ Icon, title, text }) => <div key={title}><Icon size={27} strokeWidth={1.5} aria-hidden="true" /><span><strong>{title}</strong><small>{text}</small></span></div>)}</div>
      <section className="kh-wrap kh-section" id="home-featured" aria-labelledby="kh-menu-title">
        <div className="kh-section-head"><div><p className="kh-label">مختارات كُومُر <span lang="en">THE COLLECTION</span></p><h2 id="kh-menu-title">شو عبالك اليوم؟</h2></div><button className="kh-text-link" type="button" onClick={() => onNavigate('menu')}>كل المنيو <ArrowLeft size={18} aria-hidden="true" /></button></div>
        <div className="kh-categories" role="group" aria-label="تصنيف المنتجات">{categories.map(c => <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>{c.label}</button>)}</div>
        {selected.length ? <div className="kh-products">{selected.map(p => <article className="kh-product" key={p.id}><button type="button" className="kh-product-photo" onClick={() => openProduct(p)} aria-label={`عرض ${p.name}`}><ProductPhoto key={p.image} product={p} /><span className="kh-photo-arrow"><ArrowUpLeft size={18} aria-hidden="true" /></span></button><div className="kh-product-info"><h3><button type="button" onClick={() => openProduct(p)}>{p.name}</button></h3><div className="kh-product-bottom"><span className="kh-price">{p.variants.length > 1 || p.isInitialPrice ? <small>ابتداءً من </small> : null}{priceText(p.basePrice)} <b>₪</b></span><button type="button" className="kh-add" aria-label={`طلب ${p.name}`} onClick={() => quickOrder(p)}><Plus size={20} aria-hidden="true" /></button></div></div></article>)}</div> : <p className="kh-empty" role="status">ما في أصناف متاحة ضمن هالفئة حالياً. جرّب فئة ثانية.</p>}
        {cartFeedback && <div className="kh-cart-feedback" role="status"><span>تمت إضافة {cartFeedback} إلى السلة</span><button type="button" onClick={() => onNavigate('checkout')}>عرض السلة <ArrowLeft size={16} aria-hidden="true" /></button></div>}
      </section>
      <section className="kh-wrap kh-story" aria-labelledby="kh-story-title"><div className="kh-story-image"><img src="/komur-hero.webp" alt="كنافة محضّرة على الجمر" loading="lazy" decoding="async" /></div><div className="kh-story-copy"><p className="kh-label">حكاية الجمر <span lang="en">OUR STORY</span></p><h2 id="kh-story-title">من أول شرارة<br />لآخر لقمة.</h2><p>{!settings?.isStoryDraft && settings?.ourStory ? settings.ourStory : 'في كُومُر، بنقدّم الكنافة على الجمر بطريقتنا الخاصة. كل تفصيلة إلها دور بالطعم، من القرمشة الذهبية للمكونات اللي بنختارها.'}</p><button className="kh-button kh-button-dark" type="button" onClick={() => onNavigate('story')}>اكتشف حكايتنا <ArrowLeft size={18} aria-hidden="true" /></button></div></section>
      <section className="kh-wrap kh-studio"><div><p className="kh-label">استوديو كُومُر <span lang="en">MAKE IT YOURS</span></p><h2>صينيتك، على ذوقك.</h2><p>اختار الحجم والحشوة والإضافات وخلّيها مناسبة لجَمعتك.</p><button type="button" className="kh-text-link" onClick={() => onNavigate('studio')}>صمّم صينيتك <ArrowLeft size={18} aria-hidden="true" /></button></div><img src="/media/kunafa-pistachio-hero.webp" alt="صينية كنافة بالفستق" loading="lazy" decoding="async" /></section>
      {offer && <section className="kh-wrap kh-offer"><div><p className="kh-label">عروض كُومُر</p><h2>{offer.title}</h2><p>{offer.description}</p></div><button className="kh-button kh-button-gold" type="button" onClick={() => onNavigate('offers')}>شوف العرض <ArrowLeft size={18} aria-hidden="true" /></button></section>}
      {!!approvedReviews.length && <section className="kh-wrap kh-section kh-reviews"><div className="kh-section-head"><div><p className="kh-label">من زبائننا</p><h2>الطعم بحكي عن حاله.</h2></div><button className="kh-text-link" type="button" onClick={() => onNavigate('reviews')}>كل الآراء <ArrowLeft size={18} aria-hidden="true" /></button></div><div className="kh-review-grid">{approvedReviews.map(r => <article key={r.id}><div className="kh-stars" aria-label={`${r.rating} من 5`}>{Array.from({length: Math.min(5, Math.max(0, Math.round(r.rating)))}, (_, i) => <Star key={i} size={16} fill="currentColor" aria-hidden="true" />)}</div><p>«{r.comment}»</p><strong>{r.customerName || r.userName || 'زبون كُومُر'}</strong></article>)}</div></section>}
      <section className="kh-wrap kh-visit"><div><p className="kh-label">نورتونا</p><h2>مستنيينكم في رفيديا.</h2><p><MapPin size={17} aria-hidden="true" /> {settings?.branch || 'رفيديا، نابلس، فلسطين'}</p>{settings?.hours && <p>{settings.hours}</p>}</div><div className="kh-visit-actions"><button className="kh-button kh-button-dark" type="button" onClick={() => onNavigate('contact')}>زورونا <ArrowLeft size={17} aria-hidden="true" /></button><a className="kh-button kh-button-light" href={`tel:${(settings?.phone || '+970562606061').replace(/[^\d+]/g, '')}`}><Phone size={17} aria-hidden="true" /> اتصل بنا</a><button type="button" className="kh-text-link" onClick={onOpenDeliverySurvey}>استفسر عن التوصيل</button></div></section>
    </div>
  );
};
