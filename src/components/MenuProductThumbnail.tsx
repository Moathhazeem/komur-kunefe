import React, { useEffect, useState } from 'react';
import { Droplets, Flame } from 'lucide-react';
import { productImageFitClass } from '../utils/productImage';

interface MenuProductThumbnailProps {
  src: string;
  alt: string;
  isHealthySyrup?: boolean;
  className?: string;
}

/** Displays a product thumbnail resolved from the Menu single source of truth. */
export const MenuProductThumbnail: React.FC<MenuProductThumbnailProps> = ({
  src,
  alt,
  isHealthySyrup = false,
  className = 'h-12 w-12 shrink-0 rounded-xl border border-[#35241A]/10 bg-[#F0E8DC]',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className={`overflow-hidden ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={`h-full w-full ${productImageFitClass(src)}`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#35241A] text-[#DAB775]">
          {isHealthySyrup ? <Droplets className="h-5 w-5" /> : <Flame className="h-5 w-5" />}
        </div>
      )}
    </div>
  );
};
