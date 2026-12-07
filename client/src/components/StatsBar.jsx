export default function StatsBar({ stats }) {
  const byStatus = stats?.byStatus || {};

  return (
    <section className="stats-grid" aria-label="Reading statistics">
      <div className="stat-card">
        <span className="stat-label">Total Books</span>
        <strong className="stat-value">{stats?.totalBooks ?? 0}</strong>
      </div>
      <div className="stat-card">
        <span className="stat-label">Want to Read</span>
        <strong className="stat-value">{byStatus['want-to-read'] ?? 0}</strong>
      </div>
      <div className="stat-card">
        <span className="stat-label">Reading</span>
        <strong className="stat-value">{byStatus.reading ?? 0}</strong>
      </div>
      <div className="stat-card">
        <span className="stat-label">Finished</span>
        <strong className="stat-value">{byStatus.finished ?? 0}</strong>
      </div>
      <div className="stat-card">
        <span className="stat-label">Rated Books</span>
        <strong className="stat-value">{stats?.ratedBooks ?? 0}</strong>
      </div>
      <div className="stat-card">
        <span className="stat-label">Average Rating</span>
        <strong className="stat-value">
          {stats?.averageRating !== null && stats?.averageRating !== undefined ? stats.averageRating : '-'}
        </strong>
      </div>
    </section>
  );
}
