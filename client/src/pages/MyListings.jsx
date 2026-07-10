import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatNaira, timeAgo } from '../api';

export default function MyListings() {
  const [listings, setListings] = useState(null);
  const [error, setError] = useState('');

  function refresh() {
    api('/api/my/listings').then(setListings).catch((e) => setError(e.message));
  }

  useEffect(refresh, []);

  async function toggleSold(listing) {
    try {
      await api('/api/listings/' + listing.id, {
        method: 'PATCH',
        body: { status: listing.status === 'sold' ? 'available' : 'sold' },
      });
      refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(listing) {
    if (!window.confirm(`Delete "${listing.title}" permanently?`)) return;
    try {
      await api('/api/listings/' + listing.id, { method: 'DELETE' });
      refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="container narrow">
      <h1>My listings</h1>
      {error && <p className="form-error">{error}</p>}
      {!listings && !error && <p className="muted">Loading…</p>}

      {listings && listings.length === 0 && (
        <div className="empty-state">
          <p>You haven't posted anything yet.</p>
          <Link to="/post" className="btn btn-primary">+ Sell your first item</Link>
        </div>
      )}

      {listings && listings.length > 0 && (
        <ul className="my-list">
          {listings.map((l) => (
            <li key={l.id} className={'my-item' + (l.status === 'sold' ? ' sold' : '')}>
              <Link to={'/listing/' + l.id} className="my-item-info">
                <span className="my-item-title">{l.title}</span>
                <span className="muted">
                  {formatNaira(l.price)} · {l.category} · {timeAgo(l.createdAt)}
                  {l.status === 'sold' && ' · SOLD'}
                </span>
              </Link>
              <div className="my-item-actions">
                <button className="btn btn-outline btn-sm" onClick={() => toggleSold(l)}>
                  {l.status === 'sold' ? 'Relist' : 'Mark sold'}
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(l)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
