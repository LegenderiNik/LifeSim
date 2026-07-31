/**
 * Development-only debug overlay (toggle with F9).
 *
 * Mounted exclusively when `import.meta.env.DEV` is true - it is never part of
 * a production build. It reads the game state and offers a few sanctioned
 * shortcuts that all go through public system APIs, so it can never create a
 * state the game itself could not reach.
 */
import { EVENTS } from '../core/events.js';
import { SAVE_VERSION } from '../config/version.js';
import { LIFE_EVENTS } from '../data/events.js';
import { AssetRegistry } from '../assets/AssetRegistry.js';
import { SubscriptionGroup } from '../core/EventBus.js';
import { el, replaceChildren, setText } from '../utils/dom.js';
import { formatClock, formatMoney } from '../utils/format.js';

export class DebugOverlay {
  /**
   * @param {object} context
   * @param {import('../core/Game.js').Game} context.game
   * @param {import('./UIManager.js').UIManager} context.ui
   */
  constructor({ game, ui }) {
    this.game = game;
    this.ui = ui;
    this.subs = new SubscriptionGroup(game.bus);
    this.visible = false;

    this.body = el('div', { className: 'debug__body' });
    this.root = el('aside', {
      className: 'debug',
      attrs: { hidden: true, 'aria-label': 'Debug-Overlay' },
      children: [
        el('header', {
          className: 'debug__header',
          children: [
            el('strong', { text: 'Debug' }),
            el('span', { className: 'debug__hint', text: 'F9 zum Ein-/Ausblenden' }),
          ],
        }),
        this.body,
        el('div', {
          className: 'debug__actions',
          children: [
            this._action('+1 Std.', () => this.game.get('time').advance(60, { reason: 'Debug' })),
            this._action('+1 Tag', () => this.game.get('time').advance(1440, { reason: 'Debug' })),
            this._action('+500 €', () =>
              this.game.get('finance').deposit(500, { description: 'Debug', category: 'bonus' }),
            ),
            this._action('Bedürfnisse füllen', () => {
              const needs = this.game.get('needs');
              needs.applyDeltas(
                { hunger: 100, energy: 100, hygiene: 100, mood: 100, social: 100, stress: -100 },
                'Debug',
              );
            }),
            this._action('Zufallsereignis', () => {
              const candidates = this.game.get('events').getCandidates();
              const pick = this.game.state.rng.pick(candidates) ?? LIFE_EVENTS[0];
              this.game.get('events').trigger(pick.id);
            }),
          ],
        }),
      ],
    });

    this._onKeyDown = (event) => {
      if (event.key === 'F9') {
        event.preventDefault();
        this.toggle();
      }
    };
    document.addEventListener('keydown', this._onKeyDown);
    this.subs.on(EVENTS.TIME_ADVANCED, () => this.refresh());
    this.subs.on(EVENTS.GAME_STARTED, () => this.refresh());
  }

  /** @private */
  _action(label, handler) {
    return el('button', {
      className: 'debug__btn',
      attrs: { type: 'button' },
      text: label,
      on: { click: () => { handler(); this.refresh(); } },
    });
  }

  toggle() {
    this.visible = !this.visible;
    this.root.hidden = !this.visible;
    if (this.visible) this.refresh();
  }

  refresh() {
    if (!this.visible) return;
    const { state } = this.game;
    const time = this.game.get('time');
    const career = this.game.get('career');
    const date = time.getDate();

    const rows = [
      ['Save-Version', String(SAVE_VERSION)],
      ['Datum', `${time.formatDateShort(date)} ${formatClock(date.minuteOfDay)}`],
      ['Absoluter Tag', String(date.absoluteDay)],
      ['Geschwindigkeit', `${time.speed.id} (läuft: ${time.isRunning})`],
      ['Geld', formatMoney(state.finance.balance)],
      ['Job', `${career.getJobTitle()} · Level ${state.career.level}`],
      ['Leistung / Zuverlässigkeit', `${Math.round(state.career.performance)} / ${Math.round(state.career.reliability)}`],
      ['Offener Lohn', formatMoney(state.career.pendingWages ?? 0)],
      ['Bedürfnisse', Object.entries(state.needs).map(([k, v]) => `${k}:${Math.round(v)}`).join(' ')],
      ['Fitness / Ernährung', `${Math.round(state.body.fitness)} / ${Math.round(state.body.nutrition)}`],
      ['Wohnung', state.housing.apartmentId ?? '—'],
      ['NPCs bekannt', String(Object.keys(state.relationships.known).length)],
      ['Ereignis offen', state.events.pending?.eventId ?? '—'],
      ['RNG-Aufrufe', String(state.rng.calls ?? this.game.state.rng.calls)],
      ['Assets registriert', String(AssetRegistry.size)],
    ];

    replaceChildren(
      this.body,
      ...rows.map(([label, value]) =>
        el('div', {
          className: 'debug__row',
          children: [
            el('span', { className: 'debug__label', text: label }),
            el('span', { className: 'debug__value', text: value }),
          ],
        }),
      ),
    );
  }

  dispose() {
    document.removeEventListener('keydown', this._onKeyDown);
    this.subs.dispose();
    this.root.remove();
  }
}
