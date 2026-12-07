import { useEffect, useState } from 'react';

function buildInitialState(editingBook, authors) {
  if (editingBook) {
    return {
      title: editingBook.title || '',
      author: editingBook.author?.id || editingBook.author || '',
      genre: editingBook.genre || '',
      status: editingBook.status || 'want-to-read',
      rating: editingBook.rating !== null && editingBook.rating !== undefined ? String(editingBook.rating) : '',
      pages: editingBook.pages !== null && editingBook.pages !== undefined ? String(editingBook.pages) : '',
      tags: Array.isArray(editingBook.tags) ? editingBook.tags.join(', ') : '',
      notes: editingBook.notes || '',
    };
  }
  return {
    title: '',
    author: authors[0]?.id || '',
    genre: '',
    status: 'want-to-read',
    rating: '',
    pages: '',
    tags: '',
    notes: '',
  };
}

export default function BookForm({ authors, editingBook, onSubmit, onCancelEdit, submitting, error }) {
  const [form, setForm] = useState(() => buildInitialState(editingBook, authors));

  useEffect(() => {
    setForm(buildInitialState(editingBook, authors));
  }, [editingBook, authors]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const tags = form.tags
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    onSubmit({
      title: form.title.trim(),
      author: form.author,
      genre: form.genre.trim(),
      status: form.status,
      rating: form.rating === '' ? null : Number(form.rating),
      pages: form.pages === '' ? null : Number(form.pages),
      tags,
      notes: form.notes.trim(),
    });
  }

  return (
    <section className="panel">
      <h2>{editingBook ? 'Edit Book' : 'Add a Book'}</h2>
      {error && <div className="alert alert-error">{error}</div>}
      <form onSubmit={handleSubmit} className="stack-form">
        <label className="field">
          <span>Title</span>
          <input
            type="text"
            name="title"
            value={form.title}
            onChange={handleChange}
            required
            placeholder="Book title"
          />
        </label>

        <label className="field">
          <span>Author</span>
          <select name="author" value={form.author} onChange={handleChange} required>
            <option value="" disabled>
              Select an author
            </option>
            {authors.map((author) => (
              <option key={author.id} value={author.id}>
                {author.name}
              </option>
            ))}
          </select>
        </label>

        <div className="field-row">
          <label className="field">
            <span>Genre</span>
            <input
              type="text"
              name="genre"
              value={form.genre}
              onChange={handleChange}
              required
              placeholder="Science Fiction"
            />
          </label>

          <label className="field">
            <span>Status</span>
            <select name="status" value={form.status} onChange={handleChange}>
              <option value="want-to-read">Want to read</option>
              <option value="reading">Reading</option>
              <option value="finished">Finished</option>
            </select>
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>Rating (1-5)</span>
            <input
              type="number"
              name="rating"
              min="1"
              max="5"
              value={form.rating}
              onChange={handleChange}
              placeholder="Optional"
            />
          </label>

          <label className="field">
            <span>Pages</span>
            <input
              type="number"
              name="pages"
              min="1"
              value={form.pages}
              onChange={handleChange}
              placeholder="Optional"
            />
          </label>
        </div>

        <label className="field">
          <span>Tags (comma-separated)</span>
          <input
            type="text"
            name="tags"
            value={form.tags}
            onChange={handleChange}
            placeholder="classic, favorite"
          />
        </label>

        <label className="field">
          <span>Notes</span>
          <textarea
            name="notes"
            rows="2"
            value={form.notes}
            onChange={handleChange}
            placeholder="Optional notes about the book"
          />
        </label>

        <div className="button-row">
          <button type="submit" className="btn btn-primary" disabled={submitting || !authors.length}>
            {submitting ? 'Saving...' : editingBook ? 'Save Changes' : 'Add Book'}
          </button>
          {editingBook && (
            <button type="button" className="btn btn-secondary" onClick={onCancelEdit} disabled={submitting}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
