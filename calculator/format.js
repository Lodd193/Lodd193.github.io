// Writes numbers and dates for people, and makes page elements safely.

const MINUS = '−';
const signed = (n, text) => (n < 0 ? MINUS : '') + text;
export const whole = (n) => signed(Math.round(n), Math.abs(Math.round(n)).toLocaleString('en-GB'));
export const pounds = (n) => signed(Math.round(n), `£${Math.abs(Math.round(n)).toLocaleString('en-GB')}`);
export const pence = (n) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const decimal = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 }).replace('-', MINUS);
export const date = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const payback = (months) => {
  if (months === null) return 'Never';
  if (months === 0) return 'None';
  return months < 1 ? 'Under 1' : decimal(Math.round(months * 10) / 10);
};

/** Make an element. Text is always added as text, never as HTML. */
export const make = (tag, text = '', children = []) => {
  const element = document.createElement(tag);
  element.textContent = text;
  element.append(...children);
  return element;
};

export const getJson = async (path) => {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};
