/**
 * Statistics screen - long term counters, life goals and the event log.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import { STATISTIC_GROUPS } from '../../systems/StatisticsSystem.js';
import { badge, card, emptyState, icon, progressBar } from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatMoney, formatNumber } from '../../utils/format.js';

/** @param {string} format @param {number} value */
function formatStatistic(format, value) {
  switch (format) {
    case 'money':
      return formatMoney(value, { short: true });
    case 'hours':
      return `${formatNumber(Math.round(value))} Std.`;
    default:
      return formatNumber(Math.round(value));
  }
}

export class StatisticsScreen extends Screen {
  static get id() {
    return 'statistics';
  }

  static get title() {
    return 'Statistiken';
  }

  static get subtitle() {
    return 'Lebensziele, Kennzahlen und Ereignisse';
  }

  render() {
    this.nodes = {
      goals: el('div', { className: 'goal-grid' }),
      stats: el('div', { className: 'stat-groups' }),
      events: el('div', { className: 'event-log' }),
    };

    return el('div', {
      className: 'screen screen--statistics',
      children: [
        card({ title: 'Lebensziele', iconKey: 'ui.trophy', children: [this.nodes.goals] }),
        el('div', {
          className: 'dashboard-columns',
          children: [
            el('div', {
              className: 'dashboard-columns__main',
              children: [card({ title: 'Kennzahlen', iconKey: 'nav.statistics', children: [this.nodes.stats] })],
            }),
            el('div', {
              className: 'dashboard-columns__side',
              children: [card({ title: 'Ereignisprotokoll', iconKey: 'ui.bell', children: [this.nodes.events] })],
            }),
          ],
        }),
      ],
    });
  }

  onMount() {
    this.refresh();
    const refresh = () => this.refresh();
    this.subs.on(EVENTS.STATISTIC_CHANGED, refresh);
    this.subs.on(EVENTS.GOAL_PROGRESS, refresh);
    this.subs.on(EVENTS.GOAL_COMPLETED, refresh);
    this.subs.on(EVENTS.EVENT_RESOLVED, refresh);
  }

  refresh() {
    this.refreshGoals();
    this.refreshStats();
    this.refreshEvents();
  }

  refreshGoals() {
    const goals = this.system('goals').getAll();
    replaceChildren(
      this.nodes.goals,
      ...goals.map((goal) =>
        el('article', {
          className: ['goal-card', goal.completed ? 'is-complete' : ''],
          children: [
            el('div', { className: 'goal-card__icon', children: [icon(goal.icon, { size: 24 })] }),
            el('div', {
              className: 'goal-card__body',
              children: [
                el('div', {
                  className: 'goal-card__head',
                  children: [
                    el('strong', { text: goal.title }),
                    goal.completed
                      ? badge('Erreicht', 'success', { iconKey: 'ui.check' })
                      : badge(goal.category, 'neutral'),
                  ],
                }),
                el('p', { className: 'goal-card__description', text: goal.description }),
                progressBar({
                  value: goal.progress,
                  tone: goal.completed ? 'success' : 'accent',
                  height: 7,
                  label: goal.title,
                }),
                el('p', {
                  className: 'goal-card__progress',
                  text: `${formatNumber(Math.min(goal.value, goal.target))} / ${formatNumber(goal.target)}`,
                }),
              ],
            }),
          ],
        }),
      ),
    );
  }

  refreshStats() {
    const statistics = this.system('statistics');
    replaceChildren(
      this.nodes.stats,
      ...STATISTIC_GROUPS.map((group) =>
        el('section', {
          className: 'stat-group',
          children: [
            el('h3', { className: 'stat-group__title', text: group.label }),
            el('dl', {
              className: 'definition-list definition-list--stats',
              children: group.entries.flatMap((entry) => [
                el('dt', { text: entry.label }),
                el('dd', { text: formatStatistic(entry.format, statistics.get(entry.key)) }),
              ]),
            }),
          ],
        }),
      ),
    );
  }

  refreshEvents() {
    const log = this.system('events').getLog(20);
    if (!log.length) {
      replaceChildren(
        this.nodes.events,
        emptyState({ title: 'Noch keine Ereignisse', message: 'Das Leben hält sich noch zurück.', iconKey: 'ui.bell' }),
      );
      return;
    }
    replaceChildren(
      this.nodes.events,
      el('ul', {
        className: 'timeline',
        children: log.map((entry) =>
          el('li', {
            className: ['timeline__item', `timeline__item--${entry.severity ?? 'info'}`],
            children: [
              icon(entry.icon ?? 'ui.info', { size: 16 }),
              el('div', {
                children: [
                  el('strong', { text: entry.title }),
                  entry.choiceLabel
                    ? el('span', { className: 'timeline__meta', text: `Entscheidung: ${entry.choiceLabel}` })
                    : null,
                  entry.resultMessage
                    ? el('span', { className: 'timeline__meta', text: entry.resultMessage })
                    : null,
                  el('span', { className: 'timeline__meta', text: entry.dateLabel }),
                ],
              }),
            ],
          }),
        ),
      }),
    );
  }
}
