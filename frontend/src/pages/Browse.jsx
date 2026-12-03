import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useFetch } from '../hooks/useFetch.js';
import MangaCard from '../components/MangaCard.jsx';
import Pagination from '../components/Pagination.jsx';
import { CardGridSkeleton, EmptyState, ErrorState } from '../components/States.jsx';

const SORTS = [
  ['popular', 'Most popular'],
  ['rating', 'Top rated'],
  ['updated', 'Recently updated'],
  ['title', 'Title A–Z'],
];
const STATUSES = [
  ['', 'Any status'],
  ['ongoing', 'Ongoing'],
  ['completed', 'Completed'],
  ['hiatus', 'Hiatus'],
];
const ORIGINS = [
  ['', 'Everything'],
  ['catalog', 'Published manga'],
  ['original', 'MangaVerse Originals'],
];
const PAGE_SIZE = 18;

export default function Browse() {
  // Filters live in the URL so searches are shareable and survive refresh.
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const genre = params.get('genre') || '';
  const status = params.get('status') || '';
  const origin = params.get('origin') || '';
  const sort = params.get('sort') || 'popular';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, String(v)) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  // Debounce typing so we don't fire a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput.trim() !== search) update({ search: searchInput.trim() });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const genres = useFetch((signal) => api.getGenres({ signal }), []);
  const list = useFetch(
    (signal) => api.listManga({ search, genre, status, origin, sort, page, limit: PAGE_SIZE }, { signal }),
    [search, genre, status, origin, sort, page]
  );

  const hasFilters = search || genre || status || origin;

  return (
    <div className="container">
      <header className="page-head">
        <p className="kicker">The library</p>
        <h1 className="page-title">Browse</h1>
      </header>

      <div className="filters">
        <div className="filters__row">
          <label className="field field--grow">
            <span>Search</span>
            <input
              type="search"
              placeholder="Title or author"
              value={searchInput}
              maxLength={100}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Collection</span>
            <select value={origin} onChange={(e) => update({ origin: e.target.value })}>
              {ORIGINS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Status</span>
            <select value={status} onChange={(e) => update({ status: e.target.value })}>
              {STATUSES.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sort by</span>
            <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="chips" role="group" aria-label="Filter by genre">
          <button type="button" className={`chip ${!genre ? 'chip--active' : ''}`} aria-pressed={!genre} onClick={() => update({ genre: '' })}>
            All genres
          </button>
          {genres.data?.data.map((g) => (
            <button
              type="button"
              key={g.name}
              className={`chip ${genre === g.name ? 'chip--active' : ''}`}
              aria-pressed={genre === g.name}
              onClick={() => update({ genre: genre === g.name ? '' : g.name })}
            >
              {g.name} <span className="chip__count">{g.count}</span>
            </button>
          ))}
        </div>
      </div>

      {list.loading && !list.data ? (
        <CardGridSkeleton count={PAGE_SIZE} />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={list.retry} />
      ) : list.data.data.length === 0 ? (
        <EmptyState
          title="No manga match your filters"
          hint={search ? `Nothing found for “${search}”. Check the spelling or try an author's name.` : 'Try another genre or status.'}
        >
          {hasFilters && (
            <button type="button" className="btn btn--ghost" onClick={() => setParams({})}>
              Clear filters
            </button>
          )}
        </EmptyState>
      ) : (
        <>
          <p className="results-count" aria-live="polite">
            {list.data.pagination.total} result{list.data.pagination.total === 1 ? '' : 's'}
          </p>
          <div className={`grid ${list.loading ? 'grid--loading' : ''}`}>
            {list.data.data.map((m) => (
              <MangaCard key={m._id} manga={m} />
            ))}
          </div>
          <Pagination page={page} totalPages={list.data.pagination.totalPages} onChange={(p) => update({ page: p })} />
        </>
      )}
    </div>
  );
}
