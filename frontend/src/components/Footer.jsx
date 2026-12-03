export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <p className="footer__brand">
          <span className="seal" aria-hidden="true">漫</span> MangaVerse, a DevOps mini project
        </p>
        <p>
          Published manga are shown for discovery only: cover images are fetched from MangaDex and remain
          the property of their authors and publishers, and no real chapters are hosted. MangaVerse Originals,
          their stories and artwork were created for this demo. Ratings and view counts are sample data.
        </p>
      </div>
    </footer>
  );
}
