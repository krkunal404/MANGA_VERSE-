import { useState } from 'react';
import { assetUrl } from '../api.js';

// A manga volume drawn as a physical book: cover art, a lit spine on the left
// and stacked page edges on the right (all CSS, see .book in styles.css).
// Render with key={manga.slug} when the manga can change in place.
export default function Book({ manga, size = 'md', eager = false, className = '' }) {
  const fallback = assetUrl(`/api/assets/covers/${manga.slug}.svg`);
  const [src, setSrc] = useState(assetUrl(manga.coverUrl));

  return (
    <div className={`book book--${size} ${className}`}>
      <img
        src={src}
        alt=""
        width="300"
        height="450"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => src !== fallback && setSrc(fallback)}
      />
    </div>
  );
}
