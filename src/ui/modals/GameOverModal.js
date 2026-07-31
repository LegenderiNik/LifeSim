/**
 * End-of-life summary.
 *
 * Reads the final statistics from the systems and presents them as a closing
 * screen. No state is modified here.
 */
import { el } from '../../utils/dom.js';
import { formatMoney, formatNumber } from '../../utils/format.js';
import { avatar, definitionList } from '../components/primitives.js';

/**
 * @param {object} options
 * @param {import('../../core/Game.js').Game} options.game
 * @param {object} options.payload GAME_OVER payload
 * @returns {HTMLElement}
 */
export function buildGameOverContent({ game, payload }) {
  const stats = game.get('statistics');
  const goals = game.get('goals');
  const relationships = game.get('relationships');

  return el('div', {
    className: 'game-over',
    children: [
      el('div', {
        className: 'game-over__head',
        children: [
          avatar(game.state.player.appearance, { size: 96, title: payload.name }),
          el('div', {
            children: [
              el('h3', { className: 'game-over__name', text: payload.name }),
              el('p', {
                className: 'game-over__cause',
                text: `${payload.age} Jahre · ${payload.cause}`,
              }),
            ],
          }),
        ],
      }),
      definitionList([
        { label: 'Gelebte Tage', value: formatNumber(stats.get('daysLived')) },
        { label: 'Verdientes Geld', value: formatMoney(stats.get('moneyEarned'), { short: true }) },
        { label: 'Gearbeitete Stunden', value: formatNumber(Math.round(stats.get('hoursWorked'))) },
        { label: 'Beförderungen', value: formatNumber(stats.get('promotions')) },
        { label: 'Trainingseinheiten', value: formatNumber(stats.get('workoutsCompleted')) },
        { label: 'Kennengelernte Personen', value: formatNumber(stats.get('npcsMet')) },
        { label: 'Freundschaften', value: formatNumber(relationships.countAtStage('friend')) },
        { label: 'Erreichte Lebensziele', value: `${goals.completedCount} / ${goals.getAll().length}` },
      ]),
    ],
  });
}
