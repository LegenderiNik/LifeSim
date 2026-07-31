/**
 * Vitest setup.
 *
 * Runs before every test file: clears persisted state so tests never leak into
 * each other and silences the expected AssetRegistry warnings.
 */
import { beforeEach, afterEach, vi } from 'vitest';

beforeEach(() => {
  globalThis.localStorage?.clear();
  document.body.className = '';
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
