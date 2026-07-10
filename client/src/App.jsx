import { Routes, Route, Link, NavLink, useNavigate, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { api } from './api';
import Browse from './pages/Browse';
import ListingDetail from './pages/ListingDetail';
import PostItem from './pages/PostItem';
import MyListings from './pages/MyListings';
import Orders from './pages/Orders';
import Saved from './pages/Saved';
import { ChatList, ChatThread } from './pages/Chats';
import Auth from './pages/Auth';

function RequireAuth({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/auth" replace />;
}

export default function App() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [notif, setNotif] = useState({ unreadMessages: 0, pendingOrders: 0 });

  // Light polling for the nav badges (new messages / new orders).
  useEffect(() => {
    if (!user) {
      setNotif({ unreadMessages: 0, pendingOrders: 0 });
      return;
    }
    let active = true;
    const tick = () =>
      api('/api/notifications')
        .then((n) => active && setNotif(n))
        .catch(() => {});
    tick();
    const timer = setInterval(tick, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user]);

  function onSearch(e) {
    e.preventDefault();
    navigate('/?q=' + encodeURIComponent(search));
  }

  return (
    <div className="app">
      <header className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand" onClick={() => setSearch('')}>
            <span className="brand-icon">🛍️</span>
            <span>
              <strong>SkyMarket</strong>
              <small>Skyline University Nigeria</small>
            </span>
          </Link>

          <form className="search" onSubmit={onSearch}>
            <input
              type="search"
              placeholder="Search books, gadgets, fabrics, food…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" aria-label="Search">🔍</button>
          </form>

          <nav className="nav-actions">
            <NavLink to="/post" className="btn btn-primary">+ Sell</NavLink>
            {user ? (
              <>
                <NavLink to="/chats" className="nav-link">
                  💬 Chats
                  {notif.unreadMessages > 0 && <span className="badge">{notif.unreadMessages}</span>}
                </NavLink>
                <NavLink to="/orders" className="nav-link">
                  🧾 Orders
                  {notif.pendingOrders > 0 && <span className="badge">{notif.pendingOrders}</span>}
                </NavLink>
                <NavLink to="/saved" className="nav-link">❤️ Saved</NavLink>
                <NavLink to="/my-listings" className="nav-link">My Listings</NavLink>
                <button className="nav-link logout" onClick={() => { logout(); navigate('/'); }}>
                  Log out
                </button>
              </>
            ) : (
              <NavLink to="/auth" className="nav-link">Log in</NavLink>
            )}
          </nav>
        </div>
      </header>

      <main className="main">
        <Routes>
          <Route path="/" element={<Browse />} />
          <Route path="/listing/:id" element={<ListingDetail />} />
          <Route path="/post" element={<RequireAuth><PostItem /></RequireAuth>} />
          <Route path="/my-listings" element={<RequireAuth><MyListings /></RequireAuth>} />
          <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
          <Route path="/saved" element={<RequireAuth><Saved /></RequireAuth>} />
          <Route path="/chats" element={<RequireAuth><ChatList /></RequireAuth>} />
          <Route path="/chats/:id" element={<RequireAuth><ChatThread /></RequireAuth>} />
          <Route path="/auth" element={<Auth />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="footer">
        Built by students, for students of Skyline University Nigeria 🎓
      </footer>
    </div>
  );
}
