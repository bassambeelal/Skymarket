import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, formatNaira, whatsappLink, timeAgo, imageUrl } from '../api';
import { useAuth } from '../AuthContext';
import { nextDateFor, shortDate } from '../constants';

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, favoriteIds, toggleFavorite } = useAuth();
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const [busy, setBusy] = useState(false);

  // Food order form state
  const [orderDay, setOrderDay] = useState('');
  const [orderQty, setOrderQty] = useState(1);
  const [orderNote, setOrderNote] = useState('');
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderError, setOrderError] = useState('');

  useEffect(() => {
    api('/api/listings/' + id)
      .then((l) => {
        setListing(l);
        if (l.type === 'food' && l.availableDays.length) setOrderDay(l.availableDays[0]);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const isOwner = user && listing && listing.sellerId === user.id;
  const isFood = listing?.type === 'food';
  const isFav = listing && favoriteIds.has(listing.id);

  async function markSold() {
    setBusy(true);
    try {
      const status = listing.status === 'sold' ? 'available' : 'sold';
      setListing(await api('/api/listings/' + id, { method: 'PATCH', body: { status } }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this listing permanently?')) return;
    setBusy(true);
    try {
      await api('/api/listings/' + id, { method: 'DELETE' });
      navigate('/my-listings');
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  async function messageSeller() {
    if (!user) return navigate('/auth');
    try {
      const conv = await api('/api/chats', { method: 'POST', body: { listingId: id } });
      navigate('/chats/' + conv.id);
    } catch (e) {
      setError(e.message);
    }
  }

  async function placeOrder(e) {
    e.preventDefault();
    if (!user) return navigate('/auth');
    setOrderError('');
    setBusy(true);
    try {
      await api('/api/orders', {
        method: 'POST',
        body: { listingId: id, quantity: orderQty, day: orderDay, note: orderNote },
      });
      setOrderPlaced(true);
    } catch (e2) {
      setOrderError(e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !listing) return <div className="container"><p className="form-error">{error}</p></div>;
  if (!listing) return <div className="container"><p className="muted">Loading…</p></div>;

  const total = listing.price * orderQty;

  return (
    <div className="container detail">
      <Link to="/" className="back-link">← Back to listings</Link>

      <div className="detail-grid">
        <div className="detail-images">
          {listing.images?.length ? (
            <>
              <img
                className="detail-main-image"
                src={imageUrl(listing.images[activeImage], 900)}
                alt={listing.title}
              />
              {listing.images.length > 1 && (
                <div className="thumb-row">
                  {listing.images.map((src, i) => (
                    <img
                      key={src}
                      src={imageUrl(src, 160)}
                      alt=""
                      className={i === activeImage ? 'active' : ''}
                      onClick={() => setActiveImage(i)}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="detail-placeholder">{isFood ? '🍛' : '🛍️'}</div>
          )}
        </div>

        <div className="detail-info">
          {listing.status === 'sold' && <span className="sold-badge inline">{isFood ? 'NOT TAKING ORDERS' : 'SOLD'}</span>}
          <div className="detail-title-row">
            <h1>{listing.title}</h1>
            {user && !isOwner && (
              <button
                className={'fav-btn inline' + (isFav ? ' active' : '')}
                onClick={() => toggleFavorite(listing.id).catch(() => {})}
                title={isFav ? 'Remove from saved' : 'Save listing'}
              >
                {isFav ? '❤️' : '🤍'}
              </button>
            )}
          </div>
          <div className="detail-price">
            {formatNaira(listing.price)}
            {isFood && <span className="per-unit"> per pack/unit</span>}
          </div>

          <div className="detail-chips">
            <span className="chip">{listing.category}</span>
            {!isFood && <span className="chip">{listing.condition}</span>}
            <span className="muted">Posted {timeAgo(listing.createdAt)}</span>
            {listing.views !== undefined && (
              <span className="muted">👁 {listing.views} {listing.views === 1 ? 'view' : 'views'}</span>
            )}
          </div>

          {isFood && (
            <div className="detail-chips">
              <span className="muted">Available:</span>
              {listing.availableDays.map((d) => (
                <span key={d} className="chip chip-food">{d}</span>
              ))}
            </div>
          )}

          {listing.description && <p className="detail-description">{listing.description}</p>}

          <div className="seller-box">
            <div className="seller-avatar">{(listing.seller?.name || '?')[0].toUpperCase()}</div>
            <div>
              <div className="seller-name">{listing.seller?.name || 'Unknown seller'}</div>
              <div className="muted">Skyline student</div>
            </div>
          </div>

          {error && <p className="form-error">{error}</p>}

          {/* Food pre-order box */}
          {isFood && !isOwner && listing.status === 'available' && (
            <div className="order-box">
              <h3>Place an order 🍽️</h3>
              {orderPlaced ? (
                <div className="order-success">
                  ✅ Order sent! {listing.seller?.name?.split(' ')[0] || 'The seller'} will confirm it.
                  <Link to="/orders" className="btn btn-outline btn-sm">View my orders</Link>
                </div>
              ) : user ? (
                <form onSubmit={placeOrder} className="order-form">
                  <div className="form-row">
                    <label>
                      For which day?
                      <select value={orderDay} onChange={(e) => setOrderDay(e.target.value)}>
                        {listing.availableDays.map((d) => (
                          <option key={d} value={d}>
                            {d} ({shortDate(nextDateFor(d))})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Quantity
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={orderQty}
                        onChange={(e) => setOrderQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                      />
                    </label>
                  </div>
                  <label>
                    Note for the seller (optional)
                    <input
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder="e.g. extra spicy, deliver to the school gate…"
                    />
                  </label>
                  {orderError && <p className="form-error">{orderError}</p>}
                  <button className="btn btn-primary btn-block" disabled={busy}>
                    Order {orderQty} for {orderDay} — {formatNaira(total)}
                  </button>
                </form>
              ) : (
                <p>
                  <Link to="/auth" className="btn btn-primary">Log in to order</Link>
                </p>
              )}
            </div>
          )}

          {!isOwner && (
            <div className="contact-buttons">
              <button className="btn btn-primary" onClick={messageSeller}>
                💬 Message seller
              </button>
              {listing.status === 'available' && listing.phone && (
                <>
                  <a
                    className="btn btn-whatsapp"
                    href={whatsappLink(listing.phone, listing.title)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    WhatsApp
                  </a>
                  <a className="btn btn-outline" href={'tel:' + listing.phone}>📞 Call</a>
                </>
              )}
            </div>
          )}

          {isOwner && (
            <div className="contact-buttons">
              <button className="btn btn-primary" onClick={markSold} disabled={busy}>
                {isFood
                  ? listing.status === 'sold' ? 'Resume taking orders' : '⏸ Pause orders'
                  : listing.status === 'sold' ? 'Mark as available' : '✔ Mark as sold'}
              </button>
              <button className="btn btn-danger" onClick={remove} disabled={busy}>
                🗑 Delete listing
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
