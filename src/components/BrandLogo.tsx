import React, { useId } from 'react';

export function BrandLogo({ logoUrl, footer = false }: { logoUrl?: string; footer?: boolean }) {
  const gold = useId().replace(/:/g, '');
  const name = 'Kömür Künefe — كنافة عالفحم';
  const size = footer ? 'w-[220px] max-w-full' : 'w-[clamp(122px,40vw,174px)]';

  if (logoUrl) {
    return <img src={logoUrl} alt={name} className={size + ' h-12 object-contain object-right'} />;
  }

  return (
    <svg role="img" aria-label={name} viewBox="0 0 1390 360" className={size + ' block h-auto'}>
      <defs>
        {/* Map the gold tones to a brighter range on dark surfaces. White has zero saturation. */}
        <filter id={gold} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="
            .53 0 0 0 .47
            0 .77 0 0 .23
            0 0 .82 0 .14
            1.75 0 -1.75 0 -.055" />
        </filter>
      </defs>
      <svg width="1100" height="360" viewBox="202 295 1100 360" overflow="hidden">
        <image href="/media/komur-logo.jpeg" width="1536" height="1536" filter={`url(#${gold})`} />
      </svg>
      <svg x="1110" width="280" height="360" viewBox="550 740 394 514" overflow="hidden">
        <image href="/media/komur-logo.jpeg" width="1536" height="1536" filter={`url(#${gold})`} />
      </svg>
    </svg>
  );
}
