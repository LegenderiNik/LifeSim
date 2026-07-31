/**
 * Modal dialog host.
 *
 * One modal at a time, with a queue so a random event never overwrites a
 * dialog the player is currently answering. Handles focus trapping, Escape and
 * backdrop clicks for dismissible dialogs.
 */
import { EVENTS } from '../../core/events.js';
import { el } from '../../utils/dom.js';
import { icon } from './primitives.js';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export class ModalLayer {
  /**
   * @param {object} context
   * @param {import('../../core/EventBus.js').EventBus} context.bus
   */
  constructor({ bus }) {
    this.bus = bus;
    this.root = el('div', { className: 'modal-layer', attrs: { hidden: true } });
    /** @type {Array<object>} */
    this.queue = [];
    /** @type {object|null} */
    this.current = null;
    this._lastFocused = null;

    this._onKeyDown = (event) => this._handleKey(event);
    document.addEventListener('keydown', this._onKeyDown);
  }

  get isOpen() {
    return this.current !== null;
  }

  /**
   * Open (or enqueue) a modal.
   * @param {object} options
   * @param {string} options.title
   * @param {Node|string} options.content
   * @param {Array<HTMLElement>} [options.actions]
   * @param {boolean} [options.dismissible]
   * @param {string} [options.iconKey]
   * @param {'sm'|'md'|'lg'|'xl'} [options.size]
   * @param {string} [options.id]
   * @param {() => void} [options.onClose]
   */
  open(options) {
    if (this.current) {
      this.queue.push(options);
      return null;
    }
    return this._render(options);
  }

  /** Close the active modal and show the next queued one. */
  close() {
    if (!this.current) return;
    const closed = this.current;
    this.current = null;
    this.root.replaceChildren();
    this.root.hidden = true;
    document.body.classList.remove('has-modal');

    if (this._lastFocused && typeof this._lastFocused.focus === 'function') {
      this._lastFocused.focus();
    }
    this._lastFocused = null;

    this.bus.emit(EVENTS.UI_MODAL_CLOSED, { id: closed.id ?? null });
    if (typeof closed.onClose === 'function') closed.onClose();

    const next = this.queue.shift();
    if (next) this._render(next);
  }

  /** Drop everything (used on reset / new game). */
  clear() {
    this.queue.length = 0;
    if (this.current) this.close();
  }

  /** @private */
  _render(options) {
    this.current = options;
    this._lastFocused = document.activeElement;

    const titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`;
    const dialog = el('div', {
      className: ['modal', `modal--${options.size ?? 'md'}`],
      attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    });

    const header = el('header', {
      className: 'modal__header',
      children: [
        options.iconKey ? icon(options.iconKey, { size: 22, className: 'modal__icon' }) : null,
        el('h2', { className: 'modal__title', text: options.title, attrs: { id: titleId } }),
        options.dismissible === false
          ? null
          : el('button', {
              className: 'modal__close',
              attrs: { type: 'button', 'aria-label': 'Schließen' },
              children: [icon('ui.close', { size: 16 })],
              on: { click: () => this.close() },
            }),
      ],
    });

    const body = el('div', { className: 'modal__body' });
    if (options.content instanceof Node) body.append(options.content);
    else body.append(el('p', { text: String(options.content ?? '') }));

    dialog.append(header, body);
    if (options.actions?.length) {
      dialog.append(el('footer', { className: 'modal__footer', children: options.actions }));
    }

    const backdrop = el('div', {
      className: 'modal__backdrop',
      on: {
        click: () => {
          if (options.dismissible !== false) this.close();
        },
      },
    });

    this.root.replaceChildren(backdrop, dialog);
    this.root.hidden = false;
    document.body.classList.add('has-modal');

    const focusTarget = dialog.querySelector(FOCUSABLE);
    if (focusTarget) focusTarget.focus();

    this.bus.emit(EVENTS.UI_MODAL_OPENED, { id: options.id ?? null, title: options.title });
    return dialog;
  }

  /** @private */
  _handleKey(event) {
    if (!this.current) return;
    if (event.key === 'Escape' && this.current.dismissible !== false) {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusables = Array.from(this.root.querySelectorAll(FOCUSABLE)).filter(
      (node) => node.offsetParent !== null || node === document.activeElement,
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  dispose() {
    document.removeEventListener('keydown', this._onKeyDown);
    this.clear();
    this.root.remove();
  }
}
