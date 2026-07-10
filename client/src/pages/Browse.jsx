import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import ListingCard from '../components/ListingCard';
import { CATEGORIES as ALL_CATEGORIES } from '../constants';

const CATEGORIES = ['All', ...ALL_CATEGORIES];

export default function Browse() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const [category, setCategory] = useState('All');
  const [listings, setListings] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set('search', query);
    if (category !== 'All') params.set('category', category);

    setListings(null);
    api('/api/listings?' + params.toString())
      .then(setListings)
      .catch((e) => setError(e.message));
  }, [query, category]);

  return (
    <div className="container">
      <section className="hero">
        <h1>Buy &amp; sell on campus 🎓</h1>
        <p>Textbooks, gadgets, fabrics, food orders and more — from fellow Skyline students.</p>
      </section>

      <div className="category-row">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={'category-chip' + (category === c ? ' active' : '')}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {query && (
        <p className="results-note">
          Showing results for “{query}” {listings && `— ${listings.length} item${listings.length === 1 ? '' : 's'}`}
        </p>
      )}

      {error && <p className="form-error">{error}</p>}
      {!listings && !error && <p className="muted">Loading listings…</p>}

      {listings && listings.length === 0 && (
        <div className="empty-state">
          <p>😕 No items found{query ? ` for “${query}”` : ''} in {category === 'All' ? 'any category' : category}.</p>
          <p className="muted">Be the first to post something!</p>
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
