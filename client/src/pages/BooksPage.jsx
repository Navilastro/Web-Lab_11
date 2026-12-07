import { useAuth } from '../AuthContext.jsx';

export default function BooksPage() {
  const { user, logout } = useAuth();

  return (
    <main className="app">
      <h1>Reading List</h1>
      <p>
        Signed in as {user?.email} ({user?.role})
      </p>
      <button type="button" onClick={logout}>
        Log out
      </button>
    </main>
  );
}
