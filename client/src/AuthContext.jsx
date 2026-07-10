import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('skymarket_user'));
    } catch {
      return null;
    }
  });
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  // Load the user's saved listings so hearts light up everywhere.
  useEffect(() => {
    if (!user) {
      setFavoriteIds(new Set());
      return;
    }
    api('/api/favorites/ids')
      .then((ids) => setFavoriteIds(new Set(ids)))
      .catch(() => {});
  }, [user]);

  function saveSession({ token, user }) {
    localStorage.setItem('skymarket_token', token);
    localStorage.setItem('skymarket_user', JSON.stringify(user));
    setUser(user);
  }

  async function login(email, password) {
    saveSession(await api('/api/auth/login', { method: 'POST', body: { email, password } }));
  }

  async function register(details) {
    saveSession(await api('/api/auth/register', { method: 'POST', body: details }));
  }

  function logout() {
    localStorage.removeItem('skymarket_token');
    localStorage.removeItem('skymarket_user');
    setUser(null);
  }

  async function toggleFavorite(listingId) {
    const { favorited } = await api(`/api/favorites/${listingId}/toggle`, { method: 'POST' });
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (favorited) next.add(listingId);
      else next.delete(listingId);
      return next;
    });
    return favorited;
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout, favoriteIds, toggleFavorite }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
