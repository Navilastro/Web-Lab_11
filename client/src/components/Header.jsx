export default function Header({ user, onLogout }) {
  return (
    <header className="top-header">
      <div>
        <h1>Reading List</h1>
        <p className="subtitle">Personal book tracker</p>
      </div>
      <div className="user-controls">
        <span className="user-email">{user?.email}</span>
        <span className={`role-badge role-${user?.role || 'user'}`}>{user?.role}</span>
        <button type="button" className="btn btn-secondary" onClick={onLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
