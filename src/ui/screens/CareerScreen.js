/**
 * Career screen - current employment, job market, applications, history.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import { WEEKDAY_SHORT } from '../../config/balance.js';
import {
  badge,
  button,
  card,
  definitionList,
  emptyState,
  icon,
  progressBar,
  statTile,
  table,
} from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatMoney, formatPercent } from '../../utils/format.js';

export class CareerScreen extends Screen {
  static get id() {
    return 'career';
  }

  static get title() {
    return 'Karriere';
  }

  static get subtitle() {
    return 'Arbeitsverhältnis, Stellenmarkt und Bewerbungen';
  }

  render() {
    this.nodes = {
      employment: el('div', { className: 'employment' }),
      market: el('div', { className: 'job-market' }),
      applications: el('div', { className: 'applications' }),
      history: el('div', { className: 'career-history' }),
      references: el('div', { className: 'career-references' }),
    };

    return el('div', {
      className: 'screen screen--career',
      children: [
        card({ title: 'Aktuelles Arbeitsverhältnis', iconKey: 'nav.career', children: [this.nodes.employment] }),
        card({
          title: 'Stellenmarkt',
          subtitle: 'Bewerbungen werden am Folgetag beantwortet.',
          iconKey: 'events.offer',
          children: [this.nodes.market],
        }),
        el('div', {
          className: 'dashboard-columns',
          children: [
            el('div', {
              className: 'dashboard-columns__main',
              children: [
                card({ title: 'Bewerbungen', iconKey: 'ui.info', children: [this.nodes.applications] }),
              ],
            }),
            el('div', {
              className: 'dashboard-columns__side',
              children: [
                card({ title: 'Beruflicher Werdegang', iconKey: 'ui.clock', children: [this.nodes.history] }),
                card({
                  title: 'Arbeitszeugnisse',
                  subtitle: 'Wirken sich auf jede weitere Bewerbung aus.',
                  iconKey: 'education.certificate',
                  children: [this.nodes.references],
                }),
              ],
            }),
          ],
        }),
      ],
    });
  }

  onMount() {
    this.refresh();
    const refresh = () => this.refresh();
    this.subs.on(EVENTS.CAREER_JOB_STARTED, refresh);
    this.subs.on(EVENTS.CAREER_JOB_ENDED, refresh);
    this.subs.on(EVENTS.CAREER_SHIFT_COMPLETED, refresh);
    this.subs.on(EVENTS.CAREER_PROMOTED, refresh);
    this.subs.on(EVENTS.CAREER_APPLICATION_SENT, refresh);
    this.subs.on(EVENTS.CAREER_APPLICATION_RESOLVED, refresh);
    this.subs.on(EVENTS.DAY_CHANGED, refresh);
    this.subs.on(EVENTS.SKILL_LEVEL_UP, refresh);
    this.subs.on(EVENTS.CAREER_MODEL_CHANGED, refresh);
    this.subs.on(EVENTS.CAREER_PROBATION_PASSED, refresh);
    this.subs.on(EVENTS.CAREER_PROBATION_EXTENDED, refresh);
    this.subs.on(EVENTS.CAREER_PROBATION_FAILED, refresh);
    this.subs.on(EVENTS.CAREER_REFERENCE_ISSUED, refresh);
    this.subs.on(EVENTS.CAREER_INTERVIEW_FINISHED, refresh);
    this.subs.on(EVENTS.EDUCATION_GRADUATED, refresh);
  }

  refresh() {
    this.refreshEmployment();
    this.refreshMarket();
    this.refreshApplications();
    this.refreshHistory();
    this.refreshReferences();
  }

  refreshEmployment() {
    const career = this.system('career');
    const employment = career.getCurrentEmployment();

    if (!employment) {
      replaceChildren(
        this.nodes.employment,
        emptyState({
          title: 'Du bist arbeitslos',
          message: 'Ohne Einkommen zehrst du von deinen Rücklagen. Bewirb dich auf eine Stelle.',
          iconKey: 'nav.career',
        }),
      );
      return;
    }

    const schedule = employment.schedule.days.map((day) => WEEKDAY_SHORT[day]).join(', ');
    const shiftInfo = career.canWorkNow(false);

    replaceChildren(
      this.nodes.employment,
      el('div', {
        className: 'employment__head',
        children: [
          icon(employment.job.icon, { size: 44, className: 'employment__icon' }),
          el('div', {
            children: [
              el('h3', { className: 'employment__title', text: employment.title }),
              el('p', { className: 'employment__employer', text: employment.job.employerName }),
              el('div', {
                className: 'employment__badges',
                children: [
                  badge(`Karrierelevel ${employment.level}`, 'info'),
                  badge(employment.employmentModelLabel, 'accent', { iconKey: 'ui.clock' }),
                  badge(`${employment.weeklyHours} Std. / Woche`, 'neutral', { iconKey: 'ui.clock' }),
                  employment.probation
                    ? badge(
                        `Probezeit ${employment.probation.shiftsDone}/${employment.probation.requiredShifts}`,
                        'warning',
                        { iconKey: 'ui.info' },
                      )
                    : badge('Unbefristet', 'success', { iconKey: 'ui.check' }),
                  employment.warnings > 0
                    ? badge(`${employment.warnings} Abmahnung(en)`, 'danger', { iconKey: 'ui.warning' })
                    : null,
                ],
              }),
            ],
          }),
          el('div', {
            className: 'employment__cta',
            children: [
              button({
                label: shiftInfo.ok ? 'Schicht antreten' : 'Arbeiten',
                variant: 'primary',
                iconKey: 'actions.work',
                disabled: !shiftInfo.ok,
                title: shiftInfo.ok ? '' : shiftInfo.reason,
                onClick: () => this.ui.runAction('work'),
              }),
              button({
                label: 'Kündigen',
                variant: 'ghost',
                onClick: () =>
                  this.ui.confirm({
                    title: 'Wirklich kündigen?',
                    message:
                      'Du verlierst dein Einkommen sofort. Ausstehender Lohn wird noch ausgezahlt.',
                    confirmLabel: 'Kündigen',
                    danger: true,
                    onConfirm: () => {
                      const result = career.quit();
                      if (!result.ok) {
                        this.ui.toast({ title: 'Nicht möglich', message: result.reason, type: 'warning' });
                      }
                    },
                  }),
              }),
            ],
          }),
        ],
      }),
      el('div', {
        className: 'grid grid--tiles',
        children: [
          statTile({
            label: 'Stundenlohn',
            value: formatMoney(employment.hourlyWage),
            hint: `${formatMoney(employment.weeklyWage, { short: true })} pro Woche`,
            iconKey: 'ui.money',
            tone: 'success',
          }),
          statTile({
            label: 'Arbeitsleistung',
            value: `${Math.round(employment.performance)} / 100`,
            hint: 'Beeinflusst Beförderungen',
            iconKey: 'ui.arrow_up',
            tone: employment.performance > 65 ? 'success' : employment.performance > 40 ? 'warning' : 'danger',
          }),
          statTile({
            label: 'Zuverlässigkeit',
            value: `${Math.round(employment.reliability)} / 100`,
            hint: 'Sinkt bei versäumten Schichten',
            iconKey: 'ui.check',
            tone: employment.reliability > 60 ? 'success' : employment.reliability > 35 ? 'warning' : 'danger',
          }),
          statTile({
            label: 'Offener Lohn',
            value: formatMoney(employment.pendingWages),
            hint: 'Auszahlung montags',
            iconKey: 'ui.calendar',
            tone: 'info',
          }),
        ],
      }),
      this._buildProbation(employment),
      this._buildModelSwitch(employment),
      el('div', {
        className: 'employment__promotion',
        children: [
          el('div', {
            className: 'employment__promotion-head',
            children: [
              el('span', { text: 'Fortschritt zur nächsten Beförderung' }),
              el('strong', {
                text: `${Math.round(employment.shiftsAtLevel * 10) / 10} / ${employment.promotionRequired} Schichten`,
              }),
            ],
          }),
          progressBar({
            value: employment.promotionProgress,
            tone: 'accent',
            height: 8,
            label: 'Beförderungsfortschritt',
          }),
          el('p', {
            className: 'employment__hint',
            text: `Arbeitstage: ${schedule} · Beginn ${String(employment.schedule.startHour).padStart(2, '0')}:00 Uhr · ${employment.schedule.hours} Stunden`,
          }),
        ],
      }),
    );
  }

  /**
   * Probation panel: what the employer expects and where the player stands.
   * @private
   */
  _buildProbation(employment) {
    const probation = employment.probation;
    if (!probation) return el('div');

    return el('div', {
      className: 'employment__probation',
      children: [
        el('div', {
          className: 'employment__probation-head',
          children: [
            icon('ui.info', { size: 18 }),
            el('strong', { text: 'Probezeit' }),
            probation.extended ? badge('Verlängert', 'warning') : null,
          ],
        }),
        progressBar({
          value: probation.progress,
          tone: 'warning',
          height: 8,
          label: 'Probezeitfortschritt',
        }),
        definitionList([
          {
            label: 'Schichten',
            value: `${probation.shiftsDone} von ${probation.requiredShifts}`,
          },
          {
            label: 'Arbeitsleistung',
            value: `${Math.round(employment.performance)} (nötig: ${probation.minPerformance})`,
            tone: probation.performanceOk ? 'success' : 'warning',
          },
          {
            label: 'Zuverlässigkeit',
            value: `${Math.round(employment.reliability)} (nötig: ${probation.minReliability})`,
            tone: probation.reliabilityOk ? 'success' : 'warning',
          },
          {
            label: 'Versäumte Schichten',
            value: `${probation.missedShifts} von höchstens ${probation.maxMissedShifts}`,
            tone: probation.missedShifts <= probation.maxMissedShifts ? 'success' : 'warning',
          },
        ]),
      ],
    });
  }

  /**
   * Working-time model switch. Only models the employer offers are shown.
   * @private
   */
  _buildModelSwitch(employment) {
    const career = this.system('career');
    return el('div', {
      className: 'employment__models',
      children: [
        el('span', { className: 'employment__models-label', text: 'Arbeitszeitmodell' }),
        el('div', {
          className: 'employment__models-buttons',
          children: employment.availableModels.map((model) => {
            const check = career.canChangeEmploymentModel(model.id);
            return button({
              label: `${model.label} · ${model.weeklyHours} Std.`,
              variant: model.active ? 'primary' : 'secondary',
              size: 'sm',
              dataset: { model: model.id },
              disabled: !model.available || model.active || !check.ok,
              title: model.active ? 'Aktuelles Modell' : check.ok ? '' : check.reason,
              onClick: () => {
                const result = career.setEmploymentModel(model.id);
                if (!result.ok) {
                  this.ui.toast({ title: 'Nicht möglich', message: result.reason, type: 'warning' });
                }
                this.refresh();
              },
            });
          }),
        }),
        el('p', {
          className: 'employment__hint',
          text: 'Teilzeit senkt Einkommen und Stress und lässt mehr Zeit für Bildung.',
        }),
      ],
    });
  }

  refreshMarket() {
    const career = this.system('career');
    const listings = career.getListings();

    replaceChildren(
      this.nodes.market,
      ...listings.map((job) => {
        const requirements = Object.entries(job.requirements.skills ?? {});
        return el('article', {
          className: ['job-card', job.isCurrent ? 'is-current' : '', job.eligible ? '' : 'is-blocked'],
          children: [
            el('div', { className: 'job-card__icon', children: [icon(job.icon, { size: 38 })] }),
            el('div', {
              className: 'job-card__body',
              children: [
                el('div', {
                  className: 'job-card__head',
                  children: [
                    el('strong', { className: 'job-card__title', text: job.title }),
                    badge(job.category, 'neutral'),
                    job.isCurrent ? badge('Aktuelle Stelle', 'success') : null,
                    job.pending ? badge('Bewerbung läuft', 'info') : null,
                  ],
                }),
                el('p', { className: 'job-card__employer', text: job.employerName }),
                el('p', { className: 'job-card__description', text: job.description }),
                el('div', {
                  className: 'job-card__facts',
                  children: [
                    el('span', { text: `${formatMoney(job.baseHourlyWage)} / Std.` }),
                    el('span', { text: `${job.weeklyHours} Std. / Woche` }),
                    el('span', { text: `≈ ${formatMoney(job.monthlyWage, { short: true })} / Monat` }),
                    el('span', {
                      text: `Arbeitstage: ${job.schedule.days.map((d) => WEEKDAY_SHORT[d]).join(', ')}`,
                    }),
                    el('span', { text: `Stressfaktor ${job.stressFactor.toFixed(2).replace('.', ',')}` }),
                  ],
                }),
                requirements.length || job.requiredQualifications.length
                  ? el('div', {
                      className: 'job-card__requirements',
                      children: [
                        ...job.requiredQualifications.map((entry) =>
                          badge(`Abschluss: ${entry.label}`, entry.held ? 'success' : 'danger', {
                            iconKey: entry.held ? 'ui.check' : 'ui.lock',
                          }),
                        ),
                        ...requirements.map(([skillId, level]) => {
                          const missing = job.missingSkills.find((entry) => entry.skillId === skillId);
                          return badge(
                            `${skillId} ${level}`,
                            missing ? 'danger' : 'success',
                            { iconKey: missing ? 'ui.lock' : 'ui.check' },
                          );
                        }),
                      ],
                    })
                  : null,
                job.interview
                  ? el('p', {
                      className: 'job-card__interview',
                      children: [
                        icon('events.interview', { size: 15 }),
                        el('span', {
                          text: 'Bewerbungsgespräch mit Entscheidungen · beginnt mit Probezeit',
                        }),
                      ],
                    })
                  : null,
                job.eligible
                  ? null
                  : el('p', { className: 'job-card__blocked', text: job.blockedReason ?? '' }),
              ],
            }),
            el('div', {
              className: 'job-card__cta',
              children: [
                el('span', {
                  className: 'job-card__chance',
                  text: `Erfolgschance ${formatPercent(job.chance * 100)}`,
                }),
                button({
                  label: 'Bewerben',
                  variant: 'primary',
                  size: 'sm',
                  disabled: !job.eligible,
                  title: job.eligible ? '' : job.blockedReason ?? '',
                  onClick: () => {
                    const result = career.apply(job.id);
                    if (!result.ok) {
                      this.ui.toast({ title: 'Bewerbung nicht möglich', message: result.reason, type: 'warning' });
                    } else {
                      this.ui.toast({
                        title: 'Bewerbung abgeschickt',
                        message: `${job.employerName} meldet sich in Kürze.`,
                        type: 'success',
                        icon: 'nav.career',
                      });
                    }
                  },
                }),
              ],
            }),
          ],
        });
      }),
    );
  }

  refreshApplications() {
    const applications = this.system('career').getApplications();
    if (applications.length === 0) {
      replaceChildren(
        this.nodes.applications,
        emptyState({
          title: 'Noch keine Bewerbungen',
          message: 'Wähle im Stellenmarkt eine Stelle und bewirb dich.',
          iconKey: 'nav.career',
        }),
      );
      return;
    }

    const statusLabel = {
      pending: ['Läuft', 'info'],
      interview: ['Gespräch', 'accent'],
      accepted: ['Zusage', 'success'],
      rejected: ['Absage', 'danger'],
      withdrawn: ['Zurückgezogen', 'neutral'],
    };

    replaceChildren(
      this.nodes.applications,
      table({
        head: ['Stelle', 'Arbeitgeber', 'Chance', 'Status'],
        rows: applications.slice(0, 12).map((application) => {
          const [label, tone] = statusLabel[application.status] ?? ['Unbekannt', 'neutral'];
          return [
            application.jobTitle,
            application.employerName,
            formatPercent(application.chance * 100),
            badge(label, tone),
          ];
        }),
      }),
    );
  }

  refreshReferences() {
    const career = this.system('career');
    const references = career.getReferences();
    if (references.length === 0) {
      replaceChildren(
        this.nodes.references,
        emptyState({
          title: 'Noch kein Arbeitszeugnis',
          message: 'Ab acht Schichten bei einem Arbeitgeber bekommst du beim Ausscheiden ein Zeugnis.',
          iconKey: 'education.certificate',
        }),
      );
      return;
    }

    const bonus = career.getReferenceBonus();
    replaceChildren(
      this.nodes.references,
      el('ul', {
        className: 'reference-list',
        children: references.map((entry) =>
          el('li', {
            className: 'reference-list__item',
            children: [
              el('div', {
                className: 'reference-list__head',
                children: [
                  el('strong', { text: entry.jobTitle }),
                  badge(entry.gradeLabel, entry.grade <= 2 ? 'success' : entry.grade <= 3 ? 'info' : 'warning'),
                ],
              }),
              el('span', {
                className: 'reference-list__meta',
                text: `${entry.employerName} · Tag ${entry.startedDay}–${entry.endedDay} · ${entry.shifts} Schichten · ${entry.score}/100`,
              }),
            ],
          }),
        ),
      }),
      el('p', {
        className: 'employment__hint',
        text: `Bewerbungsbonus durch dein bestes Zeugnis: +${formatPercent(bonus * 100, 1)}`,
      }),
    );
  }

  refreshHistory() {
    const history = this.game.state.career.history;
    if (!history.length) {
      replaceChildren(
        this.nodes.history,
        emptyState({ title: 'Noch keine Stationen', iconKey: 'ui.clock' }),
      );
      return;
    }
    replaceChildren(
      this.nodes.history,
      el('ul', {
        className: 'timeline',
        children: history.map((entry) =>
          el('li', {
            className: 'timeline__item',
            children: [
              el('strong', { text: entry.title }),
              el('span', {
                className: 'timeline__meta',
                text: `Tag ${entry.startedDay} – ${entry.endedDay} · ${entry.reason}`,
              }),
            ],
          }),
        ),
      }),
    );
  }
}
