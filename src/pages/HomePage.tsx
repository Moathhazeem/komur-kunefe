import React, { useRef, useState } from 'react';
import { ArrowLeft, BadgeCheck, Flame, Leaf, MapPin, Phone, ShoppingCart, Star, Truck } from 'lucide-react';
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
const signatureIds = ['menu-8', 'menu-mix', 'menu-6', 'menu-5'];
const benefits = [
  { Icon: Truck, title: 'توصيل سريع', text: 'إلى باب منزلك' },
  { Icon: Flame, title: 'محضّرة على الجمر', text: 'بنكهة تقليدية فريدة' },
  { Icon: Leaf, title: 'مكونات طبيعية', text: 'فستق حلبي ومكونات مختارة' },
  { Icon: BadgeCheck, title: 'جودة عالية', text: 'نهتم بكل تفصيلة' },
];
const priceText = (value: number) => new Intl.NumberFormat('ar-PS', { maximumFractionDigits: 2 }).format(value);
const cleanCopy = (text: string) => text.replace(/[،,؛;.!؟?…«»]/g, '').replace(/\s+/g, ' ').trim();

function ProductPhoto({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);
  const src = product.image || getMenuArtwork(product, 'hero').src;
  return src && !failed ? <img src={src} alt={product.name} loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <span className="kh-photo-fallback"><Flame size={32} aria-hidden="true" /><span>{product.name}</span></span>;
}

