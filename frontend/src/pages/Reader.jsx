import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, assetUrl } from '../api.js';
import { useFetch } from '../hooks/useFetch.js';
import { EmptyState, ErrorState, Loader } from '../components/States.jsx';

function ChapterNav({ chapter, chapters, onJump }) {
  return (
    <nav className="reader__nav" aria-label="Chapter navigation">
      {chapter.prevChapterId ? (
        <Link className="btn btn--ghost" to={`/read/${chapter.prevChapterId}`}>← Prev</Link>
      ) : (
        <span className="btn btn--ghost" aria-disabled="true">← Prev</span>
      )}
      {chapters && (
        <label>
          <span className="sr-only">Jump to chapter</span>
          <select value={chapter._id} onChange={(e) => onJump(e.target.value)}>
            {chapters.map((c) => (
              <option key={c._id} value={c._id}>
                Ch. {c.number}: {c.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {chapter.nextChapterId ? (
        <Link className="btn" to={`/read/${chapter.nextChapterId}`}>Next →</Link>
      ) : (
        <span className="btn btn--ghost" aria-disabled="true">Next →</span>
      )}
    </nav>
  );
}

export default function Reader() {
  const { chapterId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, retry } = useFetch(
    async (signal) => {
      const { data: chapter } = await api.getChapter(chapterId, { signal });
      const { data: chapters } = await api.getChapters(chapter.manga.slug, { signal });
      return { chapter, chapters };
    },
    [chapterId]
  );

  const chapter = data?.chapter;

  // Keyboard shortcuts: ← / → for previous / next chapter.
  useEffect(() => {
    if (!chapter) return undefined;
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowLeft' && chapter.prevChapterId) navigate(`/read/${chapter.prevChapterId}`);
      if (e.key === 'ArrowRight' && chapter.nextChapterId) navigate(`/read/${chapter.nextChapterId}`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chapter, navigate]);

  if (loading && !data) return <Loader label="Loading chapter…" />;
  if (error) {
    return (
      <div className="container">
        {error.status === 404 || error.status === 400 ? (
          <EmptyState title="Chapter not found">
            <Link to="/browse" className="btn">Back to browse</Link>
          </EmptyState>
        ) : (
          <ErrorState error={error} onRetry={retry} />
        )}
      </div>
    );
  }

  const jump = (id) => navigate(`/read/${id}`);

  return (
    <div className="reader">
      <header className="reader__header container">
        <Link to={`/manga/${chapter.manga.slug}`} className="reader__back">← {chapter.manga.title}</Link>
        <h1>
          Chapter {chapter.number}: {chapter.title}
        </h1>
        <ChapterNav chapter={chapter} chapters={data.chapters} onJump={jump} />
      </header>

      {chapter.manga.origin === 'catalog' && (
        <p className="notice container" role="note">
          Sample pages: this is placeholder artwork that demonstrates the reader. MangaVerse does not host
          chapters of {chapter.manga.title}; please read it through its official publisher.
        </p>
      )}

      <div className="reader__pages">
        {chapter.pages.length === 0 ? (
          <EmptyState title="This chapter has no pages yet" />
        ) : (
          chapter.pages.map((src, i) => (
            <img
              key={src}
              src={assetUrl(src)}
              alt={`Page ${i + 1} of ${chapter.pages.length}`}
              loading={i < 2 ? 'eager' : 'lazy'}
              width="800"
              height="1220"
            />
          ))
        )}
      </div>

      <footer className="reader__footer container">
        <ChapterNav chapter={chapter} chapters={data.chapters} onJump={jump} />
        <p className="reader__hint">Tip: use ← and → keys to switch chapters.</p>
      </footer>
    </div>
  );
}
