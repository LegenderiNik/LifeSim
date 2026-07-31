/**
 * Entry point.
 *
 * Responsibilities are deliberately tiny: import the stylesheet, construct the
 * game, mount the UI and install a last-resort error handler. All logic lives
 * in `core/`, `systems/` and `ui/`.
 */
import './styles/index.css';

import { Game } from './core/Game.js';
import { UIManager } from './ui/UIManager.js';
import { isDevBuild } from './config/gameConfig.js';
import { GAME_VERSION } from './config/version.js';

/**
 * Boot the application into a host element.
 * @param {HTMLElement} root
 * @returns {{game: Game, ui: UIManager}}
 */
export function bootstrap(root) {
  const game = new Game({ debug: isDevBuild() });
  game.init();

  const ui = new UIManager({ game, root });
  ui.mount();

  // Persist before the tab goes away so no progress is lost.
  globalThis.addEventListener?.('beforeunload', () => {
    if (game.isRunning && game.state.settings.autosave) {
      game.saves.autosave('Seite verlassen');
    }
  });

  if (isDevBuild()) {
    globalThis.__LIFESIM__ = { game, ui, version: GAME_VERSION };
  }

  return { game, ui };
}

function showFatalError(root, error) {
  // eslint-disable-next-line no-console
  console.error('[LifeSim] Startfehler:', error);
  if (!root) return;
  root.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'fatal-error';
  const title = document.createElement('h1');
  title.textContent = 'Life Simulator konnte nicht gestartet werden';
  const message = document.createElement('p');
  message.textContent = String(error?.message ?? error);
  const hint = document.createElement('p');
  hint.textContent = 'Lade die Seite neu. Bleibt der Fehler bestehen, prüfe die Browser-Konsole.';
  box.append(title, message, hint);
  root.append(box);
}

const rootElement = document.getElementById('app');
if (rootElement) {
  try {
    bootstrap(rootElement);
  } catch (error) {
    showFatalError(rootElement, error);
  }
}
