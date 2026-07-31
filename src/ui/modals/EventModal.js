/**
 * Content builder for the life-event dialog.
 *
 * Pure presentation: it receives the already-prepared `pending` payload from
 * the EventSystem and a callback, and knows nothing about event rules.
 */
import { el } from '../../utils/dom.js';
import { icon } from '../components/primitives.js';

/**
 * @param {object} options
 * @param {object} options.pending payload from `state.events.pending`
 * @param {(choiceId: string) => void} options.onChoose
 * @returns {HTMLElement}
 */
export function buildEventModalContent({ pending, onChoose }) {
  const choices = el('div', { className: 'event-choices' });

  for (const choice of pending.choices ?? []) {
    choices.append(
      el('button', {
        className: ['event-choice', choice.available ? '' : 'is-disabled'],
        attrs: {
          type: 'button',
          disabled: choice.available ? null : true,
          title: choice.available ? '' : 'Voraussetzungen nicht erfüllt',
        },
        children: [
          el('div', {
            className: 'event-choice__body',
            children: [
              el('strong', { className: 'event-choice__label', text: choice.label }),
              choice.description
                ? el('span', { className: 'event-choice__description', text: choice.description })
                : null,
            ],
          }),
          icon(choice.available ? 'ui.chevron_right' : 'ui.lock', { size: 18 }),
        ],
        on: { click: () => onChoose(choice.id) },
      }),
    );
  }

  return el('div', {
    className: ['event-modal', `event-modal--${pending.severity ?? 'info'}`],
    children: [el('p', { className: 'event-modal__body', text: pending.body }), choices],
  });
}
