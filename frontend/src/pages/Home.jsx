import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, assetUrl } from '../api.js';
import { useFetch } from '../hooks/useFetch.js';
import Book from '../components/Book.jsx';
import Shelf from '../components/Shelf.jsx';
import { formatByline, formatYears } from '../format.js';

function Spotlight() {
  const { data } = useFetch(
    (signal) => api.listManga({ featured: true, origin: 'catalog', sort: 'rating', limit: 6 }, { signal }),
    []
  );
  const [active, setActive] = useState(0);
  const items = data?.data || [];
  const m = items[active];

  if (!m) return <section className="spotlight spotlight--empty" aria-busy="true" />;

  return (
    <section
      className="spotlight"
      aria-roledescription="carousel"
      aria-label="Featured manga"
      style={{ '--cover': `url("${assetUrl(m.coverUrl)}")` }}
    >
      <div className="spotlight__backdrop" aria-hidden="true" />
      <div className="container spotlight__inner">
        <p className="spotlight__vertical" aria-hidden="true">Spotlight · 今週の注目</p>

        <div className="spotlight__text" key={m.slug}>
          <p className="kicker">{m.demographic && `${m.demographic} · `}{m.genres.slice(0, 3).join(' / ')}</p>
          <h1 className="spotlight__title">{m.title}</h1>
          <p className="spotlight__byline">
            {formatByline(m)} · {formatYears(m)}
          </p>
          <p className="spotlight__tagline">{m.description}</p>
          <div className="actions">
            <Link to={`/manga/${m.slug}`} className="btn">
              What it's about
            </Link>
            <Link to="/browse" className="btn btn--ghost">
              Browse library
            </Link>
          </div>
        </div>

        <Link to={`/manga/${m.slug}`} className="spotlight__book" aria-label={`Open ${m.title}`} key={`book-${m.slug}`}>
          <Book manga={m} size="xl" eager />
        </Link>
      </div>

      <div className="container">
        <div className="spotlight__picker" role="group" aria-label="Choose featured manga">
          {items.map((it, i) => (
            <button
              type="button"
              key={it.slug}
              className="picker-thumb"
              aria-pressed={i === active}
              aria-label={it.title}
              onClick={() => setActive(i)}
            >
              <img src={assetUrl(it.coverUrl)} alt="" width="48" height="72" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function TopFive() {
  const { data } = useFetch((signal) => api.listManga({ sort: 'rating', limit: 5 }, { signal }), []);
  if (!data) return null;
  return (
    <section className="ranking" aria-labelledby="top5">
      <p className="kicker">Reader favourites</p>
      <h2 id="top5" className="shelf__title">Top 5 this season</h2>
      <ol className="ranking__list">
        {data.data.map((m, i) => (
          <li key={m.slug}>
            <Link to={`/manga/${m.slug}`} className="ranking__item">
              <span className="ranking__num" aria-hidden="true">{i + 1}</span>
              <Book manga={m} size="sm" key={m.slug} />
              <span className="ranking__text">
                <strong>{m.title}</strong>
                <span>{m.author}</span>
                <span className="card__rating">★ {m.rating.toFixed(1)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function GenreStrip() {
  const { data } = useFetch((signal) => api.getGenres({ signal }), []);
  if (!data) return null;
  return (
    <nav className="genre-strip" aria-label="Browse by genre">
      {data.data.map((g) => (
        <Link key={g.name} to={`/browse?genre=${encodeURIComponent(g.name)}`} className="chip">
          {g.name}
        </Link>
      ))}
    </nav>
  );
}

export default function Home() {
  return (
    <>
      <Spotlight />
      <div className="container home">
        <GenreStrip />
        <Shelf kicker="Most read" title="Trending now" params={{ sort: 'popular', limit: 12 }} moreLink="/browse?sort=popular" />
        <TopFive />
        <Shelf kicker="Fresh chapters" title="Recently updated" params={{ sort: 'updated', limit: 12 }} moreLink="/browse?sort=updated" />
        <Shelf
          kicker="Made for MangaVerse"
          title="MangaVerse Originals"
          params={{ origin: 'original', sort: 'rating', limit: 12 }}
          moreLink="/browse?origin=original"
        />
      </div>
    </>
  );
}
