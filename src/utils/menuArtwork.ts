import type { OrderItem, Product } from '../types';

/** Editorial illustrations, not photographs of prepared restaurant orders.
 * Deliberately separate from the Product model and API prices/inventory.
 */
const artwork: Readonly<Record<string, string>> = {
  'كنافة اسطنبولية بالفستق الناعم': 'istanbul-pistachio',
  'كنافة اسطنبولية فستق اكسترا': 'pistachio-extra',
  'كنافة نابلسية ناعمة': 'nabulsi-soft',
  'كنافة اسطنبولية محيرة': 'istanbul-mhayara',
  'اسطنبولية بحشوة الجبن والفستق الحلبي': 'istanbul-pistachio',
  'اسطنبولية بالقشطة': 'cream-kunafa',
  'كنافة اسطنبولية بالشوكولاته': 'chocolate-kunafa',
  'كنافة برمة بالجبنة': 'burma-rolls',
};

function canonicalName(text: string): string {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, 'ا')
    .replace(/\s+/g, ' ').trim();
}

const index = new Map(Object.entries(artwork).map(([name, stem]) => [canonicalName(name), stem]));

export interface MenuArtwork {
  src: string;
  generated: boolean;
  kind: 'cutout' | 'editorial' | 'original' | 'photo';
}

export function getMenuArtwork(product: Pick<Product, 'name' | 'image'>, mode: 'hero' | 'thumbnail'): MenuArtwork {
  const key = canonicalName(product.name);
  if (
    product.image === '/media/kunafa-pistachio-hero.webp'
  ) {
    if (mode === 'thumbnail') {
      return { src: '/media/menu-art/istanbul-pistachio-thumb.webp', generated: true, kind: 'editorial' };
    }
    return { src: product.image, generated: false, kind: 'cutout' };
  }
  if (
    product.image.startsWith('/هاكثون%20سلوك%20المشتري/') ||
    product.image.startsWith('/هاكثون سلوك المشتري/') ||
    product.image.startsWith('/media/menu-art/') ||
    product.image.startsWith('/media/product-photos/')
  ) {
    if (mode === 'thumbnail' && product.image.startsWith('/media/menu-art/') && product.image.endsWith('-hero.webp')) {
      return { src: product.image.replace(/-hero\.webp$/, '-thumb.webp'), generated: true, kind: 'editorial' };
    }
    return { src: product.image, generated: false, kind: 'photo' };
  }
  const stem = index.get(key);
  if (mode === 'hero' && stem === 'istanbul-pistachio') {
    return { src: '/media/kunafa-pistachio-hero.webp', generated: true, kind: 'cutout' };
  }
  if (stem) {
    return { src: `/media/menu-art/${stem}-${mode === 'hero' ? 'hero' : 'thumb'}.webp`, generated: true, kind: 'editorial' };
  }
  return { src: product.image, generated: false, kind: 'original' };
}

function findCatalogProduct(
  target: { id?: string; productId?: string; name: string },
  catalogProducts?: readonly Product[],
): Product | undefined {
  if (!catalogProducts?.length) return undefined;
  const targetId = target.id ?? target.productId;
  if (targetId) {
    const byId = catalogProducts.find((item) => item.id === targetId);
    if (byId) return byId;
  }
  const normalized = canonicalName(target.name);
  return catalogProducts.find((item) => canonicalName(item.name) === normalized);
}

/** Single source of truth for a product's Menu image across Details, Cart, and Orders. */
export function resolveMenuProductImage(
  product: Pick<Product, 'id' | 'name' | 'image'>,
  catalogProducts?: readonly Product[],
): string {
  const canonical = findCatalogProduct(product, catalogProducts) ?? product;
  return getMenuArtwork(canonical, 'hero').src;
}

export function withMenuProductImage<T extends Product>(
  product: T,
  catalogProducts?: readonly Product[],
): T {
  const menuImage = resolveMenuProductImage(product, catalogProducts);
  return menuImage && menuImage !== product.image ? { ...product, image: menuImage } : product;
}

export function resolveOrderItemImage(
  item: Pick<OrderItem, 'productId' | 'name' | 'image'>,
  catalogProducts?: readonly Product[],
): string {
  const canonical = findCatalogProduct(item, catalogProducts);
  if (canonical) {
    return getMenuArtwork(canonical, 'hero').src;
  }
  return getMenuArtwork({ name: item.name, image: item.image || '' }, 'hero').src;
}
