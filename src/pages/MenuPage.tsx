import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, CupSoda, Flame, Grid2X2, Layers, Leaf, Search, ShoppingBag, ShoppingCart, Sparkles, UtensilsCrossed, X } from 'lucide-react';
import type { Product, ProductVariant } from '../types';
import { getMenuArtwork } from '../utils/menuArtwork';
import { isRaisedProductPhoto, productImageSources } from '../utils/productImage';
import './menu-showcase.css';
import './menu-palace.css';

interface MenuPageProps {
  products: Product[];
  filters: { category: string; query: string };
  onFilterChange: (filters: { category: string; query: string }) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onOpenDeliverySurvey: () => void;
  onNavigateToProduct: (productId: string) => void;
  onOpenStudio: () => void;
}
const categoryNames: Record<string, string> = { charcoal: 'كنافة على الفحم', nutella: 'الشوكولاتة', nawashef: 'نواشف', oriental: 'حلويات شرقية', beverages: 'مشروبات', other: 'أصناف أخرى', offers: 'عروض' };
const categoryOrder = ['charcoal', 'nutella', 'oriental', 'nawashef', 'beverages', 'other', 'offers'];
const signatureIds = ['menu-3', 'menu-6', 'menu-mix', 'menu-8'];
const editorialArt: Record<string, string> = { 'menu-3': 'nabulsi-card', 'menu-6': 'cream', 'menu-mix': 'mix', 'menu-8': 'chocolate', 'menu-fixed-7': 'madlouqa', 'menu-fixed-10': 'dolma' };
const editorialDescriptions: Record<string, string> = { 'menu-3': 'نعومة الكنافة مع الجبن الذائب', 'menu-6': 'قشطة غنية وقرمشة ذهبية', 'menu-mix': 'الفستق الناعم وحبات الفستق', 'menu-8': 'الشوكولاتة مع لمسة من الفستق', 'menu-fixed-7': 'طبقات المدلوقة والقشطة', 'menu-fixed-10': 'لفائف غنية بالفستق' };
const productDescriptions: Record<string, string> = {
  'menu-3': 'كنافة ناعمة بالجبنة النابلسية الذائبة على الجمر',
  'menu-4': 'مزيج متوازن بين القرمشة والجبنة الذائبة',
  'menu-5': 'اسطنبولية محشوة بالجبنة والفستق الحلبي الفاخر',
  'menu-6': 'قشطة غنية وقرمشة ذهبية بطعم أصيل',
  'menu-7': 'كنافة برغر محشوة مع خيارات الشوكولاتة والصوصات',
  'menu-8': 'قرمشة الكنافة مع الشوكولاتة ولمسة الفستق',
  'menu-mix': 'توليفة الفستق الحلبي الناعم وحبات الفستق الكاملة',
  'menu-fixed-1': 'رقائق ذهبية هشة محضّرة على الطريقة التركية',
  'menu-fixed-2': 'بقلاوة مقرمشة تُقدّم مع بوظة باردة',
  'menu-fixed-3': 'لفائف برمة مقرمشة بحشوة الجبنة الذائبة',
  'menu-fixed-4': 'حلوى فاخرة غنية بالفستق الحلبي المحمّص',
  'menu-fixed-5': 'طبقات كنافة محمّصة بين نارين بحشوة غنية',
  'menu-fixed-6': 'حلوى ناعمة وهشة بحشوة القشطة الخفيفة',
  'menu-fixed-7': 'طبقات المدلوقة الناعمة بالقشطة والمكسرات',
  'menu-fixed-8': 'خيوط كنافة مقرمشة محشوة بالفستق الحلبي',
  'menu-fixed-9': 'عجينة الجبن الطرية ملفوفة بالقشطة الطازجة',
  'menu-fixed-10': 'لفائف فستق دولما غنية بالفستق الحلبي',
  'menu-fixed-11': 'كيكة الحليب التركية بطبقة الكراميل الذهبية',
  'menu-fixed-12': 'رقائق فطير ذهبية بحشوة الجبنة الدافئة',
  'menu-fixed-13': 'فطير طري مشبع بالحليب والقشطة الخفيفة',
  'menu-fixed-14': 'طبقات بسكويت مقرمش مع القشطة الناعمة',
  'menu-fixed-15': 'أصابع كنافة ذهبية محشوة بالقشطة',
  'menu-fixed-16': 'رقائق عجين مقرمشة محشوة بالقشطة الطازجة',
  'menu-fixed-17': 'لفائف برمة ذهبية بحشوة القشطة الغنية',
  'menu-fixed-18': 'هريسة سميد ذهبية بطبقة قشطة غنية',
  'menu-fixed-19': 'مياه معدنية مبردة بحجم صغير',
  'menu-fixed-20': 'مياه معدنية مبردة بحجم كبير',
  'menu-fixed-21': 'مشروب غازي منعش ومبرد',
  'menu-fixed-22': 'مياه غازية فوارة ومنعشة',
  'menu-fixed-23': 'مشروب ليمون غازي منعش ومبرد',
  'menu-fixed-24': 'السعر والتوفر قيد التأكيد',
};
const cleanCopy = (text: string) => text.replace(/[،,؛;.!؟?…«»]/g, '').replace(/\s+/g, ' ').trim();
function getItemDescription(product: Product, editorial: boolean) {
  if (editorial && editorialDescriptions[product.id]) return editorialDescriptions[product.id];
  if (product.description?.trim()) return cleanCopy(product.description);
  if (productDescriptions[product.id]) return productDescriptions[product.id];
  if (product.variants.length > 1) return 'أحجام متعددة محضّرة على ذوقك';
  return categoryNames[product.category] || 'محضّرة طازة بمكونات مختارة';
}
export function normalizeMenuSearch(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\s+/g, ' ').trim();
}
function getPrice(product: Product) {
  const prices = product.variants.map(v => v.price).filter(v => Number.isFinite(v) && v > 0);
  return prices.length ? Math.min(...prices) : product.basePrice > 0 ? product.basePrice : null;
}
function Price({ product }: { product: Product }) {
  const price = getPrice(product);
  return <span className="km-price">{price ? <>{(product.variants.length > 1 || product.isInitialPrice) && <small>ابتداءً من</small>}<span><bdi>{new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(price)}</bdi><small>₪</small></span></> : <small>السعر قيد التأكيد</small>}</span>;
}
function CategoryIcon({ category, size = 22 }: { category: string; size?: number }) {
  const Icon = category === 'beverages' ? CupSoda : category === 'charcoal' ? Flame : category === 'oriental' ? UtensilsCrossed : category === 'all' ? Grid2X2 : Sparkles;
  return <Icon size={size} strokeWidth={1.4} aria-hidden="true" />;
}
function ProductVisual({ product, editorial = false }: { product: Product; editorial?: boolean }) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const src = editorial && editorialArt[product.id] ? `/media/menu-identity/edition/${editorialArt[product.id]}.webp` : product.image || getMenuArtwork(product, 'hero').src;
  const fallback = product.image || getMenuArtwork(product, 'thumbnail').src;
  const display = failedSources.includes(src) ? fallback : src;
  const raised = !editorial && isRaisedProductPhoto(display);
  return display && !failedSources.includes(display) ? <img className={raised ? 'km-photo--raised' : undefined} src={display} srcSet={display === product.image ? productImageSources(display) : undefined} sizes="(min-width: 1200px) 280px, (min-width: 701px) 40vw, 130px" alt={editorial ? `تقديم توضيحي لصنف ${product.name}` : product.name} loading="lazy" decoding="async" onError={() => setFailedSources(previous => [...previous, display])} /> : <span className="km-photo-fallback"><CategoryIcon category={product.category} size={32} /><span>{product.name}</span></span>;
}
function MenuItem({ product, onOrder, onDetails, editorial = false, justAdded = false }: { product: Product; onOrder: (product: Product) => void; onDetails: (productId: string) => void; editorial?: boolean; justAdded?: boolean }) {
  const canOrder = product.isAvailable && getPrice(product) !== null && product.variants.some(v => v.price > 0);
  const needsOptions = product.isInitialPrice || product.variants.length > 1 || product.addOns?.length || product.addOnGroups?.length || product.variants.some(v => v.takeawayPrice != null);
  const hasHealthySyrup = product.category !== 'beverages' && product.addOnGroups?.some(group => group.name.includes('قطر صحي'));
  const sizeCount = product.variants.filter(v => v.price > 0).length;
  const sizeLabel = sizeCount === 2 ? 'حجمان' : `${sizeCount} أحجام`;

  return <article className={`km-item${!canOrder ? ' km-item--unavailable' : ''}`}>
    <button type="button" className="km-item-photo" onClick={() => onDetails(product.id)} aria-label={`تفاصيل ${product.name}`}>
      <ProductVisual key={`${product.id}-${product.image}`} product={product} editorial={editorial} />
      {!canOrder
        ? <span className="km-item-badge km-item-badge--muted">غير متوفر حالياً</span>
        : (editorial || product.featured) && <span className="km-item-badge"><Sparkles size={11} strokeWidth={1.8} aria-hidden="true" />اختيار كُومُر</span>}
      <span className="km-item-zoom-hint" aria-hidden="true">عرض التفاصيل</span>
    </button>
    <div className="km-item-copy">
      <h3><button type="button" onClick={() => onDetails(product.id)}>{product.name}</button></h3>
      <p className="km-item-desc">{getItemDescription(product, editorial)}</p>
      {canOrder && (sizeCount > 1 || !!product.addOns?.length || hasHealthySyrup) && (
        <div className="km-item-meta">
          {sizeCount > 1 && <span className="km-meta-pill"><Layers size={11} strokeWidth={1.7} aria-hidden="true" />{sizeLabel}</span>}
          {product.addOns?.length ? <span className="km-meta-pill">إضافات متاحة</span> : hasHealthySyrup && <span className="km-meta-pill km-meta-pill--olive"><Leaf size={11} strokeWidth={1.7} aria-hidden="true" />قطر صحي</span>}
        </div>
      )}
      <div className="km-item-order">
        <Price product={product} />
        <button
          type="button"
          className={`km-gold km-item-cta${justAdded ? ' km-item-cta--added' : ''}${needsOptions && canOrder ? ' km-item-cta--options' : ''}`}
          aria-label={`${canOrder ? (justAdded ? 'تمت الإضافة للسلة' : needsOptions ? 'اختار واطلب' : 'أضف للسلة') : 'غير متوفر حالياً'} ${product.name}`}
          disabled={!canOrder}
          onClick={() => onOrder(product)}
        >
          {!canOrder ? (
            <span>غير متوفر</span>
          ) : justAdded ? (
            <><Check size={15} strokeWidth={2.2} aria-hidden="true" /><span>تمت الإضافة</span></>
          ) : needsOptions ? (
            <><ShoppingBag size={15} strokeWidth={1.8} aria-hidden="true" /><span>اختار واطلب</span></>
          ) : (
            <><ShoppingCart size={15} strokeWidth={1.8} aria-hidden="true" /><span>أضف للسلة</span></>
          )}
        </button>
      </div>
    </div>
  </article>;
}

