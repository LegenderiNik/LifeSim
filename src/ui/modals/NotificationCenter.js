/**
 * Notification centre content.
 *
 * Shows the persistent notification log produced by the NotificationSystem.
 */
import { el } from '../../utils/dom.js';
import { emptyState, icon } from '../components/primitives.js';

/**
 * @param {object} options
 * @param {import('../../core/Game.js').Game} options.game
 * @returns {HTMLElement}
 */
export function buildNotificationCenter({ game }) {
  const entries = game.get('notifications').list(60);

  if (entries.length === 0) {
    return emptyState({
      title: 'Keine Benachrichtigungen',
      message: 'Hier sammeln sich Gehaltszahlungen, Warnungen und Ereignisse.',
      iconKey: 'ui.bell',
    });
  }

  const list = el('ul', { className: 'notification-list' });
  for (const entry of entries) {
    list.append(
      el('li', {
        className: ['notification', `notification--${entry.type}`, entry.read ? 'is-read' : ''],
        children: [
          icon(entry.icon ?? 'ui.info', { size: 18, className: 'notification__icon' }),
          el('div', {
            className: 'notification__body',
            children: [
              el('strong', { className: 'notification__title', text: entry.title }),
              entry.message ? el('p', { className: 'notification__message', text: entry.message }) : null,
            ],
          }),
          el('span', {
            className: 'notification__time',
            text: `${entry.dateLabel} ${entry.timeLabel}`.trim(),
          }),
        ],
      }),
    );
  }
  return list;
}
