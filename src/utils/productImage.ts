const localWidths: Record<string, number> = {};

const localFoodPhotoPrefixes = [
  '/هاكثون%20سلوك%20المشتري/',
  '/هاكثون سلوك المشتري/',
  '/media/menu-art/',
  '/media/product-photos/',
  '/media/kunafa-pistachio-hero.webp',
];

const BURGER_PHOTO_ENCODED = encodeURIComponent('هاي بدل البرغر.jpeg');
const RAISED_PRODUCT_PHOTOS = [
  encodeURIComponent('فطير بالحليب.jpeg'),
  encodeURIComponent('بصله الفستق.jpeg'),
];

/** Products whose source photos need a slightly lower object-position to raise the visible food. */
export function isRaisedProductPhoto(src?: string) {
  return !!src && RAISED_PRODUCT_PHOTOS.some(photo => src.endsWith(`/${photo}`));
}

export function isCleanMenuPhoto(src?: string) {
  return !!src && localFoodPhotoPrefixes.some(prefix => src.startsWith(prefix));
}

export function isBurgerProductPhoto(src?: string) {
  return !!src && (
    src.endsWith('/kunafa-burger.jpg') ||
    src.includes('3.jpeg') ||
    src.includes(BURGER_PHOTO_ENCODED) ||
    src.includes('هاي بدل البرغر.jpeg')
  );
}
export function productImageFitClass(src?: string, fallback = 'object-cover') {
  if (isCleanMenuPhoto(src)) return `object-contain ${isRaisedProductPhoto(src) ? 'object-[center_75%]' : 'object-center'}`;
  return isRaisedProductPhoto(src) ? `${fallback} object-[center_75%]` : fallback;
}

export function productImageSources(src?: string) {
  if (!src || !Object.prototype.hasOwnProperty.call(localWidths, src)) return undefined;
  const stem = src.slice(0, -4);
  return [400, 800].map(width => stem + '-' + width + '.webp ' + width + 'w')
    .concat(src + ' ' + localWidths[src] + 'w').join(', ');
}
