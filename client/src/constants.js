export const CATEGORIES = [
  'Textbooks',
  'Electronics',
  'Fashion & Clothing',
  'Textiles & Fabrics',
  'Food & Drinks',
  'Home & Living',
  'Services',
  'Other',
];

export const CATEGORY_EMOJI = {
  Textbooks: '📚',
  Electronics: '💻',
  'Fashion & Clothing': '👗',
  'Textiles & Fabrics': '🧵',
  'Food & Drinks': '🍛',
  'Home & Living': '🛏️',
  Services: '🛠️',
  Other: '📦',
};

export const CONDITIONS = ['Brand New', 'Like New', 'Good', 'Fair'];

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Next calendar date for a weekday name (today counts).
export function nextDateFor(day) {
  const target = DAYS.indexOf(day);
  const d = new Date();
  const today = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() + ((target - today + 7) % 7));
  return d;
}

export function shortDate(date) {
  return new Date(date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}
