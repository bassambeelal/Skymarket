import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { CATEGORIES, CONDITIONS, DAYS } from '../constants';

const ITEM_CATEGORIES = CATEGORIES.filter((c) => c !== 'Food & Drinks');

export default function PostItem() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [type, setType] = useState('item');
  const [form, setForm] = useState({
    title: '',
    description: '',
    price: '',
    category: 'Textbooks',
    condition: 'Good',
    phone: user?.phone || '',
  });
  const [days, setDays] = useState([]);
  const [images, setImages] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function set(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  function toggleDay(day) {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  function onImages(e) {
    const files = Array.from(e.target.files).slice(0, 3);
    setImages(files.map((file) => ({ file, url: URL.createObjectURL(file) })));
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (type === 'food' && days.length === 0) {
      setError('Pick at least one day you are available to sell.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      fd.append('type', type);
      if (type === 'food') fd.append('availableDays', JSON.stringify(days));
      images.forEach(({ file }) => fd.append('images', file));
      const listing = await api('/api/listings', { method: 'POST', formData: fd });
      navigate('/listing/' + listing.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const isFood = type === 'food';

  return (
    <div className="container narrow">
      <h1>Sell something 💸</h1>
      <p className="muted">Fill in the details below — your listing goes live immediately.</p>

      <form className="form" onSubmit={submit}>
        <div className="type-toggle">
          <button
            type="button"
            className={!isFood ? 'active' : ''}
            onClick={() => setType('item')}
          >
            🛍️ Item or service
            <small>Books, gadgets, fabrics, clothes…</small>
          </button>
          <button
            type="button"
            className={isFood ? 'active' : ''}
            onClick={() => setType('food')}
          >
            🍛 Food &amp; drinks (pre-order)
            <small>Buyers order for days you choose</small>
          </button>
        </div>

        <label>
          Title
          <input
            value={form.title}
            onChange={set('title')}
            placeholder={isFood ? 'e.g. Jollof Rice & Chicken (per pack)' : 'e.g. Casio fx-991EX Calculator'}
            required
          />
        </label>

        <label>
          Description
          <textarea
            value={form.description}
            onChange={set('description')}
            rows={4}
            placeholder={
              isFood
                ? 'What is included, order deadline, pickup/delivery arrangement around campus…'
                : 'Condition details, pickup location, whether the price is negotiable…'
            }
          />
        </label>

        <div className="form-row">
          <label>
            {isFood ? 'Price per pack/unit (₦)' : 'Price (₦)'}
            <input
              type="number"
              min="0"
              step="any"
              value={form.price}
              onChange={set('price')}
              placeholder={isFood ? '2500' : '5000'}
              required
            />
          </label>
          {!isFood && (
            <label>
              Category
              <select value={form.category} onChange={set('category')}>
                {ITEM_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          )}
          {!isFood && (
            <label>
              Condition
              <select value={form.condition} onChange={set('condition')}>
                {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          )}
        </div>

        {isFood && (
          <div className="days-field">
            <span className="field-label">Days you are available to sell</span>
            <div className="day-checks">
              {DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={days.includes(d) ? 'active' : ''}
                  onClick={() => toggleDay(d)}
                >
                  {d}
                </button>
              ))}
            </div>
            <span className="muted small">Buyers can only place orders for these days.</span>
          </div>
        )}

        <label>
          WhatsApp / phone number for buyers
          <input
            value={form.phone}
            onChange={set('phone')}
            placeholder="08012345678"
            required
          />
        </label>

        <label>
          Photos (up to 3)
          <input type="file" accept="image/*" multiple onChange={onImages} />
        </label>

        {images.length > 0 && (
          <div className="thumb-row">
            {images.map(({ url }) => <img key={url} src={url} alt="preview" />)}
          </div>
        )}

        {error && <p className="form-error">{error}</p>}

        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Posting…' : 'Post listing'}
        </button>
      </form>
    </div>
  );
}
