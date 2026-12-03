import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container state state--hero">
      <p className="state__art" aria-hidden="true">404</p>
      <h1 className="state__title">This page wandered off into another universe</h1>
      <p>The link may be old, or the manga was moved. Try the library instead.</p>
      <div className="actions">
        <Link to="/" className="btn">Go home</Link>
        <Link to="/browse" className="btn btn--ghost">Browse library</Link>
      </div>
    </div>
  );
}
