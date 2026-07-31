/**
 * Non-balancing runtime configuration: defaults for settings, UI limits and
 * feature flags. Balancing numbers belong in `balance.js`.
 */
import { DEFAULT_SPEED_ID } from './balance.js';

export const DEFAULT_SETTINGS = Object.freeze({
  autosave: true,
  animations: true,
  uiScale: 100, // percent
  defaultSpeed: DEFAULT_SPEED_ID,
  showTutorialHints: true,
  compactNumbers: false,
  confirmRiskyActions: true,
});

export const UI_SCALE_OPTIONS = Object.freeze([85, 90, 100, 110, 125]);

/** Screens registered with the router, in navigation order. */
export const NAV_ITEMS = Object.freeze([
  { id: 'dashboard', label: 'Dashboard', icon: 'nav.dashboard', accessKey: '1' },
  { id: 'activities', label: 'Aktivitäten', icon: 'nav.activities', accessKey: '2' },
  { id: 'character', label: 'Charakter', icon: 'nav.character', accessKey: '3' },
  { id: 'career', label: 'Karriere', icon: 'nav.career', accessKey: '4' },
  { id: 'education', label: 'Bildung', icon: 'nav.education', accessKey: '5' },
  { id: 'finance', label: 'Finanzen', icon: 'nav.finance', accessKey: '6' },
  { id: 'housing', label: 'Wohnen', icon: 'nav.housing', accessKey: '7' },
  { id: 'inventory', label: 'Inventar', icon: 'nav.inventory', accessKey: '8' },
  { id: 'shopping', label: 'Einkaufen', icon: 'nav.shopping', accessKey: '9' },
  { id: 'skills', label: 'Skills', icon: 'nav.skills', accessKey: '0' },
  { id: 'social', label: 'Soziales', icon: 'nav.social' },
  { id: 'statistics', label: 'Statistiken', icon: 'nav.statistics' },
  { id: 'settings', label: 'Einstellungen', icon: 'nav.settings' },
]);

export const DEFAULT_SCREEN = 'dashboard';

/** Debug tooling is only ever mounted when this resolves to true. */
export function isDevBuild() {
  try {
    return Boolean(import.meta.env && import.meta.env.DEV);
  } catch {
    return false;
  }
}