export const HomePage: React.FC<HomePageProps> = ({ products, offers, reviews, settings, onNavigate, onNavigateToProduct, onAddToCart, onOpenDeliverySurvey }) => {
  const [category, setCategory] = useState<string>('all');
  const [cartFeedback, setCartFeedback] = useState<string>('');
  const [activeProduct, setActiveProduct] = useState(0);
  const productRail = useRef<HTMLDivElement>(null);
  const heroProduct = products.find(p => p.id === 'menu-mix');
  const heroPhoto = '/media/home-identity/hero-pistachio-wide.webp';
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
  return (
    <div className="kh-home" dir="rtl">
      <section className="kh-hero" aria-labelledby="kh-title">
        <div className="kh-hero-photo">
          <img src={heroPhoto} alt="صحن اسطنبولية مكس بالفستق الحلبي" fetchPriority="high" decoding="async" onError={event => { const image = event.currentTarget; if (!image.dataset.fallback) { image.dataset.fallback = 'true'; image.src = heroProduct?.image || '/media/product-photos/istanbul-mix.webp'; } }} />
        </div>
        <div className="kh-hero-copy">
          <p className="kh-kicker"><bdi lang="tr">KÖMÜR KÜNEFE</bdi></p>
          <h1 id="kh-title">كنافة الجمر<br /><em>بطعم أصيل</em></h1>
          <p className="kh-lead">كنافة نابلسية فاخرة محضّرة على الجمر<br className="kh-desktop-break" /> بأجود المكونات الطبيعية</p>
          <div className="kh-actions">
            <button className="kh-button kh-button-gold" type="button" onClick={() => onNavigate('menu')}>اطلب الآن <ShoppingCart size={20} aria-hidden="true" /></button>
            <button className="kh-button kh-button-outline" type="button" onClick={() => onNavigate('story')}>اكتشف حكايتنا <ArrowLeft size={17} aria-hidden="true" /></button>
          </div>
        </div>
        <svg className="kh-wave" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 59 C105 0 215 10 355 30 C590 65 790 63 990 35 C1180 10 1330 0 1440 38 L1440 80 H0 Z" fill="currentColor" /></svg>
      </section>
      <div className="kh-benefits kh-wrap">{benefits.map(({ Icon, title, text }) => <div key={title}><Icon size={34} strokeWidth={1.55} aria-hidden="true" /><span><strong>{title}</strong><small>{text}</small></span></div>)}</div>
      <section className="kh-wrap kh-section" id="home-featured" aria-labelledby="kh-menu-title">
        <div className="kh-section-head kh-featured-heading"><h2 id="kh-menu-title">أصنافنا المميزة</h2><button className="kh-text-link" type="button" onClick={() => onNavigate('menu')}>كل المنيو <ArrowLeft size={18} aria-hidden="true" /></button></div>
        <div className="kh-categories" role="group" aria-label="تصنيف المنتجات">{categories.map(c => <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => { setCategory(c.id); setActiveProduct(0); if (productRail.current) productRail.current.scrollLeft = 0; }}>{c.label}</button>)}</div>
        {selected.length ? <div className="kh-products" ref={productRail} onScroll={() => { const rail = productRail.current; if (!rail) return; const width = rail.firstElementChild?.getBoundingClientRect().width || 1; setActiveProduct(Math.min(selected.length - 1, Math.round(Math.abs(rail.scrollLeft) / (width + 16)))); }}>{selected.map(p => <article className="kh-product" key={p.id}><button type="button" className="kh-product-photo" onClick={() => openProduct(p)} aria-label={`عرض ${p.name}`}><ProductPhoto key={p.image} product={p} />{p.id === 'menu-mix' && <span className="kh-product-badge">مختارات كُومُر</span>}</button><div className="kh-product-info"><h3><button type="button" onClick={() => openProduct(p)}>{p.name}</button></h3>{p.description && <p className="kh-product-description">{cleanCopy(p.description)}</p>}<div className="kh-product-bottom"><span className="kh-price">{p.variants.length > 1 || p.isInitialPrice ? <small>ابتداءً من </small> : null}{priceText(p.basePrice)} <b>₪</b></span><button type="button" className="kh-add" aria-label={`طلب ${p.name}`} onClick={() => quickOrder(p)}><ShoppingCart size={18} aria-hidden="true" /></button></div></div></article>)}</div> : <p className="kh-empty" role="status">ما في أصناف متاحة ضمن هالفئة حالياً جرّب فئة ثانية</p>}
        {selected.length > 1 && <div className="kh-product-dots" role="group" aria-label="تصفح الأصناف">{selected.map((p, index) => <button key={p.id} type="button" aria-label={`عرض ${p.name}`} aria-pressed={activeProduct === index} onClick={() => { productRail.current?.children[index]?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest', inline: 'start' }); setActiveProduct(index); }}><span /></button>)}</div>}
        {cartFeedback && <div className="kh-cart-feedback" role="status"><span>تمت إضافة {cartFeedback} إلى السلة</span><button type="button" onClick={() => onNavigate('checkout')}>عرض السلة <ArrowLeft size={16} aria-hidden="true" /></button></div>}
      </section>
      <section className="kh-wrap kh-story" aria-labelledby="kh-story-title"><div className="kh-story-image"><img src="/media/home-identity/story-istanbul.webp" alt="مشهد مستوحى من إسطنبول عند الغروب" loading="lazy" decoding="async" /></div><div className="kh-story-copy"><p className="kh-label">حكاية الجمر <span lang="en">OUR STORY</span></p><h2 id="kh-story-title">قصة شغف بطعم أصيل</h2><p>{cleanCopy(!settings?.isStoryDraft && settings?.ourStory ? settings.ourStory : 'في كُومُر، بنقدّم الكنافة على الجمر بطريقتنا الخاصة. كل تفصيلة إلها دور بالطعم، من القرمشة الذهبية للمكونات اللي بنختارها.')}</p><button className="kh-button kh-button-dark" type="button" onClick={() => onNavigate('story')}>اكتشف حكاية كُومُر <ArrowLeft size={18} aria-hidden="true" /></button></div></section>
      <section className="kh-wrap kh-tray" aria-labelledby="kh-tray-title">
        <div className="kh-tray-copy">
          <h2 id="kh-tray-title"><span>صينيتك</span>{' '}<em>على ذوقك</em></h2>
          <p>لإلك أو لجمعتك خلّي كل تفصيلة على كيفك</p>
          <ol className="kh-tray-steps" aria-label="خطوات تكوين الصينية">
            <li>اختار الصنف</li>
            <li>حدّد الحجم</li>
            <li>ضيف لمستك</li>
          </ol>
          <button type="button" className="kh-tray-cta" onClick={() => onNavigate('studio')}>
            كوّن صينيتك <ArrowLeft size={20} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
        <div className="kh-tray-scene">
          <img src="/media/kunafa-pistachio-hero.webp" alt="صينية كنافة ذهبية بالفستق مع قطعة مرفوعة وخيوط الجبنة" width="1536" height="1024" loading="lazy" decoding="async" />
        </div>
      </section>
      {offer && <section className="kh-wrap kh-offer"><div><p className="kh-label">عروض كُومُر</p><h2>{offer.title}</h2><p>{cleanCopy(offer.description)}</p></div><button className="kh-button kh-button-gold" type="button" onClick={() => onNavigate('offers')}>شوف العرض <ArrowLeft size={18} aria-hidden="true" /></button></section>}
      {!!approvedReviews.length && <section className="kh-wrap kh-section kh-reviews"><div className="kh-section-head"><div><p className="kh-label">من زبائننا</p><h2>الطعم بحكي عن حاله</h2></div><button className="kh-text-link" type="button" onClick={() => onNavigate('reviews')}>كل الآراء <ArrowLeft size={18} aria-hidden="true" /></button></div><div className="kh-review-grid">{approvedReviews.map(r => <article key={r.id}><div className="kh-stars" aria-label={`${r.rating} من 5`}>{Array.from({length: Math.min(5, Math.max(0, Math.round(r.rating)))}, (_, i) => <Star key={i} size={16} fill="currentColor" aria-hidden="true" />)}</div><p>{r.comment}</p><strong>{r.customerName || r.userName || 'زبون كُومُر'}</strong></article>)}</div></section>}
      <section className="kh-wrap kh-visit"><div><p className="kh-label">نورتونا</p><h2>مستنيينكم في رفيديا</h2><p><MapPin size={17} aria-hidden="true" /> {cleanCopy(settings?.branch || 'رفيديا نابلس فلسطين')}</p>{settings?.hours && <p>{settings.hours}</p>}</div><div className="kh-visit-actions"><button className="kh-button kh-button-dark" type="button" onClick={() => onNavigate('contact')}>زورونا <ArrowLeft size={17} aria-hidden="true" /></button><a className="kh-button kh-button-light" href={`tel:${(settings?.phone || '+970562606061').replace(/[^\d+]/g, '')}`}><Phone size={17} aria-hidden="true" /> اتصل بنا</a><button type="button" className="kh-text-link" onClick={onOpenDeliverySurvey}>استفسر عن التوصيل</button></div></section>
    </div>
  );
};
