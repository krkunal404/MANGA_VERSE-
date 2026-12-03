import { Link } from 'react-router-dom';
import Book from './Book.jsx';
import { formatYears } from '../format.js';

export default function MangaCard({ manga }) {
  return (
    <Link to={`/manga/${manga.slug}`} className="card" aria-label={`${manga.title} by ${manga.author}`}>
      <Book manga={manga} key={manga.slug} />
      {manga.origin === 'original' && <span className="seal seal--card" aria-hidden="true">原</span>}
      <div className="card__body">
        <h3 className="card__title">{manga.title}</h3>
        <p className="card__meta">
          <span>{manga.author}</span>
        </p>
        <p className="card__meta card__meta--row">
          <span className="card__rating" aria-label={`Rating ${manga.rating} out of 10`}>★ {manga.rating.toFixed(1)}</span>
          <span>{formatYears(manga, { short: true }) || `${manga.chapterCount} ch.`}</span>
        </p>
      </div>
    </Link>
  );
}
