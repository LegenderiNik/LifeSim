/**
 * Thin, defensive wrapper around `localStorage`.
 *
 * Storage can be unavailable (private mode, disabled cookies, SSR-ish test
 * environments) or full. Every operation therefore returns a Result-like value
 * instead of throwing, so the game degrades to "no persistence" rather than
 * crashing.
 */
import { fail, ok } from '../utils/guards.js';

/** @returns {Storage|null} */
function getStorage() {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    const probe = '__lifesim_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export const Storage = {
  /** Is persistence available at all? */
  get available() {
    return getStorage() !== null;
  },

  /**
   * @param {string} key
   * @returns {import('../utils/guards.js').Result}
   */
  readJson(key) {
    const storage = getStorage();
    if (!storage) return fail('Speicher ist in diesem Browser nicht verfügbar.', 'unavailable');
    let raw;
    try {
      raw = storage.getItem(key);
    } catch (error) {
      return fail(`Lesen fehlgeschlagen: ${error.message}`, 'read_error');
    }
    if (raw === null) return fail('Kein Eintrag vorhanden.', 'not_found');
    try {
      return ok(JSON.parse(raw));
    } catch {
      return fail('Der gespeicherte Eintrag ist beschädigt.', 'corrupt');
    }
  },

  /**
   * @param {string} key
   * @param {unknown} value
   * @returns {import('../utils/guards.js').Result}
   */
  writeJson(key, value) {
    const storage = getStorage();
    if (!storage) return fail('Speicher ist in diesem Browser nicht verfügbar.', 'unavailable');
    let serialised;
    try {
      serialised = JSON.stringify(value);
    } catch (error) {
      return fail(`Serialisierung fehlgeschlagen: ${error.message}`, 'serialize_error');
    }
    try {
      storage.setItem(key, serialised);
      return ok({ bytes: serialised.length });
    } catch (error) {
      const quota = error?.name === 'QuotaExceededError';
      return fail(
        quota ? 'Der Speicher ist voll.' : `Schreiben fehlgeschlagen: ${error.message}`,
        quota ? 'quota' : 'write_error',
      );
    }
  },

  /** @param {string} key */
  remove(key) {
    const storage = getStorage();
    if (!storage) return fail('Speicher ist nicht verfügbar.', 'unavailable');
    try {
      storage.removeItem(key);
      return ok();
    } catch (error) {
      return fail(`Löschen fehlgeschlagen: ${error.message}`, 'delete_error');
    }
  },

  /** @param {string} key */
  exists(key) {
    const storage = getStorage();
    if (!storage) return false;
    try {
      return storage.getItem(key) !== null;
    } catch {
      return false;
    }
  },
};
