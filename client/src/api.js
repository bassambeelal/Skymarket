// Small fetch wrapper: attaches the auth token and throws friendly errors.
export async function api(path, { method = 'GET', body, formData } = {}) {
  const token = localStorage.getItem('skymarket_token');
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetch(path, {
    method,
    headers,
    body: formData ? formData : body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response (shouldn't happen with our API)
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

// Cloudinary can resize and re-encode on the fly, so ask it for exactly the
// size we need instead of downloading a full-size phone photo. f_auto picks
// WebP/AVIF when the browser supports it; q_auto tunes compression.
// Local development URLs (/uploads/...) are returned unchanged.
export function imageUrl(url, width) {
  if (!url) return url;
  const marker = '/image/upload/';
  const at = url.indexOf(marker);
  if (at === -1) return url;
  return (
    url.slice(0, at + marker.length) +
    `f_auto,q_auto,c_limit,w_${width}/` +
    url.slice(at + marker.length)
  );
}

export function formatNaira(amount) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);
}

// Builds a WhatsApp chat link from a Nigerian phone number.
export function whatsappLink(phone, listingTitle) {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '234' + digits.slice(1);
  const text = encodeURIComponent(
    `Hi! I saw your listing "${listingTitle}" on SkyMarket and I'm interested.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}