export function MenuPage({ products, filters, onFilterChange, onAddToCart, onNavigateToProduct, onOpenDeliverySurvey }: MenuPageProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [feedback, setFeedback] = useState('');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const addedTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (addedTimerRef.current) window.clearTimeout(addedTimerRef.current);
  }, []);
  const categories = useMemo(() => {
    const present = new Set(products.map(p => p.category));
    return categoryOrder.filter(c => present.has(c as Product['category']));
  }, [products]);
  const category = categories.includes(filters.category) ? filters.category : 'all';
  const query = normalizeMenuSearch(filters.query);
  const results = useMemo(() => products.filter(p =>
    (category === 'all' || p.category === category) && normalizeMenuSearch(`${p.name} ${p.description || ''}`).includes(query)
  ), [products, category, query]);
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!menu || reducedMotion.matches || typeof IntersectionObserver !== 'function' || typeof Element.prototype.animate !== 'function') return;

    const animations = new Map<Element, Animation>();
    const observer = new IntersectionObserver(entries => {
      const arrivals = entries.filter(entry => entry.isIntersecting).map(entry => {
        const card = entry.target;
        const grid = card.parentElement!;
        const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        const column = Array.from(grid.children).indexOf(card) % columns;
        const gridBounds = grid.getBoundingClientRect();
        const cardBounds = card.getBoundingClientRect();
        const offset = Math.max(-64, Math.min(64, (gridBounds.left + gridBounds.width / 2 - cardBounds.left - cardBounds.width / 2) * .24));
        observer.unobserve(card);
        return { card, column, offset };
      });
      arrivals.forEach(({ card, column, offset }) => {
        if (card.contains(document.activeElement)) {
          card.removeAttribute('data-menu-reveal');
          return;
        }
        const animation = card.animate([
          { opacity: .25, translate: `${offset}px 40px`, scale: '.94', rotate: `${-offset / 48}deg` },
          { opacity: 1, translate: '0px 0px', scale: '1', rotate: '0deg' },
        ], { duration: 600, delay: Math.min(column * 75, 225), easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' });
        animations.set(card, animation);
        animation.onfinish = () => {
          card.removeAttribute('data-menu-reveal');
          animation.cancel();
          animations.delete(card);
        };
      });
    }, { rootMargin: '0px 0px -64px 0px', threshold: .08 });

    const cards = menu.querySelectorAll('.km-product-grid > .km-item');
    cards.forEach(card => {
      card.setAttribute('data-menu-reveal', 'pending');
      observer.observe(card);
    });
    const stop = () => {
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
      animations.clear();
      cards.forEach(card => card.removeAttribute('data-menu-reveal'));
    };
    const onMotionChange = () => { if (reducedMotion.matches) stop(); };
    const onFocus = (event: FocusEvent) => {
      const card = event.target instanceof Element ? event.target.closest('.km-item') : null;
      if (!card) return;
      observer.unobserve(card);
      animations.get(card)?.cancel();
      animations.delete(card);
      card.removeAttribute('data-menu-reveal');
    };
    reducedMotion.addEventListener('change', onMotionChange);
    menu.addEventListener('focusin', onFocus);
    return () => {
      stop();
      reducedMotion.removeEventListener('change', onMotionChange);
      menu.removeEventListener('focusin', onFocus);
    };
  }, [results, category, query]);
  const signatures = signatureIds.map(id => products.find(p => p.id === id)).filter((p): p is Product => !!p);
  const groups = categories.map(id => ({ id, items: results.filter(p => p.category === id) })).filter(group => group.items.length);

  const order = (product: Product) => {
    const valid = product.variants.filter(v => v.price > 0);
    if (!product.isAvailable || product.isInitialPrice || valid.length !== 1 || product.addOns?.length || product.addOnGroups?.length || valid[0].takeawayPrice != null) {
      onNavigateToProduct(product.id);
      return;
    }
    onAddToCart(product, valid[0], 1);
    setFeedback(`تمت إضافة ${product.name} إلى السلة`);
    setJustAddedId(product.id);
    if (addedTimerRef.current) window.clearTimeout(addedTimerRef.current);
    addedTimerRef.current = window.setTimeout(() => setJustAddedId(null), 1600);
  };
  const chooseCategory = (id: string) => {
    onFilterChange({ ...filters, category: id });
    setFeedback('');
  };
  const goToCatalog = () => {
    requestAnimationFrame(() => {
      const catalog = document.getElementById('km-catalog');
      if (!catalog) return;
      const headerHeight = document.querySelector('.home-header')?.getBoundingClientRect().height || 0;
      window.scrollTo({ top: window.scrollY + catalog.getBoundingClientRect().top - headerHeight - 16, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
  };
  const browseCategory = (id: string) => { chooseCategory(id); goToCatalog(); };

  return <div ref={menuRef} className="km-menu km-palace" dir="rtl">
    <section className="kp-hero" aria-labelledby="kp-title">
      <img src="/media/menu-identity/palace-hero.webp" alt="تقديم توضيحي للكنافة مع الجبن والفستق أمام مشهد مستوحى من إسطنبول" fetchPriority="high" />
      <div className="kp-hero-copy"><p lang="tr">KÖMÜR KÜNEFE</p><h1 id="kp-title">تشكيلة <em>تركية أصيلة</em></h1><span className="kp-rule" aria-hidden="true">◇</span><p>كنافة وحلويات شرقية<br />بنكهات من قلب كُومُر</p></div>
    </section>
    <div className="km-page-width">
      <nav className="kp-categories" aria-label="اختر قسم المنيو">{['all', ...categories].map(id => <button type="button" key={id} aria-pressed={category === id} onClick={() => browseCategory(id)}><CategoryIcon category={id} size={30} /><span>{id === 'all' ? 'الكل' : categoryNames[id]}</span></button>)}</nav>
      {category === 'all' && !query && signatures.length > 0 && (
        <section className="kp-selections" aria-labelledby="kp-selections-title">
          <h2 className="kp-selections-heading" id="kp-selections-title">
            <span className="kp-selections-flourish" aria-hidden="true" />
            مختارات كُومُر
            <span className="kp-selections-flourish" aria-hidden="true" />
          </h2>
          <div className="km-product-grid">{signatures.map(p => <MenuItem key={p.id} product={p} editorial onOrder={order} onDetails={onNavigateToProduct} justAdded={justAddedId === p.id} />)}</div>
        </section>
      )}
      <section className="km-catalog" id="km-catalog" aria-labelledby="km-catalog-title">
        <div className="km-catalog-toolbar"><div><h2 id="km-catalog-title">المنيو كامل</h2><small>{results.length} صنف</small></div><label className="km-search"><Search size={18} strokeWidth={1.5} aria-hidden="true" /><input type="search" aria-label="البحث في المنيو" placeholder="ابحث عن طبقك المفضل" value={filters.query} onChange={e => onFilterChange({ ...filters, query: e.target.value })} />{filters.query && <button type="button" aria-label="مسح البحث" onClick={() => onFilterChange({ ...filters, query: '' })}><X size={17} /></button>}</label></div>
        <nav className="km-categories" aria-label="أقسام المنيو">{['all', ...categories].map(id => <button key={id} type="button" aria-pressed={category === id} onClick={() => chooseCategory(id)}><CategoryIcon category={id} /><span>{id === 'all' ? 'كل الأصناف' : categoryNames[id]}</span></button>)}</nav>
        {groups.map(group => (
          <section className="km-category-section" key={group.id} aria-labelledby={`km-heading-${group.id}`}>
            <div className="km-group-heading">
              <h2 id={`km-heading-${group.id}`}><span className="km-group-medallion"><CategoryIcon category={group.id} size={23} /></span>{categoryNames[group.id]}</h2>
              <span className="km-group-rule" aria-hidden="true">◇</span>
              <span className="km-group-count">{group.items.length} أصناف</span>
            </div>
            <div key={category} className={`km-product-grid${group.id === 'beverages' ? ' km-product-grid--drinks' : ''}`}>
              {group.items.map(p => <MenuItem key={p.id} product={p} onOrder={order} onDetails={onNavigateToProduct} justAdded={justAddedId === p.id} />)}
            </div>
          </section>
        ))}
        {!results.length && <div className="km-empty" role="status"><Search size={34} strokeWidth={1.2} aria-hidden="true" /><h2>ما لقينا الصنف</h2><p>جرّب كلمة ثانية أو ارجع لتصفح كل الأصناف</p><button className="km-gold" type="button" onClick={() => onFilterChange({ category: 'all', query: '' })}>عرض كل الأصناف</button></div>}
        <div className="km-catalog-note"><Leaf size={19} strokeWidth={1.3} aria-hidden="true" /><p>اختار الحجم والإضافات من تفاصيل الصنف<br /><span>صور المختارات توضيحية والتقديم ممكن يختلف عن الصور</span></p><button type="button" onClick={onOpenDeliverySurvey}>استفسر عن التوصيل<ArrowLeft size={17} aria-hidden="true" /></button></div>
      </section>
      {feedback && <div className="km-feedback" role="status"><ShoppingCart size={18} aria-hidden="true" /><span>{feedback}</span><button type="button" aria-label="إغلاق الإشعار" onClick={() => setFeedback('')}><X size={18} /></button></div>}
    </div>
  </div>;
}
