/**
 * A tiny, synchronous publish/subscribe bus.
 *
 * The bus is the only sanctioned way for systems and UI to talk to each other
 * without importing one another. It is deliberately synchronous: game logic
 * must stay deterministic and testable, so a handler always runs before the
 * emitting system continues.
 *
 * Error policy: a throwing handler must never break the emitting system.
 * Errors are caught, logged and forwarded to an optional error sink.
 */
export class EventBus {
  /**
   * @param {object} [options]
   * @param {(error: Error, context: {event: string, payload: unknown}) => void} [options.onError]
   * @param {boolean} [options.debug] When true every emit is recorded in {@link history}.
   * @param {number} [options.historyLimit]
   */
  constructor({ onError = null, debug = false, historyLimit = 200 } = {}) {
    /** @type {Map<string, Set<Function>>} */
    this._handlers = new Map();
    /** @type {Set<Function>} */
    this._wildcard = new Set();
    this._onError = onError;
    this._debug = debug;
    this._historyLimit = historyLimit;
    /** @type {Array<{event: string, payload: unknown, at: number}>} */
    this.history = [];
  }

  /**
   * Subscribe to an event.
   * @param {string} event Event name from {@link EVENTS}.
   * @param {Function} handler
   * @returns {() => void} unsubscribe function
   */
  on(event, handler) {
    if (typeof event !== 'string' || !event) {
      throw new TypeError('EventBus.on: event name must be a non-empty string');
    }
    if (typeof handler !== 'function') {
      throw new TypeError(`EventBus.on("${event}"): handler must be a function`);
    }
    let set = this._handlers.get(event);
    if (!set) {
      set = new Set();
      this._handlers.set(event, set);
    }
    set.add(handler);
    return () => this.off(event, handler);
  }

  /**
   * Subscribe to an event exactly once.
   * @param {string} event
   * @param {Function} handler
   * @returns {() => void} unsubscribe function
   */
  once(event, handler) {
    const wrapped = (payload) => {
      this.off(event, wrapped);
      handler(payload);
    };
    return this.on(event, wrapped);
  }

  /**
   * Subscribe to *every* event. Intended for debug tooling and logging only.
   * @param {(event: string, payload: unknown) => void} handler
   * @returns {() => void} unsubscribe function
   */
  onAny(handler) {
    if (typeof handler !== 'function') {
      throw new TypeError('EventBus.onAny: handler must be a function');
    }
    this._wildcard.add(handler);
    return () => this._wildcard.delete(handler);
  }

  /**
   * Remove a handler.
   * @param {string} event
   * @param {Function} handler
   */
  off(event, handler) {
    const set = this._handlers.get(event);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) this._handlers.delete(event);
  }

  /**
   * Emit an event to all subscribers.
   * @param {string} event
   * @param {unknown} [payload]
   */
  emit(event, payload = undefined) {
    if (this._debug) {
      this.history.push({ event, payload, at: Date.now() });
      if (this.history.length > this._historyLimit) this.history.shift();
    }

    const set = this._handlers.get(event);
    if (set && set.size > 0) {
      // Copy so handlers may unsubscribe during dispatch.
      for (const handler of [...set]) {
        try {
          handler(payload);
        } catch (error) {
          this._reportError(error, event, payload);
        }
      }
    }

    if (this._wildcard.size > 0) {
      for (const handler of [...this._wildcard]) {
        try {
          handler(event, payload);
        } catch (error) {
          this._reportError(error, event, payload);
        }
      }
    }
  }

  /** Number of registered handlers for an event (wildcards excluded). */
  listenerCount(event) {
    return this._handlers.get(event)?.size ?? 0;
  }

  /** Remove all handlers (used between tests and on hard game resets). */
  clear() {
    this._handlers.clear();
    this._wildcard.clear();
    this.history.length = 0;
  }

  /** @param {boolean} enabled */
  setDebug(enabled) {
    this._debug = Boolean(enabled);
    if (!enabled) this.history.length = 0;
  }

  _reportError(error, event, payload) {
    // eslint-disable-next-line no-console
    console.error(`[EventBus] handler for "${event}" threw:`, error);
    if (this._onError) {
      try {
        this._onError(error, { event, payload });
      } catch {
        /* an error sink must never cascade */
      }
    }
  }
}

/**
 * Small helper for objects that collect many subscriptions and need to drop
 * them all at once (screens, modals, systems).
 */
export class SubscriptionGroup {
  /** @param {EventBus} bus */
  constructor(bus) {
    this._bus = bus;
    /** @type {Array<() => void>} */
    this._unsubscribers = [];
  }

  /**
   * @param {string} event
   * @param {Function} handler
   */
  on(event, handler) {
    this._unsubscribers.push(this._bus.on(event, handler));
    return this;
  }

  /** Drop every subscription registered through this group. */
  dispose() {
    for (const off of this._unsubscribers) off();
    this._unsubscribers.length = 0;
  }
}
