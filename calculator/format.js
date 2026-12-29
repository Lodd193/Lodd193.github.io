// Writes numbers and dates for people, and makes page elements safely.

const MINUS = '−';

/** @type {(n: number, text: string) => string} */
const signed = (n, text) => (n < 0 ? MINUS : '') + text;

/** A whole number, such as 1,250. @type {(n: number) => string} */
export const whole = (n) => signed(Math.round(n), Math.abs(Math.round(n)).toLocaleString('en-GB'));

/** Whole pounds, such as £1,250. @type {(n: number) => string} */
export const pounds = (n) => signed(Math.round(n), `£${Math.abs(Math.round(n)).toLocaleString('en-GB')}`);

/** Pounds and pence, such as £23.81. @type {(n: number) => string} */
export const pence = (n) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A number with up to two decimal places. @type {(n: number) => string} */
export const decimal = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 }).replace('-', MINUS);

/** Turns 2027-02-01 into 1 February 2027. @type {(iso: string) => string} */
export const date = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Months until the set-up cost is covered. `null` means it never is. @type {(months: number | null) => string} */
export const payback = (months) => {
  if (months === null) return 'Never';
  if (months === 0) return 'None';
  return months < 1 ? 'Under 1' : decimal(Math.round(months * 10) / 10);
};

/**
 * Make an element. Text is always added as text, never as HTML.
 * @template {keyof HTMLElementTagNameMap} Tag
 * @param {Tag} tag
 * @param {string} [text]
 * @param {Node[]} [children]
 * @returns {HTMLElementTagNameMap[Tag]}
 */
export const make = (tag, text = '', children = []) => {
  const element = document.createElement(tag);
  element.textContent = text;
  element.append(...children);
  return element;
};

/**
 * Load a JSON file by its path from this folder.
 * @param {string} path
 * @returns {Promise<any>}
 */
export const getJson = async (path) => {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};
