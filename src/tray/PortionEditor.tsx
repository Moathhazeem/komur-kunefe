import { useState, type ReactNode, useLayoutEffect, useRef } from 'react';
import { Check, MessageCircle, Trash2, X } from 'lucide-react';
import type { Product } from '../types';
import { byRequest, healthySyrup, menuSizes, quote, syrups, type Selection } from './model';
import { Photo } from './TrayView';

export function Sheet({ title, close, children }: {title: string; close: () => void; children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return <dialog ref={ref} aria-labelledby="kt-sheet-title" className="kt-sheet" onCancel={e => {e.preventDefault(); close();}}
    onClick={event => {if (event.target === event.currentTarget) close();}}>
    <div>
      <header><h2 id="kt-sheet-title">{title}</h2><button type="button" onClick={close} aria-label="إغلاق"><X size={21}/></button></header>
      {children}
    </div>
  </dialog>;
}

interface EditorProps {
  initial: Selection;
  products: Product[];
  phone?: string;
  close: () => void;
  save: (item: Selection) => void;
  remove?: () => void;
  full: boolean;
}

function toggle(values: string[], name: string) {
  return values.includes(name) ? values.filter(value => value !== name) : [...values, name];
}

export function PortionEditor({initial, products, phone, close, save, remove, full}: EditorProps) {
  const [item, setItem] = useState(initial);
  const [second, setSecond] = useState('');
  const [requests, setRequests] = useState<string[]>([]);
  const product = products.find(p => p.id === item.productId);
  const result = quote(item, products);
  const special = !!(second || requests.length);
  const other = products.find(p => p.id === second);
  const question = ['مرحبا كُومُر، ممكن تأكدولي إمكانية التحضير والسعر؟', product?.name,
    second && 'نص بنص مع ' + other?.name, result?.variant.name, ...requests].filter(Boolean).join('\n');
  const wa = (phone || '970562606061').replace(/\D/g, '');
  const patch = (change: Partial<Selection>) => setItem(prev => ({...prev, ...change}));

  return <Sheet title={remove ? 'تعديل الصحن' : 'خصّص صحنك'} close={close}>
    <div className="kt-body">
      {product && <>
        <div className="kt-dish"><Photo product={product}/><strong>{product.name}</strong></div>
        <fieldset>
          <legend>الحجم</legend>
          <div className="kt-sizes">{menuSizes(product).map(v =>
            <button type="button" key={v.id} aria-pressed={item.variantId === v.id} onClick={() => patch({variantId:v.id})}>
              <bdi>{v.name.replace('حجم ', '')}</bdi> <small>{v.dineInPrice ?? v.price} ₪</small>
            </button>)}</div>
        </fieldset>
        <fieldset><legend>كيف بتحب القطر؟</legend>
          <div className="kt-options">{syrups.map(syrup => <button type="button" key={syrup}
            aria-pressed={item.syrup === syrup} onClick={() => patch({
              syrup, groups: syrup === 'بدون قطر'
                ? Object.fromEntries(Object.entries(item.groups).filter(([name]) => !healthySyrup(name))) : item.groups,
            })}>{syrup}</button>)}</div>
        </fieldset>
        {product.addOnGroups?.map(group => healthySyrup(group.name) && item.syrup === 'بدون قطر' ? null :
          <label className="kt-field" key={group.name}>{group.name}
            <select value={item.groups[group.name] ?? ''} onChange={e => {
              const groups = {...item.groups};
              if (e.target.value) groups[group.name] = e.target.value;
              else delete groups[group.name];
              patch({groups});
            }}>
              <option value="">بدون تغيير</option>
              {group.options.map(o => <option value={o.name} key={o.name}>{o.name} (+{o.price} ₪)</option>)}
            </select>
          </label>)}
        {!!product.addOns?.length && <fieldset><legend>الإضافات</legend>
          <div className="kt-options">{product.addOns.map(o => <button type="button" key={o.name}
            aria-pressed={item.extras.includes(o.name)} onClick={() => patch({extras:toggle(item.extras,o.name)})}>
            {item.extras.includes(o.name) && <Check size={15}/>} {o.name} (+{o.price} ₪)
          </button>)}</div>
        </fieldset>}
        <label className="kt-field">ملاحظة للمحل <small>اختياري</small>
          <input value={item.note} onChange={e => patch({note:e.target.value})} maxLength={140} placeholder="مثلاً، اسم المناسبة" />
        </label>
        <details className="kt-special">
          <summary>نص بنص أو طلب خاص؟</summary>
          <p>التقسيم والطلبات الخاصة بدها تأكيد السعر من المحل على واتساب.</p>
          {products.length > 1 && <label className="kt-field">النص الثاني
            <select value={second} onChange={e => setSecond(e.target.value)}>
              <option value="">نوع واحد</option>
              {products.filter(p => p.id !== product.id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>}
          <div className="kt-options">{byRequest.map(name => <button type="button" key={name}
            aria-pressed={requests.includes(name)} onClick={() => setRequests(toggle(requests,name))}>{name}</button>)}</div>
        </details>
      </>}
      {!result && <p role="alert">هالاختيار ما عاد متوفر. احذفه واختار من المنيو الحالي.</p>}
    </div>
    <footer>
      {remove && <button type="button" className="kt-remove" aria-label="حذف الصحن" onClick={remove}><Trash2 size={20}/></button>}
      {special && result
        ? <a className="kt-cta" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(question)}`}>
            استفسر على واتساب <MessageCircle size={19}/></a>
        : <button type="button" className="kt-cta" disabled={!result || (!remove && full)} onClick={() => save(item)}>
          {remove ? 'احفظ التعديل' : full ? 'الصينية مكتملة' : 'أضف للصينية'} {result && <bdi>{result.variant.price} ₪</bdi>}
        </button>}
    </footer>
  </Sheet>;
}
