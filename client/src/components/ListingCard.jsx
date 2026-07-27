import { Link } from 'react-router-dom';
import { formatNaira, timeAgo, imageUrl } from '../api';
import { CATEGORY_EMOJI } from '../constants';
import { useAuth } from '../AuthContext';

export default function ListingCard({ listing }) {
  const { user, favoriteIds, toggleFavorite } = useAuth();
  const isFav = favoriteIds.has(listing.id);
  const isFood = listing.type === 'food';

  function onHeart(e) {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(listing.id).catch(() => {});
  }

  return (
    <Link to={`/listing/${listing.id}`} className="card">
      <div className="card-image">
        {listing.images?.length ? (
          <img src={imageUrl(listing.images[0], 400)} alt={listing.title} loading="lazy" />
        ) : (
          <div className="card-placeholder" data-category={listing.category}>
            {CATEGORY_EMOJI[listing.category] || '📦'}
          </div>
        )}
        {listing.status === 'sold' && <span className="sold-badge">SOLD</span>}
        {isFood && <span className="food-badge">🍽 Pre-order</span>}
        {user && listing.sellerId !== user.id && (
          <button
            className={'fav-btn' + (isFav ? ' active' : '')}
            onClick={onHeart}
            aria-label={isFav ? 'Remove from saved' : 'Save listing'}
            title={isFav ? 'Remove from saved' : 'Save listing'}
          >
            {isFav ? '❤️' : '🤍'}
          </button>
        )}
      </div>
      <div className="card-body">
        <div className="card-price">{formatNaira(listing.price)}</div>
        <div className="card-title">{listing.title}</div>
        <div className="card-meta">
          {isFood ? (
            <span className="chip chip-food">
              {listing.availableDays.map((d) => d.slice(0, 3)).join(' · ')}
            </span>
          ) : (
            <span className="chip">{listing.condition}</span>
          )}
          <span className="card-time">{timeAgo(listing.createdAt)}</span>
        </div>
      </div>
    </Link>
  );
}
