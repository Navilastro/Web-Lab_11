import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { createBook, deleteBook, getBooks, getStats, patchBook, updateBook } from '../api/books.js';
import { createAuthor, deleteAuthor, getAuthors, updateAuthor } from '../api/authors.js';
import Header from '../components/Header.jsx';
import StatsBar from '../components/StatsBar.jsx';
import BookForm from '../components/BookForm.jsx';
import BookList from '../components/BookList.jsx';
import AuthorsSection from '../components/AuthorsSection.jsx';

export default function BooksPage() {
  const { user, logout } = useAuth();

  const [books, setBooks] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({ search: '', status: '', genre: '', tag: '' });
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [formError, setFormError] = useState('');
  const [editingBook, setEditingBook] = useState(null);
  const [savingBook, setSavingBook] = useState(false);
  const [busyBookId, setBusyBookId] = useState(null);
  const [formKey, setFormKey] = useState(0);

  const loadBooksAndStats = useCallback(async (activeFilters) => {
    const [booksData, statsData] = await Promise.all([getBooks(activeFilters), getStats()]);
    setBooks(booksData);
    setStats(statsData);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      setLoading(true);
      setPageError('');
      try {
        const [booksData, authorsData, statsData] = await Promise.all([
          getBooks(filters),
          getAuthors(),
          getStats(),
        ]);
        if (!active) return;
        setBooks(booksData);
        setAuthors(authorsData);
        setStats(statsData);
      } catch (err) {
        if (active) setPageError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [filters]);

  async function refreshStats() {
    const statsData = await getStats();
    setStats(statsData);
  }

  async function handleSaveBook(payload) {
    setFormError('');
    setSavingBook(true);
    try {
      if (editingBook) {
        const updated = await updateBook(editingBook.id, payload);
        setBooks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setEditingBook(null);
      } else {
        const created = await createBook(payload);
        setBooks((prev) => [created, ...prev]);
        setFormKey((prev) => prev + 1);
      }
      await refreshStats();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingBook(false);
    }
  }

  async function handleStatusChange(bookId, nextStatus) {
    setPageError('');
    setBusyBookId(bookId);
    try {
      const updated = await patchBook(bookId, { status: nextStatus });
      setBooks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      await refreshStats();
    } catch (err) {
      setPageError(err.message);
    } finally {
      setBusyBookId(null);
    }
  }

  async function handleDeleteBook(bookId) {
    setPageError('');
    setBusyBookId(bookId);
    try {
      await deleteBook(bookId);
      setBooks((prev) => prev.filter((item) => item.id !== bookId));
      if (editingBook?.id === bookId) {
        setEditingBook(null);
      }
      await refreshStats();
    } catch (err) {
      setPageError(err.message);
    } finally {
      setBusyBookId(null);
    }
  }

  async function handleCreateAuthor(payload) {
    const created = await createAuthor(payload);
    setAuthors((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
  }

  async function handleUpdateAuthor(authorId, payload) {
    const updated = await updateAuthor(authorId, payload);
    setAuthors((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)).sort((a, b) => a.name.localeCompare(b.name))
    );
    await loadBooksAndStats(filters);
  }

  async function handleDeleteAuthor(authorId) {
    await deleteAuthor(authorId);
    setAuthors((prev) => prev.filter((item) => item.id !== authorId));
  }

  function handleFilterChange(event) {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  }

  function clearFilters() {
    setFilters({ search: '', status: '', genre: '', tag: '' });
  }

  const statsGenres = Object.keys(stats?.byGenre || {});
  const genreOptions = (
    filters.genre && !statsGenres.includes(filters.genre)
      ? [...statsGenres, filters.genre]
      : statsGenres
  ).sort((a, b) => a.localeCompare(b));

  return (
    <main className="app">
      <Header user={user} onLogout={logout} />

      {pageError && <div className="alert alert-error">{pageError}</div>}

      <StatsBar stats={stats} />

      <section className="panel filter-bar" aria-label="Book filters">
        <input
          type="text"
          name="search"
          value={filters.search}
          onChange={handleFilterChange}
          placeholder="Search by title..."
        />
        <select name="status" value={filters.status} onChange={handleFilterChange}>
          <option value="">All statuses</option>
          <option value="want-to-read">want-to-read</option>
          <option value="reading">reading</option>
          <option value="finished">finished</option>
        </select>
        <select name="genre" value={filters.genre} onChange={handleFilterChange}>
          <option value="">All genres</option>
          {genreOptions.map((genre) => (
            <option key={genre} value={genre}>
              {genre}
            </option>
          ))}
        </select>
        <input
          type="text"
          name="tag"
          value={filters.tag}
          onChange={handleFilterChange}
          placeholder="Filter by tag"
        />
        <button type="button" className="btn btn-secondary" onClick={clearFilters}>
          Clear
        </button>
      </section>

      <div className="content-grid">
        <BookForm
          key={editingBook ? editingBook.id : `new-${formKey}`}
          authors={authors}
          editingBook={editingBook}
          onSubmit={handleSaveBook}
          onCancelEdit={() => {
            setEditingBook(null);
            setFormError('');
          }}
          submitting={savingBook}
          error={formError}
        />

        {loading ? (
          <section className="panel">
            <p className="muted">Loading your reading list...</p>
          </section>
        ) : (
          <BookList
            books={books}
            busyBookId={busyBookId}
            onEdit={(book) => {
              setFormError('');
              setEditingBook(book);
            }}
            onStatusChange={handleStatusChange}
            onDelete={handleDeleteBook}
          />
        )}
      </div>

      <AuthorsSection
        authors={authors}
        isAdmin={user?.role === 'admin'}
        onCreateAuthor={handleCreateAuthor}
        onUpdateAuthor={handleUpdateAuthor}
        onDeleteAuthor={handleDeleteAuthor}
      />
    </main>
  );
}
