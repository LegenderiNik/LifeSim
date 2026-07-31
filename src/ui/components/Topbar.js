/**
 * Top bar: identity, clock, speed control, money and the notification centre.
 *
 * The bar updates surgically: each value has its own node and is only written
 * when it actually changed. Nothing here is rebuilt on a time tick.
 */
import { EVENTS } from '../../core/events.js';
import { TIME_SPEEDS } from '../../config/balance.js';
import { SubscriptionGroup } from '../../core/EventBus.js';
import { el, setClass, setText } from '../../utils/dom.js';
import { formatClock, formatMoney } from '../../utils/format.js';
import { avatar, button, icon } from './primitives.js';

export class Topbar {
  /**
   * @param {object} context
   * @param {import('../../core/Game.js').Game} context.game
   * @param {import('../../core/EventBus.js').EventBus} context.bus
   * @param {import('../UIManager.js').UIManager} context.ui
   */
  constructor({ game, bus, ui }) {
    this.game = game;
    this.bus = bus;
    this.ui = ui;
    this.subs = new SubscriptionGroup(bus);
    this.nodes = {};
    this.speedButtons = new Map();
    this.root = this._build();
    this._bind();
    this.refresh();
  }

  /** @private */
  _build() {
    const time = this.game.get('time');

    this.nodes.avatar = el('div', { className: 'topbar__avatar' });
    this.nodes.name = el('span', { className: 'topbar__name' });
    this.nodes.meta = el('span', { className: 'topbar__meta' });

    const identity = el('button', {
      className: 'topbar__identity',
      attrs: { type: 'button', title: 'Charakter öffnen' },
      children: [
        this.nodes.avatar,
        el('span', {
          className: 'topbar__identity-text',
          children: [this.nodes.name, this.nodes.meta],
        }),
      ],
      on: { click: () => this.ui.navigate('character') },
    });

    this.nodes.date = el('span', { className: 'topbar__date' });
    this.nodes.clock = el('strong', { className: 'topbar__clock' });
    const clockGroup = el('div', {
      className: 'topbar__clock-group',
      children: [
        icon('ui.calendar', { size: 18, className: 'topbar__clock-icon' }),
        el('span', {
          className: 'topbar__clock-text',
          children: [this.nodes.date, this.nodes.clock],
        }),
      ],
    });

    const speeds = el('div', {
      className: 'topbar__speeds',
      attrs: { role: 'group', 'aria-label': 'Spielgeschwindigkeit' },
    });
    for (const speed of TIME_SPEEDS) {
      const node = el('button', {
        className: 'speed-btn',
        attrs: { type: 'button', title: `Geschwindigkeit: ${speed.label}` },
        children: [
          speed.id === 'paused'
            ? icon('ui.pause', { size: 16 })
            : el('span', { className: 'speed-btn__label', text: speed.label }),
        ],
        on: {
          click: () => {
            if (speed.id === 'paused') time.pause();
            else time.setSpeed(speed.id);
          },
        },
      });
      this.speedButtons.set(speed.id, node);
      speeds.append(node);
    }

    this.nodes.money = el('strong', { className: 'topbar__money-value' });
    const money = el('button', {
      className: 'topbar__money',
      attrs: { type: 'button', title: 'Finanzen öffnen' },
      children: [icon('ui.money', { size: 18 }), this.nodes.money],
      on: { click: () => this.ui.navigate('finance') },
    });

    this.nodes.bellCount = el('span', { className: 'topbar__bell-count', attrs: { hidden: true } });
    const bell = el('button', {
      className: 'topbar__bell',
      attrs: { type: 'button', title: 'Benachrichtigungen', 'aria-label': 'Benachrichtigungen' },
      children: [icon('ui.bell', { size: 18 }), this.nodes.bellCount],
      on: { click: () => this.ui.openNotifications() },
    });

    const saveButton = button({
      label: 'Speichern',
      iconKey: 'ui.save',
      variant: 'ghost',
      size: 'sm',
      onClick: () => this.ui.saveGame(),
    });

    const menuButton = button({
      label: 'Menü',
      iconKey: 'nav.settings',
      variant: 'ghost',
      size: 'sm',
      onClick: () => this.ui.openMainMenu(),
    });

    return el('header', {
      className: 'topbar',
      children: [
        identity,
        el('div', { className: 'topbar__center', children: [clockGroup, speeds] }),
        el('div', { className: 'topbar__right', children: [money, bell, saveButton, menuButton] }),
      ],
    });
  }

  /** @private */
  _bind() {
    this.subs.on(EVENTS.TIME_ADVANCED, () => this.refreshClock());
    this.subs.on(EVENTS.TIME_SPEED_CHANGED, () => this.refreshSpeed());
    this.subs.on(EVENTS.GAME_PAUSED, () => this.refreshSpeed());
    this.subs.on(EVENTS.GAME_RESUMED, () => this.refreshSpeed());
    this.subs.on(EVENTS.PLAYER_MONEY_CHANGED, () => this.refreshMoney());
    this.subs.on(EVENTS.PLAYER_AGED, () => this.refreshIdentity());
    this.subs.on(EVENTS.PLAYER_CREATED, () => this.refreshIdentity());
    this.subs.on(EVENTS.CAREER_JOB_STARTED, () => this.refreshIdentity());
    this.subs.on(EVENTS.CAREER_JOB_ENDED, () => this.refreshIdentity());
    this.subs.on(EVENTS.NOTIFICATION_PUSHED, () => this.refreshBell());
    this.subs.on(EVENTS.NOTIFICATION_READ, () => this.refreshBell());
    this.subs.on(EVENTS.NOTIFICATION_CLEARED, () => this.refreshBell());
    this.subs.on(EVENTS.GAME_STARTED, () => this.refresh());
    this.subs.on(EVENTS.GAME_LOADED, () => this.refresh());
  }

  refresh() {
    this.refreshIdentity();
    this.refreshClock();
    this.refreshSpeed();
    this.refreshMoney();
    this.refreshBell();
  }

  refreshIdentity() {
    const player = this.game.get('player');
    const career = this.game.get('career');
    setText(this.nodes.name, player.fullName);
    setText(this.nodes.meta, `${player.age} Jahre · ${career.getJobTitle()}`);
    this.nodes.avatar.replaceChildren(
      avatar(this.game.state.player.appearance, { size: 38, title: player.fullName }),
    );
  }

  refreshClock() {
    const time = this.game.get('time');
    const date = time.getDate();
    setText(this.nodes.date, time.formatDateShort(date));
    setText(this.nodes.clock, formatClock(date.minuteOfDay));
  }

  refreshSpeed() {
    const time = this.game.get('time');
    const activeId = time.isRunning ? time.speed.id : 'paused';
    for (const [id, node] of this.speedButtons) {
      setClass(node, 'is-active', id === activeId);
    }
  }

  refreshMoney() {
    const finance = this.game.get('finance');
    setText(this.nodes.money, formatMoney(finance.balance));
    setClass(this.root, 'topbar--debt', finance.balance < 0);
  }

  refreshBell() {
    const count = this.game.get('notifications').unreadCount;
    this.nodes.bellCount.hidden = count <= 0;
    setText(this.nodes.bellCount, count > 99 ? '99+' : String(count));
  }

  dispose() {
    this.subs.dispose();
    this.root.remove();
  }
}
