const localWidths: Record<string, number> = { '/amalieh.jpg': 1284, '/coca-cola.jpg': 1280 };

const localFoodPhotoPrefixes = ['/هاكثون%20سلوك%20المشتري/', '/media/menu-art/', '/media/product-photos/'];

export function isCleanMenuPhoto(src?: string) {
  return !!src && localFoodPhotoPrefixes.some(prefix => src.startsWith(prefix));
}

export function isBurgerProductPhoto(src?: string) {
  return !!src && (src.endsWith('/kunafa-burger.jpg') || src.includes('3.jpeg'));
}
export function productImageFitClass(src?: string, fallback = 'object-cover') {
  return isCleanMenuPhoto(src) ? 'object-cover object-center' : fallback;
}

export function productImageSources(src?: string) {
  if (!src || !Object.prototype.hasOwnProperty.call(localWidths, src)) return undefined;
  const stem = src.slice(0, -4);
  return [400, 800].map(width => stem + '-' + width + '.webp ' + width + 'w')
    .concat(src + ' ' + localWidths[src] + 'w').join(', ');
}
