import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, usePresence, useReducedMotion } from 'motion/react';
import { ChefHat, Check, Undo2 } from 'lucide-react';
import type { Product } from '../types';
import { OFFICIAL_PRODUCTS } from '../data/menuData';
import { MAX_TRAYS, type Selection } from './model';

const photos = new Map(OFFICIAL_PRODUCTS.map(p => [p.id, p.image]));
// Centers and diameters (%) in the original photos. Fit the photographed
// round plate into the preview rim without altering the catalog thumbnail.
const crops: Record<string, [number, number, number, number]> = {
  'menu-3': [46, 40, 56, 51],
  'menu-4': [50, 44, 60, 46],
  'menu-5': [47, 53, 54, 38],
  'menu-6': [48, 66, 83, 36],
  'menu-7': [50, 50, 86, 60],
  'menu-8': [50, 49, 65, 44],
  'menu-mix': [52, 44, 67, 52],
};

export const Photo = memo(function Photo({ product, plate = false }: { product?: Product; plate?: boolean }) {
  const [failed, setFailed] = useState('');
  const original = product?.image;
  const bundled = product && photos.get(product.id) === original && crops[product.id];
  const src = bundled ? `/media/tray/${product.id}.webp` : original;
  const image = failed === original ? undefined : failed === src ? original : src;
  const [x,y,w,h] = bundled || [50,50,100,100];
  return <span className="kt-photo" aria-hidden="true">
    {image && failed !== image
      ? <img src={image} alt="" decoding="async" onError={() => setFailed(image)}
          style={plate && bundled ? {
            width: 10000/w + '%', height: 10000/h + '%',
            left: 50 - 100*x/w + '%', top: 50 - 100*y/h + '%', objectFit: 'fill',
          } : undefined} />
      : <ChefHat />}
  </span>;
});

// Bounds are measured relative to the copper well, independent of CSS pixels.
// One to three plates form a centered line or triangle. Larger sets balance
// two rows, including the short row for odd counts.
export function placement(count: number, index: number) {
  const columns = count < 3 ? count : Math.ceil(count / 2);
  const row = index >= columns ? 1 : 0;
  const n = row ? count - columns : columns;
  const step = Math.min(100/columns, count === 3 ? 38 : count === 4 ? 36 : 50);
  const x = 50 + ((n-1)/2 - (row ? index-columns : index)) * step;
  const y = count <= 2 ? 50 : row ? 75.5 : 24.5;
  const width = Math.min(52, 94 / columns, count >= 3 ? 25.5 : 52);
  return { left: x + '%', top: y + '%', width: width + '%' };
}

// Motion keeps a removed node mounted while the browser animates only
// transforms and opacity. No continuous layout work during reflow.
function PlatePosition({count,index,children}: {count:number; index:number; children:ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef<{x:number; y:number; width:number} | null>(null);
  const [present, safeToRemove] = usePresence();
  const reduce = useReducedMotion();
  // Let AnimatePresence register the exit before completing it without motion.
  useEffect(() => {
    if (!present && (reduce || !ref.current?.animate)) safeToRemove?.();
  }, [present,reduce,safeToRemove]);
  useLayoutEffect(() => {
    const node = ref.current!;
    if (reduce || !node.animate) return;
    const width = node.offsetWidth;
    const x = node.offsetLeft;
    const y = node.offsetTop;
    const old = previous.current;
    previous.current = {x,y,width};
    const start = old && width
      ? {transform:`translate(${old.x-x}px, ${old.y-y}px) scale(${old.width/width})`, opacity:1}
      : {transform:'translateY(-22px) rotate(8deg) scale(.75)', opacity:0};
    const rest = {transform:'none', opacity:1};
    const end = {transform:'translateY(-12px) scale(.78)', opacity:0};
    const animation = node.animate(present ? [start,rest] : [rest,end],
      {duration:present ? 280 : 160, easing:'cubic-bezier(.2,.82,.32,1)', fill:'backwards'});
    if (!present) animation.onfinish = () => safeToRemove?.();
    return () => animation.cancel();
  }, [count,index,present,reduce,safeToRemove]);
  return <div ref={ref} hidden={!present && !!reduce} inert={!present} className="kt-place" style={placement(count,index)}>{children}</div>;
}

interface ViewProps {
  items: Selection[];
  products: Product[];
  onEdit: (item: Selection) => void;
  onUndo: () => void;
}

export function TrayView({items, products, onEdit, onUndo}: ViewProps) {
  const full = items.length === MAX_TRAYS;
  return <div className="kt-stage">
    <div className="kt-title">
      <h1 id="tray-heading">كوّن <em>صينيتك</em></h1>
      <p>{items.length ? 'اضغط عالصحن لتعدّله' : 'بلّش بإضافة أول صحن'}</p>
    </div>
    <div className="kt-scene">
      <img className="kt-copper" alt="" width="1536" height="1024" fetchPriority="high"
        srcSet="/media/tray/copper-768.webp 768w, /media/tray/copper-1536.webp 1536w"
        sizes="(max-width: 859px) 100vw, 58vw" src="/media/tray/copper-1536.webp" />
      <div className="kt-well" role="group" aria-label="معاينة تقريبية للصواني المختارة">
        <AnimatePresence initial={false}>
          {items.map((item, index) => {
            const product = products.find(p => p.id === item.productId);
            const size = product?.variants.find(v => v.id === item.variantId)?.name;
            return <PlatePosition key={item.key} count={items.length} index={index}>
              <button type="button" className="kt-plate" onClick={() => onEdit(item)}
                aria-label={`تعديل ${product?.name ?? 'صنف غير متوفر'}، ${size ?? ''}، صحن ${index+1}`}>
                <Photo product={product} plate />
                {size !== 'حجم واحد' && <bdi dir="ltr">{size?.replace('حجم ', '') ?? '!'}</bdi>}
              </button>
            </PlatePosition>;
          })}
        </AnimatePresence>
      </div>
    </div>
    <div className="kt-capacity">
      <span className="kt-count">{full && <Check size={17}/>} {full ? 'اكتملت الصينية' : 'اختياراتك'} <bdi>{items.length} من {MAX_TRAYS}</bdi></span>
      <div className="kt-slots" aria-hidden="true">{Array.from({length:MAX_TRAYS},(_,i) => <i key={i} data-filled={i < items.length}/>)}</div>
      <button type="button" disabled={!items.length} onClick={onUndo}><Undo2 size={16}/> احذف الأخير</button>
    </div>
  </div>;
}
