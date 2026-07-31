/**
 * Application shell.
 *
 * Owns the DOM skeleton (sidebar, top bar, content area, toasts, modals) and
 * is the only place UI-wide concerns live: navigation, keyboard shortcuts,
 * modal orchestration and the translation of system results into feedback.
 *
 * The UIManager never contains gameplay rules - it calls systems and renders
 * what they return.
 */
import { EVENTS } from '../core/events.js';
import { DEFAULT_SCREEN, NAV_ITEMS, isDevBuild } from '../config/gameConfig.js';
import { SubscriptionGroup } from '../core/EventBus.js';
import { el, replaceChildren, setText } from '../utils/dom.js';

import { Router } from './Router.js';
import { Sidebar } from './components/Sidebar.js';
import { Topbar } from './components/Topbar.js';
import { ToastLayer } from './components/ToastLayer.js';
import { ModalLayer } from './components/ModalLayer.js';
import { StartOverlay } from './modals/StartOverlay.js';
import { buildEventModalContent } from './modals/EventModal.js';
import { buildNotificationCenter } from './modals/NotificationCenter.js';
import { buildGameOverContent } from './modals/GameOverModal.js';
import { button } from './components/primitives.js';
import { DebugOverlay } from './DebugOverlay.js';

import { DashboardScreen } from './screens/DashboardScreen.js';
import { ActivitiesScreen } from './screens/ActivitiesScreen.js';
import { CharacterScreen } from './screens/CharacterScreen.js';
import { CareerScreen } from './screens/CareerScreen.js';
import { EducationScreen } from './screens/EducationScreen.js';
import { FinanceScreen } from './screens/FinanceScreen.js';
import { HousingScreen } from './screens/HousingScreen.js';
import { InventoryScreen } from './screens/InventoryScreen.js';
import { ShoppingScreen } from './screens/ShoppingScreen.js';
import { SkillsScreen } from './screens/SkillsScreen.js';
import { SocialScreen } from './screens/SocialScreen.js';
import { StatisticsScreen } from './screens/StatisticsScreen.js';
import { SettingsScreen } from './screens/SettingsScreen.js';

const SCREENS = [
  DashboardScreen,
  ActivitiesScreen,
  CharacterScreen,
  CareerScreen,
  EducationScreen,
  FinanceScreen,
  HousingScreen,
  InventoryScreen,
  ShoppingScreen,
  SkillsScreen,
  SocialScreen,
  StatisticsScreen,
  SettingsScreen,
];

export class UIManager {
  /**
   * @param {object} context
   * @param {import('../core/Game.js').Game} context.game
   * @param {HTMLElement} context.root
   */
  constructor({ game, root }) {
    this.game = game;
    this.bus = game.bus;
    this.root = root;
    this.subs = new SubscriptionGroup(this.bus);
    this.nodes = {};
    this.debug = null;
  }

  /** Build the shell and show either the game or the start menu. */
  mount() {
    this.root.classList.add('app');
    this.root.removeAttribute('aria-busy');
    replaceChildren(this.root);

    this.sidebar = new Sidebar({ bus: this.bus, onNavigate: (id) => this.navigate(id) });
    this.topbar = new Topbar({ game: this.game, bus: this.bus, ui: this });
    this.toasts = new ToastLayer({ game: this.game, bus: this.bus });
    this.modals = new ModalLayer({ bus: this.bus });
    this.startOverlay = new StartOverlay({ game: this.game, ui: this });

    this.nodes.screenTitle = el('h1', { className: 'content__title' });
    this.nodes.screenSubtitle = el('p', { className: 'content__subtitle' });
    this.nodes.screenContainer = el('div', { className: 'content__body', attrs: { id: 'screen' } });

    const content = el('main', {
      className: 'content',
      attrs: { id: 'main-content' },
      children: [
        el('div', {
          className: 'content__header',
          children: [this.nodes.screenTitle, this.nodes.screenSubtitle],
        }),
        this.nodes.screenContainer,
      ],
    });

    this.nodes.shell = el('div', {
      className: 'shell',
      children: [this.sidebar.root, el('div', { className: 'shell__main', children: [this.topbar.root, content] })],
    });

    this.root.append(
      el('a', { className: 'skip-link', text: 'Zum Inhalt springen', attrs: { href: '#main-content' } }),
      this.nodes.shell,
      this.toasts.root,
      this.modals.root,
      this.startOverlay.root,
    );

    this.router = new Router({
      container: this.nodes.screenContainer,
      game: this.game,
      bus: this.bus,
      ui: this,
    });
    for (const ScreenClass of SCREENS) this.router.register(ScreenClass);

    this._bindEvents();
    this._bindKeyboard();
    this.applySettings();

    if (isDevBuild()) {
      this.debug = new DebugOverlay({ game: this.game, ui: this });
      this.root.append(this.debug.root);
    }

    if (this.game.isRunning) this.onGameReady();
    else this._showStart();

    return this;
  }

