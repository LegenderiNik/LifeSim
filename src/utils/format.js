/** Formatting helpers for the German UI. Pure functions, no DOM access. */
import { CURRENCY_LOCALE } from '../config/balance.js';
import { MINUTES_PER_HOUR } from '../config/balance.js';

const currencyFormatter = new Intl.NumberFormat(CURRENCY_LOCALE, {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const currencyFormatterShort = new Intl.NumberFormat(CURRENCY_LOCALE, {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat(CURRENCY_LOCALE);

/**
 * @param {number} amount
 * @param {object} [options]
 * @param {boolean} [options.short] Drop the decimals.
 * @param {boolean} [options.sign] Always show a leading + / -.
 */
export function formatMoney(amount, { short = false, sign = false } = {}) {
  const value = Number.isFinite(amount) ? amount : 0;
  const formatter = short ? currencyFormatterShort : currencyFormatter;
  const text = formatter.format(Math.abs(value));
  if (sign) return `${value < 0 ? '−' : '+'}${text}`;
  return value < 0 ? `−${text}` : text;
}

/** @param {number} value */
export function formatNumber(value) {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

/** @param {number} value 0-100 */
export function formatPercent(value, decimals = 0) {
  const rounded = Number.isFinite(value) ? value : 0;
  return `${rounded.toFixed(decimals).replace('.', ',')} %`;
}

/**
 * Minutes -> "2 Std. 30 Min." / "45 Min."
 * @param {number} minutes
 */
export function formatDuration(minutes) {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / MINUTES_PER_HOUR);
  const mins = total % MINUTES_PER_HOUR;
  if (hours === 0) return `${mins} Min.`;
  if (mins === 0) return `${hours} Std.`;
  return `${hours} Std. ${mins} Min.`;
}

/**
 * Minutes since midnight -> "07:30"
 * @param {number} minuteOfDay
 */
export function formatClock(minuteOfDay) {
  const total = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  const hours = Math.floor(total / MINUTES_PER_HOUR);
  const mins = total % MINUTES_PER_HOUR;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** Truncate long free text for compact UI slots. */
export function truncate(text, maxLength = 80) {
  const value = String(text ?? '');
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1)}…`;
}

/**
 * Turn an effect delta into a signed, human readable string.
 * @param {number} value
 */
export function formatDelta(value, unit = '') {
  if (!Number.isFinite(value) || value === 0) return `0${unit}`;
  const rounded = Math.round(value * 10) / 10;
  const text = Math.abs(rounded).toString().replace('.', ',');
  return `${rounded > 0 ? '+' : '−'}${text}${unit}`;
}

/** "Vorname Nachname" with graceful fallbacks. */
export function formatFullName(person) {
  return [person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'Unbekannt';
}

/** Initials, used only as an avatar fallback in error states. */
export function initials(person) {
  const first = (person?.firstName || '?').charAt(0);
  const last = (person?.lastName || '').charAt(0);
  return `${first}${last}`.toUpperCase();
}
