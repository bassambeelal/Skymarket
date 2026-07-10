import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatNaira, timeAgo, whatsappLink } from '../api';

const STATUS_LABEL = {
  pending: 'Pending',
  accepted: 'Accepted',
  completed: 'Completed',
  declined: 'Declined',
  cancelled: 'Cancelled',
};

function StatusChip({ status }) {
  return <span className={'status-chip status-' + status}>{STATUS_LABEL[status] || status}</span>;
}

function prettyDate(isoDate) {
  return new Date(isoDate + 'T12:00:00').toLocaleDateString('en-NG', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
}

export default function Orders() {
  const [tab, setTab] = useState('buying');
  const [mine, setMine] = useState(null);
  const [received, setReceived] = useState(null);
  const [error, setError] = useState('');

  function refresh() {
    api('/api/orders/mine').then(setMine).catch((e) => setError(e.message));
    api('/api/orders/received').then(setReceived).catch((e) => setError(e.message));
  }

  useEffect(refresh, []);

  async function setStatus(order, status) {
    try {
      await api('/api/orders/' + order.id, { method: 'PATCH', body: { status } });
      refresh();
    } catch (e) {
      setError(e.message);
    }
  }

  const selling = tab === 'selling';
  const list = selling ? received : mine;
  const pendingReceived = received?.filter((o) => o.status === 'pending').length || 0;

  return (
    <div className="container narrow">
      <h1>Orders 🧾</h1>

      <div className="category-row tabs">
        <button
          className={'category-chip' + (!selling ? ' active' : '')}
          onClick={() => setTab('buying')}
        >
          My orders {mine ? `(${mine.length})` : ''}
        </button>
        <button
          className={'category-chip' + (selling ? ' active' : '')}
          onClick={() => setTab('selling')}
        >
          Received {pendingReceived > 0 ? `(${pendingReceived} pending)` : received ? `(${received.length})` : ''}
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}
      {!list && !error && <p className="muted">Loading…</p>}

      {list && list.length === 0 && (
        <div className="empty-state">
          {selling ? (
            <>
              <p>No orders received yet.</p>
              <p className="muted">Post a food listing and orders will show up here.</p>
            </>
          ) : (
            <>
              <p>You haven't ordered anything yet.</p>
              <Link to="/?q=" className="btn btn-primary">Browse food &amp; drinks</Link>
            </>
          )}
        </div>
      )}

      {list && list.length > 0 && (
        <div className="order-list">
          {list.map((o) => (
            <div key={o.id} className="order-card">
              <div className="order-head">
                <Link to={'/listing/' + o.listingId} className="order-title">{o.title}</Link>
                <StatusChip status={o.status} />
              </div>
              <div className="order-details">
                <span>
                  {o.quantity} × {formatNaira(o.unitPrice)} ={' '}
                  <strong>{formatNaira(o.quantity * o.unitPrice)}</strong>
                </span>
                <span>📅 For {prettyDate(o.deliveryDate)}</span>
              </div>
              {o.note && <div className="order-note">📝 “{o.note}”</div>}
              <div className="order-details muted">
                <span>
                  {selling ? <>From <strong>{o.buyerName}</strong></> : <>Seller: <strong>{o.sellerName}</strong></>}
                  {' · '}
                  {timeAgo(o.createdAt)}
                </span>
              </div>
              <div className="order-actions">
                {selling && o.status === 'pending' && (
                  <>
                    <button className="btn btn-primary btn-sm" onClick={() => setStatus(o, 'accepted')}>
                      ✔ Accept
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => setStatus(o, 'declined')}>
                      Decline
                    </button>
                  </>
                )}
                {selling && o.status === 'accepted' && (
                  <button className="btn btn-primary btn-sm" onClick={() => setStatus(o, 'completed')}>
                    ✅ Mark completed
                  </button>
                )}
                {!selling && o.status === 'pending' && (
                  <button className="btn btn-danger btn-sm" onClick={() => setStatus(o, 'cancelled')}>
                    Cancel order
                  </button>
                )}
                {(selling ? o.buyerPhone : o.sellerPhone) && (o.status === 'pending' || o.status === 'accepted') && (
                  <a
                    className="btn btn-whatsapp btn-sm"
                    href={whatsappLink(selling ? o.buyerPhone : o.sellerPhone, o.title)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    💬 WhatsApp
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
