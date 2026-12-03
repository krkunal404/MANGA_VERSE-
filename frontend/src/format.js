// Small display helpers shared by cards and the details page.

export function formatYears(m, { short = false } = {}) {
  if (!m.startYear) return '';
  if (m.status === 'ongoing') return short ? `${m.startYear}–` : `${m.startYear} – present`;
  if (m.status === 'hiatus') return short ? `${m.startYear}– · hiatus` : `${m.startYear} – (on hiatus)`;
  return m.endYear ? `${m.startYear}–${m.endYear}` : `${m.startYear}`;
}

export function formatByline(m) {
  if (m.artist && !m.artist.startsWith(m.author)) return `Story by ${m.author} · Art by ${m.artist}`;
  return `By ${m.author}`;
}

export const STATUS_LABEL = { ongoing: 'Ongoing', completed: 'Completed', hiatus: 'On hiatus' };
