import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';

export default function Navbar() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const onSubmit = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/browse?search=${encodeURIComponent(q)}` : '/browse');
    setQuery('');
  };

  return (
    <header className="navbar">
      <div className="navbar__inner container">
        <Link to="/" className="logo" aria-label="MangaVerse home">
          <span className="seal logo__mark" aria-hidden="true">漫</span>
          <span className="logo__text">
            Manga<span>Verse</span>
          </span>
        </Link>
        <nav className="navbar__links" aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/browse">Browse</NavLink>
        </nav>
        <form className="navbar__search" role="search" onSubmit={onSubmit}>
          <label htmlFor="nav-search" className="sr-only">Search manga</label>
          <input
            id="nav-search"
            type="search"
            placeholder="Search titles or authors…"
            value={query}
            maxLength={100}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
      </div>
    </header>
  );
}
