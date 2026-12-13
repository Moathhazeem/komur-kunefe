import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Minus, Pencil, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartItem, Product, StoreSettings } from '../types';
import { append, eligibleProducts, isPortion, MAX_TRAYS, menuSizes, newPortion, quote, trayLines, type Selection } from '../tray/model';
import { Photo, TrayView } from '../tray/TrayView';
import { PortionEditor, Sheet } from '../tray/PortionEditor';
import './studio.css';

interface StudioPageProps {
  products: Product[];
  settings: StoreSettings | null;
  initial: Selection[];
  editId: string | null;
  status: 'loading' | 'ready' | 'error';
  retry: () => void;
  onSave: (items: CartItem[]) => void;
  onNavigate: (tab: string) => void;
}

const draftKey = 'komur_studio_draft';
function readDraft(): Selection[] {
  try {
    const data: unknown = JSON.parse(sessionStorage.getItem(draftKey) ?? '[]');
    if (Array.isArray(data) && data.length <= MAX_TRAYS && data.every(isPortion)) {
      return data.map((p,key) => ({...p,key}));
    }
  } catch { /* Private browsing may block storage. */ }
  return [];
}

function DishRow({product, matches, full, add, remove, customize}: {
  product: Product; matches: Selection[]; full: boolean;
  add: (item: Selection) => void; remove: () => void; customize: (item: Selection) => void;
}) {
  const count = matches.length;
  const last = matches.at(-1);
  const current = last && quote(last,[product]);
  const sizes = menuSizes(product);
  const [sizeId, setSizeId] = useState('');
  const size = current?.size ?? sizes.find(v => v.id === sizeId) ?? sizes.find(v => v.isDefault) ?? sizes[0];
  const portion = {...newPortion(product, size), key:-1};
  return <li className="kt-row" data-selected={count > 0}>
    <button className="kt-info" type="button" onClick={() => customize(portion)} aria-label={'تخصيص ' + product.name}>
      <Photo product={product}/>
      <span>{product.name}</span>
    </button>
    <div className="kt-meta">
      {current && last ? <button type="button" className="kt-selected-size" onClick={() => customize(last)}
        aria-label={`تعديل ${product.name}، ${count > 1 ? 'الأخير ' : ''}${current.size.name}`}>
        {count > 1 && <small>الأخير</small>} {current.size.name} <Pencil size={12}/>
      </button> : sizes.length > 1 ? <label className="kt-size">
        <select value={size.id} aria-label={'حجم ' + product.name} onChange={e => setSizeId(e.target.value)}>
          {sizes.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select><ChevronDown size={14}/>
      </label> : <span>{size.name}</span>}
      <bdi key={size.id}>{current?.variant.price ?? size.dineInPrice ?? size.price} ₪</bdi>
    </div>
    <div className="kt-step">
      {count > 0 && <>
        <button type="button" aria-label={'حذف آخر صحن من ' + product.name} onClick={remove}><Minus size={17}/></button>
        <b key={count}>{count}</b>
      </>}
      <button className="kt-plus" type="button" disabled={full} aria-label={`أضف ${product.name}، ${size.name}`} onClick={() => add(last && current ? last : portion)}><Plus size={21}/></button>
    </div>
  </li>;
}

export default function StudioPage({products, status, retry, settings, initial, editId, onSave, onNavigate}: StudioPageProps) {
  const catalog = useMemo(() => eligibleProducts(products), [products]);
  const [items, setItems] = useState(() => editId ? initial : readDraft());
  const nextKey = useRef(items.length);
  const [review, setReview] = useState(false);
  const [editor, setEditor] = useState<Selection | null>(null);
  const saved = useRef(false);
  const full = items.length === MAX_TRAYS;
  const quotes = useMemo(() => items.map(item => quote(item, catalog)), [items,catalog]);
  const total = quotes.every(line => line !== null) ? quotes.reduce((sum, line) => sum + line.variant.price, 0) : null;
  const closed = settings?.isStoreOpen === false;
  const missing = editId && !initial.length;

  useEffect(() => {
    const previous = document.title;
    document.title = 'كوّن صينيتك | KÖMÜR KÜNEFE';
    return () => { document.title = previous; };
  }, []);
  useEffect(() => {
    if (!editId) {
      try { sessionStorage.setItem(draftKey, JSON.stringify(items)); } catch { /* Keep in memory. */ }
    }
  }, [items,editId]);

  function add(item: Selection) {
    const next = {...item, key:nextKey.current++};
    setItems(prev => append(prev,next));
  }
  function remove(key: number) {
    setItems(prev => prev.filter(item => item.key !== key));
    if (items.length === 1) setReview(false);
  }
  function save() {
    if (saved.current || closed || status !== 'ready' || missing) return;
    const id = editId || crypto.getRandomValues(new Uint32Array(4)).join('-');
    const lines = trayLines(items.map(({key,...portion}) => portion), catalog, id);
    if (!lines) return;
    saved.current = true;
    if (!editId) {
      try { sessionStorage.removeItem(draftKey); } catch { /* Storage unavailable. */ }
    }
    onSave(lines);
  }

  if (status !== 'ready' || missing || !catalog.length) return <section dir="rtl" className="kt kt-message">
    <h1>كوّن صينيتك</h1>
    <p role="status">{status === 'loading' ? 'بنجهّز المنيو…' : status === 'error' ? 'تعذّر تحميل المنيو.'
      : missing ? 'هالصينية مش موجودة بالسلة.' : 'ما في أصناف متوفرة للصينية حالياً.'}</p>
    {status === 'error' ? <button type="button" onClick={retry}>حاول مرة ثانية</button>
      : status === 'ready' && <button type="button" onClick={() => onNavigate(missing ? 'checkout' : 'menu')}>{missing ? 'ارجع للسلة' : 'شوف المنيو'}</button>}
  </section>;

  return <section className="kt" dir="rtl" aria-labelledby="tray-heading">
    <div className="kt-counter">
      <TrayView items={items} products={catalog} onEdit={setEditor} onUndo={() => setItems(prev => prev.slice(0,-1))} />
      <div className="kt-bill">
        <div aria-live="polite" aria-atomic="true">
          <span>المجموع <span className="sr-only">{items.length} من {MAX_TRAYS}</span></span>
          <strong key={total}><bdi>{total === null ? '—' : total + ' ₪'}</bdi></strong>
        </div>
        <button type="button" className="kt-cta" disabled={!items.length} onClick={() => setReview(true)}>
          {editId ? 'راجع التعديل' : 'راجع صينيتك'} <ArrowLeft size={20}/>
        </button>
      </div>
    </div>
    <div className="kt-menu">
      <header>
        <h2>اختار الكنافة</h2>
        <p>اضغط عالاسم لتخصيص صحن جديد بحجم كامل.</p>
        {closed && <p role="status">المحل مسكّر حالياً. بتقدر تجهّز صينيتك لوقت ما نفتح.</p>}
        {total === null && <p role="alert">في صنف تغيّر أو مش متوفر. راجع صينيتك لتعدّله.</p>}
      </header>
      <ul>{catalog.map(product => {
        const matches = items.filter(item => item.productId === product.id);
        return <DishRow key={product.id} product={product} matches={matches} full={full} add={add}
          remove={() => remove(matches[matches.length-1].key)} customize={setEditor}/>;
      })}</ul>
      <button type="button" className="kt-back" onClick={() => onNavigate(editId ? 'checkout' : 'menu')}>
        {editId ? 'إلغاء التعديل والرجوع للسلة' : 'شوف المنيو الكامل'} <ArrowLeft size={17}/>
      </button>
    </div>
    {review && <Sheet title="مراجعة صينيتك" close={() => setReview(false)}>
      <div className="kt-body">
        <p>كل صحن طلب مستقل بالحجم اللي اخترته.</p>
        {items.map((item,i) => {
          const line = quotes[i];
          return <div key={item.key} className="kt-review">
            <button type="button" onClick={() => setEditor(item)}>
              <span className="sr-only">تعديل صحن {i+1}</span>
              <Photo product={line?.product}/>
              <span><strong>{line?.product.name ?? 'صنف غير متوفر'} <Pencil size={13}/></strong>
                <small>{line?.variant.name ?? 'احذفه أو عدّل الاختيار'}</small></span>
              {line && <bdi>{line.variant.price} ₪</bdi>}
            </button>
            <button type="button" aria-label={`حذف صحن ${i+1}`} onClick={() => remove(item.key)}><Trash2 size={18}/></button>
          </div>;
        })}
        {closed && <p role="status">المحل مسكّر حالياً.</p>}
      </div>
      <footer>
        <button type="button" className="kt-cta" onClick={save} disabled={closed || total === null}>
          <ShoppingBag size={18}/> {editId ? 'احفظ التعديل' : 'أضف للسلة'} {total !== null && <bdi>{total} ₪</bdi>}
        </button>
      </footer>
    </Sheet>}
    {editor && <PortionEditor initial={editor} products={catalog} phone={settings?.whatsapp} full={full}
      close={() => setEditor(null)}
      remove={editor.key < 0 ? undefined : () => {remove(editor.key); setEditor(null);}}
      save={item => {
        if (item.key < 0) add(item);
        else setItems(prev => prev.map(p => p.key === item.key ? item : p));
        setEditor(null);
      }}/>}
  </section>;
}
