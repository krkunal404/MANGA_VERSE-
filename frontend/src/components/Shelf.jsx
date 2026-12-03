import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useFetch } from '../hooks/useFetch.js';
import MangaCard from './MangaCard.jsx';
import { EmptyState, ErrorState } from './States.jsx';

// A horizontally scrolling bookshelf of manga with its own data loading.
export default function Shelf({ title, kicker, params, moreLink, exclude }) {
  const trackRef = useRef(null);
  const key = JSON.stringify(params);
  const { data, loading, error, retry } = useFetch((signal) => api.listManga(params, { signal }), [key]);
  const items = (data?.data || []).filter((m) => m.slug !== exclude);
  const headingId = `shelf-${title.replace(/\W+/g, '-').toLowerCase()}`;

  const scroll = (dir) => {
    const el = trackRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <section className="shelf" aria-labelledby={headingId}>
      <header className="shelf__head">
        <div>
          {kicker && <p className="kicker">{kicker}</p>}
          <h2 id={headingId} className="shelf__title">{title}</h2>
        </div>
        <div className="shelf__controls">
          {moreLink && (
            <Link to={moreLink} className="link-arrow">
              See all
            </Link>
          )}
          <button type="button" className="icon-btn" onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`}>
            ←
          </button>
          <button type="button" className="icon-btn" onClick={() => scroll(1)} aria-label={`Scroll ${title} right`}>
            →
          </button>
        </div>
      </header>

      {loading && !data ? (
        <ul className="shelf__track" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="card card--skeleton">
              <div className="book skeleton" />
              <div className="skeleton skeleton--line" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : items.length === 0 ? (
        <EmptyState title="Nothing on this shelf yet" />
      ) : (
        <ul className="shelf__track" ref={trackRef}>
          {items.map((m) => (
            <li key={m._id}>
              <MangaCard manga={m} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
