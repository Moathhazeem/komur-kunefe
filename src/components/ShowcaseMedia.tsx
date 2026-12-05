import { useState } from 'react';
import type { Product } from '../types';
import { isRaisedProductPhoto, productImageSources } from '../utils/productImage';
import { getMenuArtwork } from '../utils/menuArtwork';

export function ShowcaseMedia({ product, hero = false }: { product: Product; hero?: boolean }) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const artwork = getMenuArtwork(product, hero ? 'hero' : 'thumbnail');
  const displayImage = failedSources.includes(artwork.src) ? product.image : artwork.src;
  const available = !!displayImage && !failedSources.includes(displayImage);
  return <>
    {available ? <img src={displayImage} srcSet={displayImage === product.image ? productImageSources(displayImage) : undefined}
      sizes={hero ? '(min-width: 900px) 48vw, 90vw' : '110px'}
      alt={hero ? product.name : ''} loading={hero ? 'eager' : 'lazy'} decoding="async"
      style={isRaisedProductPhoto(displayImage) ? { objectPosition: 'center 75%' } : undefined}
      onError={() => setFailedSources((prev) => (prev.includes(displayImage) ? prev : [...prev, displayImage]))} />
      : <span className="showcase-media-fallback">{hero ? 'صورة الصنف غير متاحة' : product.name}</span>}
    {hero && available && product.imageCredit && <span className="showcase-credit">
      {product.imageCreditUrl ? <a href={product.imageCreditUrl} target="_blank" rel="noreferrer">{product.imageCredit}</a> : product.imageCredit}
    </span>}
  </>;
}