  // ------------------------------------------------------------ navigation

  /**
   * @param {string} screenId
   * @param {object} [params]
   */
  navigate(screenId, params = {}) {
    if (!this.game.isRunning) return false;
    return this.router.navigate(screenId, params);
  }

  /** Called after a game was created or loaded. */
  onGameReady() {
    this.nodes.shell.hidden = false;
    this.startOverlay.hide();
    this.topbar.refresh();
    this.router.navigate(DEFAULT_SCREEN, { force: true });
    this.applySettings();
  }

  /** @private */
  _showStart() {
    this.nodes.shell.hidden = true;
    this.router.destroy();
    this.startOverlay.showMenu();
  }

  openMainMenu() {
    this.game.pause();
    this.startOverlay.showMenu();
  }

  closeMainMenu() {
    if (!this.game.isRunning) return;
    this.startOverlay.hide();
    this.game.resume();
  }

  // --------------------------------------------------------------- actions

  /**
   * Run an action and surface the result.
   * @param {string} activityId
   * @param {object} [context]
   */
  runAction(activityId, context = {}) {
    const actions = this.game.get('actions');
    const result = actions.execute(activityId, context);
    if (!result.ok) {
      this.toast({
        title: 'Nicht möglich',
        message: result.reason,
        type: 'warning',
        icon: 'ui.warning',
      });
    }
    return result;
  }

  /**
   * Consume an inventory item.
   * @param {string} productId
   */
  useItem(productId) {
    const result = this.game.get('actions').useItem(productId);
    if (!result.ok) {
      this.toast({ title: 'Nicht möglich', message: result.reason, type: 'warning', icon: 'ui.warning' });
    }
    return result;
  }

  /** Save and report the outcome. */
  saveGame() {
    const result = this.game.saveGame();
    if (!result.ok) {
      this.toast({ title: 'Speichern fehlgeschlagen', message: result.reason, type: 'danger', icon: 'ui.warning' });
    }
    return result;
  }

  // ---------------------------------------------------------------- dialogs

  /**
   * Show a transient toast without creating a persistent notification.
   * @param {object} options
   */
  toast({ title, message = '', type = 'info', icon = 'ui.info' }) {
    return this.toasts.show({ title, message, type, icon });
  }

  /**
   * Confirmation dialog.
   * @param {object} options
   */
  confirm({ title, message, confirmLabel = 'Bestätigen', cancelLabel = 'Abbrechen', danger = false, onConfirm }) {
    const content = el('p', { className: 'modal__text', text: message });
    this.modals.open({
      id: 'confirm',
      title,
      iconKey: danger ? 'ui.warning' : 'ui.info',
      content,
      size: 'sm',
      actions: [
        button({ label: cancelLabel, variant: 'ghost', onClick: () => this.modals.close() }),
        button({
          label: confirmLabel,
          variant: danger ? 'danger' : 'primary',
          onClick: () => {
            this.modals.close();
            onConfirm?.();
          },
        }),
      ],
    });
  }

  /** Notification centre. */
  openNotifications() {
    const notifications = this.game.get('notifications');
    this.modals.open({
      id: 'notifications',
      title: 'Benachrichtigungen',
      iconKey: 'ui.bell',
      size: 'lg',
      content: buildNotificationCenter({ game: this.game, ui: this }),
      actions: [
        button({
          label: 'Alles löschen',
          variant: 'ghost',
          onClick: () => {
            notifications.clear();
            this.modals.close();
          },
        }),
        button({ label: 'Schließen', variant: 'primary', onClick: () => this.modals.close() }),
      ],
      onClose: () => notifications.markAllRead(),
    });
    notifications.markAllRead();
  }

