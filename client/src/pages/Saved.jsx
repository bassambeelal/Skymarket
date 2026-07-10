import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import ListingCard from '../components/ListingCard';

export default function Saved() {
  const { favoriteIds } = useAuth();
  const [listings, setListings] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/favorites').then(setListings).catch((e) => setError(e.message));
  }, [favoriteIds]);

  return (
    <div className="container">
      <h1>Saved listings ❤️</h1>
      {error && <p className="form-error">{error}</p>}
      {!listings && !error && <p className="muted">Loading…</p>}

      {listings && listings.length === 0 && (
        <div className="empty-state">
          <p>Nothing saved yet.</p>
          <p className="muted">Tap the 🤍 on any listing to keep it here.</p>
          <Link to="/" className="btn btn-primary">Browse listings</Link>
        </div>
      )}

      {listings && listings.length > 0 && (
        <div className="grid">
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </div>
      )}
    </div>
  );
}
