import { useState } from 'react';

export default function AuthorsSection({ authors, isAdmin, onCreateAuthor, onUpdateAuthor, onDeleteAuthor }) {
  const [name, setName] = useState('');
  const [country, setCountry] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [bio, setBio] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', country: '', birthYear: '', bio: '' });
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onCreateAuthor({
        name: name.trim(),
        country: country.trim(),
        birthYear: birthYear === '' ? null : Number(birthYear),
        bio: bio.trim(),
      });
      setName('');
      setCountry('');
      setBirthYear('');
      setBio('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(author) {
    setError('');
    setConfirmDeleteId(null);
    setEditingId(author.id);
    setEditForm({
      name: author.name || '',
      country: author.country || '',
      birthYear: author.birthYear !== null && author.birthYear !== undefined ? String(author.birthYear) : '',
      bio: author.bio || '',
    });
  }

  async function handleUpdateSubmit(event, authorId) {
    event.preventDefault();
    setError('');
    setBusyId(authorId);
    try {
      await onUpdateAuthor(authorId, {
        name: editForm.name.trim(),
        country: editForm.country.trim(),
        birthYear: editForm.birthYear === '' ? null : Number(editForm.birthYear),
        bio: editForm.bio.trim(),
      });
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirmDeleteId(null);
      setBusyId(null);
    }
  }

  async function handleDelete(authorId) {
    setError('');
    setBusyId(authorId);
    try {
      await onDeleteAuthor(authorId);
      if (editingId === authorId) {
        setEditingId(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirmDeleteId(null);
      setBusyId(null);
    }
  }

  return (
    <section className="panel">
      <h2>Authors ({authors.length})</h2>
      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleCreateSubmit} className="stack-form author-create-form">
        <h3>Add Author</h3>
        <div className="field-row">
          <label className="field">
            <span>Name</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              placeholder="Author full name"
            />
          </label>
          <label className="field">
            <span>Country</span>
            <input
              type="text"
              value={country}
              onChange={(event) => setCountry(event.target.value)}
              placeholder="Optional"
            />
          </label>
          <label className="field">
            <span>Birth Year</span>
            <input
              type="number"
              min="0"
              value={birthYear}
              onChange={(event) => setBirthYear(event.target.value)}
              placeholder="Optional"
            />
          </label>
        </div>
        <label className="field">
          <span>Bio</span>
          <input
            type="text"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            placeholder="Short biography (optional)"
          />
        </label>
        <div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Adding...' : 'Add Author'}
          </button>
        </div>
      </form>

      <ul className="author-list">
        {authors.map((author) => {
          const isEditing = editingId === author.id;
          const isBusy = busyId === author.id;

          if (isEditing) {
            return (
              <li key={author.id} className="author-item">
                <form onSubmit={(event) => handleUpdateSubmit(event, author.id)} className="stack-form">
                  <div className="field-row">
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(event) => setEditForm((prev) => ({ ...prev, name: event.target.value }))}
                      required
                      placeholder="Name"
                    />
                    <input
                      type="text"
                      value={editForm.country}
                      onChange={(event) => setEditForm((prev) => ({ ...prev, country: event.target.value }))}
                      placeholder="Country"
                    />
                    <input
                      type="number"
                      min="0"
                      value={editForm.birthYear}
                      onChange={(event) => setEditForm((prev) => ({ ...prev, birthYear: event.target.value }))}
                      placeholder="Birth year"
                    />
                  </div>
                  <input
                    type="text"
                    value={editForm.bio}
                    onChange={(event) => setEditForm((prev) => ({ ...prev, bio: event.target.value }))}
                    placeholder="Bio"
                  />
                  <div className="button-row">
                    <button type="submit" className="btn btn-primary" disabled={isBusy}>
                      {isBusy ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={isBusy}
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </li>
            );
          }

          return (
            <li key={author.id} className="author-item author-row">
              <div>
                <strong>{author.name}</strong>
                <span className="muted">
                  {author.country ? ` • ${author.country}` : ''}
                  {author.birthYear ? ` (${author.birthYear})` : ''}
                </span>
                {author.bio ? <p className="author-bio">{author.bio}</p> : null}
              </div>
              {isAdmin && (
                <div className="button-row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={isBusy}
                    onClick={() => startEdit(author)}
                  >
                    Edit
                  </button>
                  {confirmDeleteId === author.id ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={isBusy}
                        onClick={() => handleDelete(author.id)}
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
                      onClick={() => setConfirmDeleteId(author.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
