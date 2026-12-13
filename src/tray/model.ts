import type { CartItem, Product, ProductVariant } from '../types';
import { canonicalCatalogName } from '../data/menuData';

// The former Studio allowed 1–8 whole trays per design. This is a builder
// limit, never a conversion between a menu size and pieces, weight or guests.
export const MAX_TRAYS = 8;
export const syrups = ['قطر عادي', 'قطر خفيف', 'قطر زيادة', 'القطر ع جنب', 'بدون قطر'] as const;
export const byRequest = ['فستق زيادة', 'قشطة إضافية', 'تغليف للمناسبة', 'تقطيع للتقديم'] as const;

export type Portion = {
  productId: string;
  variantId: string;
  syrup: typeof syrups[number];
  extras: string[];
  groups: Record<string, string>;
  note: string;
};

export type Selection = Portion & { key: number };
export type TrayItem = { id: string; portion: Portion };

export function menuSizes(product: Product) {
  return product.variants.filter(v => v.id && validPrice(v.dineInPrice ?? v.price));
}

function validPrice(price: number) {
  return Number.isFinite(price) && price > 0;
}

export function eligibleProducts(products: Product[]) {
  return products.filter(p => p.isAvailable && !p.isInitialPrice && canonicalCatalogName(p.name)
    && (p.category === 'charcoal' || p.category === 'nutella') && menuSizes(p).length);
}

export function newPortion(product: Product, size: ProductVariant): Portion {
  return { productId: product.id, variantId: size.id, syrup: syrups[0], extras: [], groups: {}, note: '' };
}

export function healthySyrup(group: string) {
  return group.includes('قطر') && group.includes('صحي');
}

export function isPortion(value: unknown): value is Portion {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<Portion>;
  return typeof p.productId === 'string' && typeof p.variantId === 'string'
    && !!p.syrup && syrups.includes(p.syrup)
    && typeof p.note === 'string' && p.note.length <= 140
    && Array.isArray(p.extras) && p.extras.every(x => typeof x === 'string')
    && new Set(p.extras).size === p.extras.length
    && !!p.groups && typeof p.groups === 'object' && !Array.isArray(p.groups)
    && Object.values(p.groups).every(x => typeof x === 'string');
}

// Resolve from current catalog data only. Missing options invalidate the
// selection instead of silently changing a recipe or treating it as free.
export function quote(portion: Portion, catalog: Product[]) {
  if (!isPortion(portion)) return null;
  const product = eligibleProducts(catalog).find(p => p.id === portion.productId);
  if (!product) return null;
  const size = menuSizes(product).find(v => v.id === portion.variantId);
  if (!size) return null;
  const details: string[] = [size.name, portion.syrup];
  let price = size.dineInPrice ?? size.price;
  for (const name of portion.extras) {
    const option = product.addOns?.find(o => o.name === name);
    if (!option || !Number.isFinite(option.price) || option.price < 0) return null;
    details.push(name);
    price += option.price;
  }
  for (const [name, choice] of Object.entries(portion.groups)) {
    if (healthySyrup(name) && portion.syrup === 'بدون قطر') return null;
    const option = product.addOnGroups?.find(g => g.name === name)?.options.find(o => o.name === choice);
    if (!option || !Number.isFinite(option.price) || option.price < 0) return null;
    details.push(`${name}: ${choice}`);
    price += option.price;
  }
  if (portion.note.trim()) details.push(`ملاحظة: ${portion.note.trim()}`);
  if (!validPrice(price)) return null;
  return { product, size, variant: { ...size, price, name: details.join(' · ') } };
}

export function append(items: Selection[], next: Selection) {
  return items.length < MAX_TRAYS ? [...items, next] : items;
}

export function trayLines(items: Portion[], catalog: Product[], id: string): CartItem[] | null {
  if (!items.length || items.length > MAX_TRAYS) return null;
  const lines: CartItem[] = [];
  for (const portion of items) {
    const result = quote(portion, catalog);
    if (!result) return null;
    const { product, variant } = result;
    const found = lines.find(line => line.product.id === product.id
      && line.variant.id === variant.id && line.variant.name === variant.name && line.variant.price === variant.price);
    if (found) found.quantity++;
    else lines.push({ product, variant, quantity: 1, tray: { id, portion } });
  }
  return lines;
}

export function trayQuantity(cart: CartItem[], id: string) {
  return cart.reduce((n, line) => line.tray?.id === id ? n + line.quantity : n, 0);
}

export function restoreTray(cart: CartItem[], id: string): Selection[] {
  const items: Selection[] = [];
  for (const { tray, quantity } of cart) {
    if (tray?.id !== id || !isPortion(tray.portion) || !Number.isInteger(quantity) || quantity < 1) continue;
    for (let i = 0; i < quantity && items.length < MAX_TRAYS; i++) {
      items.push({ ...tray.portion, key: items.length });
    }
  }
  return items;
}

// Reprice builder lines at the existing order endpoint, even for persisted carts.
export function validTrayOrder(items: unknown[], catalog: Product[]) {
  const counts = new Map<string, number>();
  for (const entry of items) {
    if (!entry || typeof entry !== 'object') return false;
    if (!('tray' in entry)) continue;
    const item = entry as Partial<import('../types').OrderItem> & { tray?: TrayItem };
    const { tray, quantity } = item;
    if (!tray || typeof tray.id !== 'string' || !tray.id || !quantity || !Number.isInteger(quantity) || quantity < 1) return false;
    const count = (counts.get(tray.id) ?? 0) + quantity;
    if (count > MAX_TRAYS) return false;
    counts.set(tray.id, count);
    const result = quote(tray.portion, catalog);
    if (!result || result.product.id !== item.productId || result.product.name !== item.name
      || result.variant.id !== item.variantId || result.variant.name !== item.variantName
      || result.variant.price !== item.price) return false;
  }
  return true;
}