  // -------------------------------------------------------------- settings

  /** Apply UI relevant settings (scale, animations). */
  applySettings() {
    const settings = this.game.state.settings;
    document.documentElement.style.setProperty('--ui-scale', String(settings.uiScale / 100));
    document.documentElement.classList.toggle('no-animations', !settings.animations);
  }

  // ---------------------------------------------------------------- events

  /** @private */
  _bindEvents() {
    this.subs.on(EVENTS.UI_SCREEN_CHANGED, ({ title, subtitle }) => {
      setText(this.nodes.screenTitle, title);
      setText(this.nodes.screenSubtitle, subtitle);
      this.nodes.screenSubtitle.hidden = !subtitle;
    });

    this.subs.on(EVENTS.EVENT_TRIGGERED, ({ pending }) => {
      if (!pending) return;
      this._openEventModal(pending);
    });

    this.subs.on(EVENTS.EVENT_RESOLVED, ({ navigateTo }) => {
      if (navigateTo) this.navigate(navigateTo);
    });

    this.subs.on(EVENTS.SETTINGS_CHANGED, () => this.applySettings());

    this.subs.on(EVENTS.GAME_OVER, (payload) => this._openGameOver(payload));

    this.subs.on(EVENTS.GAME_RESET, () => {
      this.modals.clear();
      this.toasts.clear();
      this._showStart();
    });

    this.subs.on(EVENTS.CAREER_APPLICATION_SENT, () => this._refreshBadges());
    this.subs.on(EVENTS.CAREER_APPLICATION_RESOLVED, () => this._refreshBadges());
    this.subs.on(EVENTS.GAME_STARTED, () => this._refreshBadges());
  }

  /** @private */
  _refreshBadges() {
    if (!this.game.isRunning) return;
    const pending = this.game.state.career.applications.filter((a) => a.status === 'pending').length;
    this.sidebar.setBadge('career', pending);
  }

  /** @private */
  _openEventModal(pending) {
    const events = this.game.get('events');
    this.game.pause();

    this.modals.open({
      id: `event:${pending.eventId}`,
      title: pending.title,
      iconKey: pending.icon,
      size: 'md',
      dismissible: false,
      content: buildEventModalContent({
        pending,
        onChoose: (choiceId) => {
          const result = events.resolveChoice(choiceId);
          if (!result.ok) {
            this.toast({ title: 'Nicht möglich', message: result.reason, type: 'warning', icon: 'ui.warning' });
            return;
          }
          this.modals.close();
        },
      }),
      onClose: () => {
        // A follow-up event (e.g. the second interview question) may already be
        // queued - the clock must stay paused until every dialog is answered.
        if (this.modals.queue.length > 0) return;
        if (this.game.isRunning && !this.startOverlay.isOpen) this.game.resume();
      },
    });
  }

  /** @private */
  _openGameOver(payload) {
    this.modals.clear();
    this.modals.open({
      id: 'game-over',
      title: 'Ein Leben geht zu Ende',
      iconKey: 'ui.info',
      size: 'md',
      dismissible: false,
      content: buildGameOverContent({ game: this.game, payload }),
      actions: [
        button({
          label: 'Zurück zum Hauptmenü',
          variant: 'primary',
          onClick: () => {
            this.modals.close();
            this.game.reset();
          },
        }),
      ],
    });
  }

  // -------------------------------------------------------------- keyboard

  /** @private */
  _bindKeyboard() {
    this._onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }
      if (this.modals.isOpen || this.startOverlay.isOpen || !this.game.isRunning) return;

      const navItem = NAV_ITEMS.find((item) => item.accessKey === event.key);
      if (navItem) {
        event.preventDefault();
        this.navigate(navItem.id);
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        this.game.get('time').togglePause();
      }
    };
    document.addEventListener('keydown', this._onKeyDown);
  }

  dispose() {
    document.removeEventListener('keydown', this._onKeyDown);
    this.subs.dispose();
    this.router?.destroy();
    this.sidebar?.dispose();
    this.topbar?.dispose();
    this.toasts?.dispose();
    this.modals?.dispose();
    this.debug?.dispose();
  }
}
