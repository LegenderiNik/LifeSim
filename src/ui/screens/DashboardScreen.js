/**
 * Dashboard - the central overview of the current life.
 *
 * Aggregates read-only views from every system. Interactions are delegated to
 * the ActionList component or to navigation.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import { NeedsPanel } from '../components/NeedsPanel.js';
import { ActionList } from '../components/ActionList.js';
import {
  avatar,
  badge,
  button,
  card,
  emptyState,
  grid,
  icon,
  illustration,
  progressBar,
  statTile,
} from '../components/primitives.js';
import { el, replaceChildren, setText } from '../../utils/dom.js';
import { formatClock, formatMoney, formatNumber } from '../../utils/format.js';
import { getApartment } from '../../data/apartments.js';

export class DashboardScreen extends Screen {
  static get id() {
    return 'dashboard';
  }

  static get title() {
    return 'Dashboard';
  }

  static get subtitle() {
    return 'Dein Leben auf einen Blick';
  }

  render() {
    this.needsPanel = new NeedsPanel({ game: this.game, bus: this.bus });
    this.actionList = new ActionList(
      { game: this.game, bus: this.bus, ui: this.ui },
      { highlightOnly: true },
    );

    this.nodes = {
      hero: el('div', { className: 'hero' }),
      today: el('div', { className: 'today' }),
      tiles: el('div', { className: 'grid grid--tiles' }),
      goals: el('div', { className: 'goal-list' }),
      feed: el('ul', { className: 'feed' }),
    };

    return el('div', {
      className: 'screen screen--dashboard',
      children: [
        this.nodes.hero,
        this.nodes.tiles,
        el('div', {
          className: 'dashboard-columns',
          children: [
            el('div', {
              className: 'dashboard-columns__main',
              children: [
                card({
                  title: 'Heute',
                  iconKey: 'ui.calendar',
                  children: [this.nodes.today],
                }),
                card({
                  title: 'Schnellzugriff',
                  subtitle: 'Die wichtigsten Aktivitäten',
                  iconKey: 'nav.activities',
                  actions: [
                    button({
                      label: 'Alle Aktivitäten',
                      variant: 'ghost',
                      size: 'sm',
                      iconKey: 'ui.chevron_right',
                      onClick: () => this.ui.navigate('activities'),
                    }),
                  ],
                  children: [this.actionList.root],
                }),
              ],
            }),
            el('div', {
              className: 'dashboard-columns__side',
              children: [
                card({ title: 'Bedürfnisse', iconKey: 'nav.character', children: [this.needsPanel.root] }),
                card({
                  title: 'Lebensziele',
                  iconKey: 'ui.trophy',
                  actions: [
                    button({
                      label: 'Alle',
                      variant: 'ghost',
                      size: 'sm',
                      onClick: () => this.ui.navigate('statistics'),
                    }),
                  ],
                  children: [this.nodes.goals],
                }),
                card({ title: 'Letzte Ereignisse', iconKey: 'ui.bell', children: [this.nodes.feed] }),
              ],
            }),
          ],
        }),
      ],
    });
  }

  onMount() {
    this.refreshAll();

    const refresh = () => this.refreshAll();
    this.subs.on(EVENTS.DAY_CHANGED, refresh);
    this.subs.on(EVENTS.PLAYER_MONEY_CHANGED, () => this.refreshTiles());
    this.subs.on(EVENTS.CAREER_JOB_STARTED, refresh);
    this.subs.on(EVENTS.CAREER_JOB_ENDED, refresh);
    this.subs.on(EVENTS.CAREER_SHIFT_COMPLETED, refresh);
    this.subs.on(EVENTS.HOUSING_CHANGED, refresh);
    this.subs.on(EVENTS.GOAL_PROGRESS, () => this.refreshGoals());
    this.subs.on(EVENTS.GOAL_COMPLETED, () => this.refreshGoals());
    this.subs.on(EVENTS.NOTIFICATION_PUSHED, () => this.refreshFeed());
    this.subs.on(EVENTS.TIME_ADVANCED, () => this.refreshToday());
    this.subs.on(EVENTS.PLAYER_AGED, refresh);
  }

  onUnmount() {
    this.needsPanel.dispose();
    this.actionList.dispose();
  }

  refreshAll() {
    this.refreshHero();
    this.refreshTiles();
    this.refreshToday();
    this.refreshGoals();
    this.refreshFeed();
  }

  refreshHero() {
    const player = this.system('player');
    const career = this.system('career');
    const housing = this.system('housing');
    const apartment = housing.current;

    const employment = career.getCurrentEmployment();

    const homeVisual = apartment
      ? illustration(apartment.illustration, { className: 'hero__home', title: apartment.name })
      : null;

    replaceChildren(
      this.nodes.hero,
      el('div', {
        className: 'hero__identity',
        children: [
          avatar(this.game.state.player.appearance, { size: 108, title: player.fullName }),
          el('div', {
            className: 'hero__text',
            children: [
              el('h2', { className: 'hero__name', text: player.fullName }),
              el('p', {
                className: 'hero__meta',
                text: `${player.age} Jahre · ${player.getLifeStage()}`,
              }),
              el('div', {
                className: 'hero__badges',
                children: [
                  employment
                    ? badge(`${employment.title} · ${employment.job.employerName}`, 'info', {
                        iconKey: 'nav.career',
                      })
                    : badge('Arbeitslos', 'warning', { iconKey: 'nav.career' }),
                  apartment ? badge(apartment.type, 'accent', { iconKey: 'nav.housing' }) : null,
                  badge(
                    `Geburtstag in ${formatNumber(player.getDaysUntilBirthday())} Tagen`,
                    'neutral',
                    { iconKey: 'ui.calendar' },
                  ),
                ],
              }),
            ],
          }),
        ],
      }),
      homeVisual
        ? el('div', {
            className: 'hero__home-wrap',
            children: [
              homeVisual,
              el('div', {
                className: 'hero__home-caption',
                children: [
                  el('strong', { text: apartment.name }),
                  el('span', {
                    text: `${apartment.sizeSqm} m² · ${formatMoney(housing.getMonthlyCost(), { short: true })} / Monat`,
                  }),
                ],
              }),
            ],
          })
        : null,
    );
  }

  refreshTiles() {
    const finance = this.system('finance');
    const career = this.system('career');
    const needs = this.system('needs');
    const housing = this.system('housing');

    const monthly = finance.getCurrentMonth();
    const weekly = career.getWeeklyWageEstimate();

    replaceChildren(
      this.nodes.tiles,
      statTile({
        label: 'Kontostand',
        value: formatMoney(finance.balance),
        hint: monthly ? `Monat: ${formatMoney(monthly.balance, { sign: true, short: true })}` : '',
        iconKey: 'ui.money',
        tone: finance.balance < 0 ? 'danger' : 'success',
        onClick: () => this.ui.navigate('finance'),
      }),
      statTile({
        label: 'Wocheneinkommen',
        value: formatMoney(weekly, { short: true }),
        hint: career.isEmployed ? `Offen: ${formatMoney(this.game.state.career.pendingWages ?? 0, { short: true })}` : 'Kein Job',
        iconKey: 'nav.career',
        tone: weekly > 0 ? 'info' : 'neutral',
        onClick: () => this.ui.navigate('career'),
      }),
      statTile({
        label: 'Fixkosten / Monat',
        value: formatMoney(housing.getMonthlyCost(), { short: true }),
        hint: housing.current ? housing.current.name : 'Ohne Wohnung',
        iconKey: 'nav.housing',
        tone: 'neutral',
        onClick: () => this.ui.navigate('housing'),
      }),
      statTile({
        label: 'Wohlbefinden',
        value: `${Math.round(needs.wellbeing)} / 100`,
        hint: `Fitness ${Math.round(needs.fitness)} · Ernährung ${Math.round(needs.nutrition)}`,
        iconKey: 'needs.health',
        tone: needs.wellbeing < 40 ? 'danger' : needs.wellbeing < 65 ? 'warning' : 'success',
        onClick: () => this.ui.navigate('character'),
      }),
    );
  }

  refreshToday() {
    const time = this.system('time');
    const career = this.system('career');
    const date = time.getDate();
    const shift = career.getTodayShift();
    const critical = this.system('needs').getCriticalNeeds();

    const rows = [];

    rows.push(
      el('div', {
        className: 'today__row',
        children: [
          icon('ui.clock', { size: 18 }),
          el('span', { text: `${time.formatDate(date)} · ${formatClock(date.minuteOfDay)} Uhr` }),
        ],
      }),
    );

    if (career.isEmployed) {
      const worked = career.workedToday;
      const text = shift
        ? worked
          ? 'Schicht heute bereits erledigt.'
          : `Schicht heute ${String(shift.startHour).padStart(2, '0')}:00 - ${String(shift.startHour + shift.hours).padStart(2, '0')}:00 Uhr`
        : 'Heute ist kein Arbeitstag.';
      rows.push(
        el('div', {
          className: ['today__row', shift && !worked ? 'is-highlight' : ''],
          children: [icon('actions.work', { size: 18 }), el('span', { text })],
        }),
      );
    } else {
      rows.push(
        el('div', {
          className: 'today__row is-warning',
          children: [
            icon('nav.career', { size: 18 }),
            el('span', { text: 'Du hast keinen Job. Sieh dir den Stellenmarkt an.' }),
            button({
              label: 'Stellenmarkt',
              variant: 'ghost',
              size: 'sm',
              onClick: () => this.ui.navigate('career'),
            }),
          ],
        }),
      );
    }

    const pendingApplications = this.game.state.career.applications.filter(
      (application) => application.status === 'pending',
    );
    if (pendingApplications.length > 0) {
      rows.push(
        el('div', {
          className: 'today__row',
          children: [
            icon('ui.info', { size: 18 }),
            el('span', {
              text: `${pendingApplications.length} laufende Bewerbung(en) - Antwort folgt in Kürze.`,
            }),
          ],
        }),
      );
    }

    for (const entry of critical) {
      rows.push(
        el('div', {
          className: ['today__row', entry.level === 'critical' ? 'is-danger' : 'is-warning'],
          children: [
            icon(`needs.${entry.id}`, { size: 18 }),
            el('span', {
              text:
                entry.id === 'stress'
                  ? `Dein Stress ist hoch (${Math.round(entry.value)}). Plane Erholung ein.`
                  : `${entry.id === 'hunger' ? 'Sättigung' : entry.id} ist niedrig (${Math.round(entry.value)}).`,
            }),
          ],
        }),
      );
    }

    if (rows.length === 1) {
      rows.push(
        el('div', {
          className: 'today__row is-positive',
          children: [icon('ui.check', { size: 18 }), el('span', { text: 'Alles im grünen Bereich.' })],
        }),
      );
    }

    replaceChildren(this.nodes.today, ...rows);
  }

  refreshGoals() {
    const goals = this.system('goals').getFocus(4);
    if (goals.length === 0) {
      replaceChildren(
        this.nodes.goals,
        emptyState({ title: 'Alle Lebensziele erreicht', iconKey: 'ui.trophy' }),
      );
      return;
    }

    replaceChildren(
      this.nodes.goals,
      ...goals.map((goal) =>
        el('div', {
          className: 'goal',
          children: [
            icon(goal.icon, { size: 18, className: 'goal__icon' }),
            el('div', {
              className: 'goal__body',
              children: [
                el('div', {
                  className: 'goal__head',
                  children: [
                    el('span', { className: 'goal__title', text: goal.title }),
                    el('span', {
                      className: 'goal__value',
                      text: `${Math.round(goal.progress)} %`,
                    }),
                  ],
                }),
                progressBar({ value: goal.progress, tone: 'accent', height: 6, label: goal.title }),
              ],
            }),
          ],
        }),
      ),
    );
  }

  refreshFeed() {
    const entries = this.system('notifications').list(6);
    if (entries.length === 0) {
      replaceChildren(
        this.nodes.feed,
        emptyState({ title: 'Noch nichts passiert', iconKey: 'ui.bell' }),
      );
      return;
    }
    replaceChildren(
      this.nodes.feed,
      ...entries.map((entry) =>
        el('li', {
          className: ['feed__item', `feed__item--${entry.type}`],
          children: [
            icon(entry.icon ?? 'ui.info', { size: 16 }),
            el('div', {
              className: 'feed__body',
              children: [
                el('strong', { text: entry.title }),
                entry.message ? el('span', { text: entry.message }) : null,
              ],
            }),
            el('time', { className: 'feed__time', text: entry.timeLabel }),
          ],
        }),
      ),
    );
  }
}
