import { useState } from 'react';

export default function BookList({ books, busyBookId, onEdit, onStatusChange, onDelete }) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  if (books.length === 0) {
    return (
      <section className="panel">
        <h2>Your Books</h2>
        <p className="muted">No books match your current filters yet.</p>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>Your Books ({books.length})</h2>
      <ul className="book-list">
        {books.map((book) => {
          const isBusy = busyBookId === book.id;
          const isConfirming = confirmDeleteId === book.id;
          return (
            <li key={book.id} className="book-card">
              <div className="book-card-header">
                <div>
                  <h3>{book.title}</h3>
                  <p className="book-author">by {book.author?.name || 'Unknown author'}</p>
                </div>
                <span className={`status-badge status-${book.status}`}>{book.status}</span>
              </div>

              <div className="book-meta">
                <span>Genre: {book.genre}</span>
                <span>Rating: {book.rating !== null && book.rating !== undefined ? `${book.rating} / 5` : 'Not rated'}</span>
                {book.pages ? <span>Pages: {book.pages}</span> : null}
              </div>

              {Array.isArray(book.tags) && book.tags.length > 0 && (
                <div className="tag-list">
                  {book.tags.map((tag) => (
                    <span key={tag} className="tag-pill">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {book.notes ? <p className="book-notes">{book.notes}</p> : null}

              <div className="book-actions">
                <label className="inline-select">
                  <span>Status:</span>
                  <select
                    value={book.status}
                    disabled={isBusy}
                    onChange={(event) => onStatusChange(book.id, event.target.value)}
                  >
                    <option value="want-to-read">want-to-read</option>
                    <option value="reading">reading</option>
                    <option value="finished">finished</option>
                  </select>
                </label>

                <div className="button-row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={isBusy}
                    onClick={() => {
                      setConfirmDeleteId(null);
                      onEdit(book);
                    }}
                  >
                    Edit
                  </button>
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={isBusy}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDelete(book.id);
                        }}
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(book.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
