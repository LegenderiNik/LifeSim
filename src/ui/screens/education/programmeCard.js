/**
 * Programme card of the education screen.
 *
 * Pure presentation: it renders one entry of the catalogue that the
 * EducationSystem already resolved (costs, duration, award, blocking reasons)
 * and routes the enrol click straight back into the system.
 */
import { badge, button, icon } from '../../components/primitives.js';
import { el } from '../../../utils/dom.js';
import { formatDuration, formatMoney } from '../../../utils/format.js';
import { getJob } from '../../../data/jobs.js';
import { PAYMENT_LABELS } from './paymentLabels.js';

/**
 * @param {import('../EducationScreen.js').EducationScreen} screen
 * @param {object} programme entry from `EducationSystem.getProgrammes()`
 * @returns {HTMLElement}
 */
export function buildProgrammeCard(screen, programme) {
  const education = screen.system('education');
  const careerPaths = (programme.careerPathIds ?? [])
    .map((jobId) => getJob(jobId))
    .filter(Boolean);

  return el('article', {
    className: [
      'programme-card',
      programme.completed ? 'is-completed' : '',
      programme.isCurrent ? 'is-current' : '',
      programme.eligible || programme.completed ? '' : 'is-blocked',
    ],
    attrs: { 'data-programme': programme.id },
    children: [
      el('div', {
        className: 'programme-card__icon',
        children: [icon(programme.icon, { size: 40 })],
      }),
      el('div', {
        className: 'programme-card__body',
        children: [
          el('div', {
            className: 'programme-card__head',
            children: [
              el('strong', { className: 'programme-card__title', text: programme.name }),
              badge(programme.typeLabel, 'neutral', { iconKey: programme.typeIcon }),
              programme.completed ? badge('Abgeschlossen', 'success', { iconKey: 'ui.check' }) : null,
              programme.isCurrent ? badge('Läuft gerade', 'info') : null,
            ],
          }),
          el('p', { className: 'programme-card__provider', text: programme.provider }),
          el('p', { className: 'programme-card__description', text: programme.description }),
          el('div', {
            className: 'programme-card__facts',
            children: [
              el('span', { text: `Gesamtkosten ${formatMoney(programme.totalCost)}` }),
              el('span', { text: PAYMENT_LABELS[programme.payment] ?? programme.payment }),
              el('span', { text: `${programme.unitsRequired} Lerneinheiten` }),
              el('span', { text: `je ${formatDuration(programme.unitMinutes)}` }),
              el('span', { text: `Mindestdauer ${programme.minDurationDays} Tage` }),
              el('span', { text: `Zeitaufwand gesamt ≈ ${formatDuration(programme.totalMinutes)}` }),
            ],
          }),
          el('p', {
            className: 'programme-card__award',
            children: [
              icon('education.certificate', { size: 16 }),
              el('span', { text: `Abschluss: ${programme.qualification.label}` }),
            ],
          }),
          careerPaths.length
            ? el('div', {
                className: 'programme-card__paths',
                children: [
                  el('span', { className: 'programme-card__paths-label', text: 'Öffnet:' }),
                  ...careerPaths.map((job) =>
                    badge(`${job.title} (${formatMoney(job.baseHourlyWage)}/Std.)`, 'accent', {
                      iconKey: job.icon,
                    }),
                  ),
                ],
              })
            : null,
          programme.missingRequirements.length
            ? el('div', {
                className: 'programme-card__requirements',
                children: programme.missingRequirements.map((entry) =>
                  badge(entry.label, 'danger', { iconKey: 'ui.lock' }),
                ),
              })
            : null,
          !programme.eligible && !programme.completed
            ? el('p', { className: 'programme-card__blocked', text: programme.blockedReason ?? '' })
            : null,
        ],
      }),
      el('div', {
        className: 'programme-card__cta',
        children: [
          el('span', {
            className: 'programme-card__price',
            text: programme.payment === 'perUnit'
              ? `${formatMoney(programme.unitFee)} / Modul`
              : programme.payment === 'instalments'
                ? `${formatMoney(programme.instalmentFee)} / Monat`
                : formatMoney(programme.totalCost),
          }),
          button({
            label: programme.completed ? 'Erledigt' : 'Einschreiben',
            variant: 'primary',
            size: 'sm',
            dataset: { action: 'enroll', programme: programme.id },
            disabled: !programme.eligible,
            title: programme.eligible ? '' : programme.blockedReason ?? '',
            onClick: () => {
              const result = education.enroll(programme.id);
              if (!result.ok) {
                screen.ui.toast({
                  title: 'Einschreibung nicht möglich',
                  message: result.reason,
                  type: 'warning',
                });
              } else {
                screen.ui.toast({
                  title: 'Eingeschrieben',
                  message: `${programme.name} bei ${programme.provider}.`,
                  type: 'success',
                  icon: 'nav.education',
                });
              }
              screen.refresh();
            },
          }),
        ],
      }),
    ],
  });
}
