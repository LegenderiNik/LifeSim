/**
 * Exam panel of the education screen.
 *
 * Shows every scoring component of the upcoming exam as its own bar, so a
 * result is never surprising (see DECISIONS.md D-017).
 */
import { badge, icon, progressBar } from '../../components/primitives.js';
import { el } from '../../../utils/dom.js';
import { formatPercent } from '../../../utils/format.js';

/**
 * @param {object} status view model from `EducationSystem.getStatus()`
 * @returns {HTMLElement}
 */
export function buildExamPanel(status) {
  const forecast = status.forecast;
  if (!forecast) return el('div');

  return el('div', {
    className: 'education-exam',
    children: [
      el('div', {
        className: 'education-exam__head',
        children: [
          icon('education.exam', { size: 20 }),
          el('strong', { text: 'Prüfungsvoraussetzungen' }),
          badge(
            forecast.certainPass
              ? 'Bestehen sicher'
              : forecast.certainFail
                ? 'Aussichtslos'
                : `Erfolgschance ${formatPercent(forecast.chance * 100)}`,
            forecast.certainPass ? 'success' : forecast.certainFail ? 'danger' : 'info',
          ),
        ],
      }),
      el('div', {
        className: 'education-exam__components',
        children: forecast.components.map((component) =>
          el('div', {
            className: 'education-exam__component',
            children: [
              el('div', {
                className: 'education-exam__component-head',
                children: [
                  el('span', { text: component.label }),
                  el('strong', {
                    text: `${Math.round(component.points)} / ${component.max}`,
                  }),
                ],
              }),
              progressBar({
                value: (component.points / component.max) * 100,
                tone: 'primary',
                height: 6,
                label: component.label,
              }),
            ],
          }),
        ),
      }),
      forecast.skillTargets.length
        ? el('div', {
            className: 'education-exam__skills',
            children: forecast.skillTargets.map((entry) =>
              badge(
                `${entry.label} ${entry.required} (du: ${entry.current})`,
                entry.current >= entry.required ? 'success' : 'warning',
                { iconKey: entry.current >= entry.required ? 'ui.check' : 'ui.warning' },
              ),
            ),
          })
        : null,
      el('p', {
        className: 'education-exam__hint',
        text: `Prüfungspunkte: ${Math.round(forecast.score)} von 100 · Schwierigkeit ${formatPercent(
          forecast.difficulty * 100,
        )}`,
      }),
    ],
  });
}
