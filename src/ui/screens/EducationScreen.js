/**
 * Education screen - qualifications, the running programme and the catalogue.
 *
 * Presentation only: every rule, number and blocking reason comes from the
 * EducationSystem, every action goes back through it (or through
 * `ui.runAction` for the learning unit, which is a regular game action).
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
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
import { formatDuration, formatMoney, formatNumber } from '../../utils/format.js';
import { buildProgrammeCard } from './education/programmeCard.js';
import { buildExamPanel } from './education/examPanel.js';
import { PAYMENT_LABELS } from './education/paymentLabels.js';

export class EducationScreen extends Screen {
  static get id() {
    return 'education';
  }

  static get title() {
    return 'Bildung';
  }

  static get subtitle() {
    return 'Kurse, Ausbildungen und Abschlüsse';
  }

  render() {
    this.nodes = {
      overview: el('div', { className: 'education-overview' }),
      current: el('div', { className: 'education-current' }),
      catalogue: el('div', { className: 'education-catalogue' }),
      history: el('div', { className: 'education-history' }),
    };

    return el('div', {
      className: 'screen screen--education',
      children: [
        card({
          title: 'Bildungsstand',
          subtitle: 'Deine Abschlüsse zählen bei jeder Bewerbung.',
          iconKey: 'nav.education',
          children: [this.nodes.overview],
        }),
        card({
          title: 'Laufende Ausbildung',
          iconKey: 'education.unit',
          children: [this.nodes.current],
        }),
        card({
          title: 'Bildungsangebote',
          subtitle: 'Du kannst immer genau ein Angebot gleichzeitig belegen.',
          iconKey: 'education.type_certificate',
          children: [this.nodes.catalogue],
        }),
        card({
          title: 'Abgeschlossene Bildungswege',
          iconKey: 'education.certificate',
          children: [this.nodes.history],
        }),
      ],
    });
  }

  onMount() {
    this.refresh();
    const refresh = () => this.refresh();
    this.subs.on(EVENTS.EDUCATION_ENROLLED, refresh);
    this.subs.on(EVENTS.EDUCATION_UNIT_COMPLETED, refresh);
    this.subs.on(EVENTS.EDUCATION_EXAM_TAKEN, refresh);
    this.subs.on(EVENTS.EDUCATION_GRADUATED, refresh);
    this.subs.on(EVENTS.EDUCATION_DROPPED, refresh);
    this.subs.on(EVENTS.EDUCATION_PAUSED, refresh);
    this.subs.on(EVENTS.EDUCATION_RESUMED, refresh);
    this.subs.on(EVENTS.EDUCATION_FEE_PAID, refresh);
    this.subs.on(EVENTS.DAY_CHANGED, refresh);
    this.subs.on(EVENTS.SKILL_LEVEL_UP, refresh);
    this.subs.on(EVENTS.CAREER_JOB_STARTED, refresh);
    this.subs.on(EVENTS.CAREER_JOB_ENDED, refresh);
    this.subs.on(EVENTS.CAREER_MODEL_CHANGED, refresh);
  }

  refresh() {
    this.refreshOverview();
    this.refreshCurrent();
    this.refreshCatalogue();
    this.refreshHistory();
  }

  // ------------------------------------------------------------- overview

  refreshOverview() {
    const education = this.system('education');
    const statistics = this.system('statistics');
    const qualifications = education.getQualifications();
    const workload = education.getWorkload();

    replaceChildren(
      this.nodes.overview,
      el('div', {
        className: 'grid grid--tiles',
        children: [
          statTile({
            label: 'Abschlüsse',
            value: formatNumber(qualifications.length),
            hint: 'Formale Qualifikationen',
            iconKey: 'education.certificate',
            tone: qualifications.length > 0 ? 'success' : 'neutral',
          }),
          statTile({
            label: 'Lerneinheiten',
            value: formatNumber(this.game.state.education.unitsCompletedTotal),
            hint: 'Insgesamt absolviert',
            iconKey: 'education.unit',
            tone: 'info',
          }),
          statTile({
            label: 'Bildungsausgaben',
            value: formatMoney(this.game.state.education.totalSpent, { short: true }),
            hint: `Prüfungen bestanden: ${formatNumber(statistics.get('examsPassed'))}`,
            iconKey: 'ui.money',
            tone: 'neutral',
          }),
          statTile({
            label: 'Vereinbarkeit',
            value: workload.label,
            hint: `Lernertrag ×${workload.xp.toFixed(2).replace('.', ',')} · Stress ×${workload.stress
              .toFixed(2)
              .replace('.', ',')}`,
            iconKey: 'ui.clock',
            tone: workload.xp >= 1 ? 'success' : 'warning',
          }),
        ],
      }),
      qualifications.length === 0
        ? el('p', {
            className: 'education-hint',
            text: 'Du hast noch keinen formalen Abschluss. Qualifizierte Berufe verlangen genau das.',
          })
        : el('div', {
            className: 'education-quals',
            children: qualifications.map((entry) =>
              el('article', {
                className: 'education-qual',
                children: [
                  icon(entry.icon ?? 'education.certificate', {
                    size: 34,
                    className: 'education-qual__icon',
                  }),
                  el('div', {
                    children: [
                      el('strong', { className: 'education-qual__label', text: entry.label }),
                      el('span', {
                        className: 'education-qual__meta',
                        text: `Note „${entry.gradeLabel}" · ${entry.dateLabel || `Tag ${entry.awardedDay}`}`,
                      }),
                    ],
                  }),
                  badge(`Stufe ${entry.tier}`, 'accent'),
                ],
              }),
            ),
          }),
    );
  }

  // -------------------------------------------------------------- current

  refreshCurrent() {
    const education = this.system('education');
    const status = education.getStatus();

    if (!status) {
      replaceChildren(
        this.nodes.current,
        emptyState({
          title: 'Du lernst gerade nichts',
          message:
            'Wähle unten ein Bildungsangebot. Kosten und Zeitaufwand siehst du vorher, Abschlüsse behältst du für immer.',
          iconKey: 'nav.education',
        }),
      );
      return;
    }

    replaceChildren(
      this.nodes.current,
      this._buildCurrentHead(status),
      this._buildProgress(status),
      this._buildFacts(status),
      buildExamPanel(status),
      this._buildCurrentActions(status),
    );
  }

  /** @private */
  _buildCurrentHead(status) {
    return el('div', {
      className: 'education-current__head',
      children: [
        icon(status.programme.icon, { size: 44, className: 'education-current__icon' }),
        el('div', {
          children: [
            el('h3', { className: 'education-current__title', text: status.programme.name }),
            el('p', { className: 'education-current__provider', text: status.programme.provider }),
            el('div', {
              className: 'education-current__badges',
              children: [
                badge(status.typeLabel, 'info', { iconKey: status.typeIcon }),
                status.paused ? badge('Pausiert', 'warning', { iconKey: 'ui.pause' }) : null,
                status.examStatus === 'failed'
                  ? badge(`Prüfung nicht bestanden (${status.examAttempts}. Versuch)`, 'danger')
                  : null,
                status.examStatus === 'ready'
                  ? badge('Prüfungsreif', 'success', { iconKey: 'ui.check' })
                  : null,
              ],
            }),
          ],
        }),
      ],
    });
  }

  /** @private */
  _buildProgress(status) {
    return el('div', {
      className: 'education-progress',
      children: [
        el('div', {
          className: 'education-progress__head',
          children: [
            el('span', { text: 'Kursfortschritt' }),
            el('strong', {
              text: `${status.unitsCompleted} / ${status.unitsRequired} Lerneinheiten`,
            }),
          ],
        }),
        progressBar({
          value: status.progress,
          tone: 'accent',
          height: 10,
          label: 'Kursfortschritt',
        }),
      ],
    });
  }

  /** @private */
  _buildFacts(status) {
    return definitionList([
      {
        label: 'Bisher bezahlt',
        value: `${formatMoney(status.paidCosts)} von ${formatMoney(status.totalCost)}`,
      },
      {
        label: 'Noch fällig',
        value: formatMoney(status.outstandingCosts),
        tone: status.outstandingCosts > 0 ? 'warning' : 'success',
      },
      { label: 'Zahlungsmodell', value: PAYMENT_LABELS[status.payment] ?? status.payment },
      { label: 'Nächste Verpflichtung', value: status.nextObligation },
      { label: 'Dauer einer Lerneinheit', value: formatDuration(status.unitMinutes) },
      {
        label: 'Frühester Abschluss',
        value:
          status.daysUntilEarliestFinish > 0
            ? `in ${status.daysUntilEarliestFinish} Tag(en)`
            : 'ab sofort möglich',
      },
      { label: 'Seit', value: `Tag ${status.startedDay} (${status.daysEnrolled} Tage)` },
    ]);
  }


  /** @private */
  _buildCurrentActions(status) {
    const education = this.system('education');

    const studyButton = button({
      label: 'Lerneinheit absolvieren',
      variant: 'primary',
      iconKey: 'education.unit',
      dataset: { action: 'study-unit' },
      disabled: !status.studyCheck.ok,
      title: status.studyCheck.ok ? '' : status.studyCheck.reason,
      onClick: () => this.ui.runAction('study_unit'),
    });

    const examButton = button({
      label: 'Prüfung ablegen',
      variant: 'success',
      iconKey: 'education.exam',
      dataset: { action: 'take-exam' },
      disabled: !status.examCheck.ok,
      title: status.examCheck.ok ? '' : status.examCheck.reason,
      onClick: () => this._takeExam(),
    });

    const payButton =
      status.outstandingCosts > 0
        ? button({
            label: `Restzahlung ${formatMoney(status.outstandingCosts)}`,
            variant: 'secondary',
            iconKey: 'ui.money',
            dataset: { action: 'pay-outstanding' },
            onClick: () => {
              const result = education.payOutstanding();
              if (!result.ok) {
                this.ui.toast({ title: 'Nicht möglich', message: result.reason, type: 'warning' });
              } else {
                this.ui.toast({
                  title: 'Gebühren bezahlt',
                  message: `${formatMoney(result.value.amount)} überwiesen.`,
                  type: 'success',
                  icon: 'ui.money',
                });
              }
              this.refresh();
            },
          })
        : null;

    const pauseButton = button({
      label: status.paused ? 'Fortsetzen' : 'Pausieren',
      variant: 'ghost',
      iconKey: status.paused ? 'ui.play' : 'ui.pause',
      dataset: { action: 'toggle-pause' },
      onClick: () => {
        const result = status.paused ? education.resume() : education.pause();
        if (!result.ok) {
          this.ui.toast({ title: 'Nicht möglich', message: result.reason, type: 'warning' });
        }
        this.refresh();
      },
    });

    const dropButton = button({
      label: 'Abbrechen',
      variant: 'danger',
      dataset: { action: 'drop' },
      onClick: () =>
        this.ui.confirm({
          title: 'Ausbildung wirklich abbrechen?',
          message:
            'Dein Fortschritt geht verloren. Nur ein kleiner Teil der bezahlten Gebühren wird erstattet.',
          confirmLabel: 'Abbrechen',
          danger: true,
          onConfirm: () => {
            const result = education.drop();
            if (!result.ok) {
              this.ui.toast({ title: 'Nicht möglich', message: result.reason, type: 'warning' });
            }
            this.refresh();
          },
        }),
    });

    const blockers = [];
    if (!status.studyCheck.ok) blockers.push(`Lernen: ${status.studyCheck.reason}`);
    if (!status.examCheck.ok) blockers.push(`Prüfung: ${status.examCheck.reason}`);

    return el('div', {
      className: 'education-current__actions',
      children: [
        el('div', {
          className: 'education-current__buttons',
          children: [studyButton, examButton, payButton, pauseButton, dropButton],
        }),
        blockers.length
          ? el('ul', {
              className: 'education-blockers',
              children: blockers.map((text) => el('li', { text })),
            })
          : null,
      ],
    });
  }

  /** @private */
  _takeExam() {
    const result = this.system('education').takeExam();
    if (!result.ok) {
      this.ui.toast({ title: 'Prüfung nicht möglich', message: result.reason, type: 'warning' });
      return;
    }
    this.ui.toast({
      title: result.value.passed ? 'Prüfung bestanden' : 'Prüfung nicht bestanden',
      message: `${result.value.score} von 100 Punkten (Versuch ${result.value.attempt}).`,
      type: result.value.passed ? 'success' : 'warning',
      icon: 'education.exam',
    });
    this.refresh();
  }

  // ------------------------------------------------------------ catalogue

  refreshCatalogue() {
    const education = this.system('education');
    const programmes = education.getProgrammes();

    replaceChildren(
      this.nodes.catalogue,
      ...programmes.map((programme) => buildProgrammeCard(this, programme)),
    );
  }


  // -------------------------------------------------------------- history

  refreshHistory() {
    const history = this.system('education').getHistory();
    if (history.length === 0) {
      replaceChildren(
        this.nodes.history,
        emptyState({
          title: 'Noch keine abgeschlossenen Bildungswege',
          message: 'Hier erscheinen alle Kurse, die du beendet oder abgebrochen hast.',
          iconKey: 'education.certificate',
        }),
      );
      return;
    }

    replaceChildren(
      this.nodes.history,
      table({
        head: ['Angebot', 'Zeitraum', 'Einheiten', 'Kosten', 'Ergebnis'],
        rows: history.map((entry) => [
          entry.name,
          `Tag ${entry.startedDay} – ${entry.endedDay}`,
          `${entry.unitsCompleted} / ${entry.unitsRequired}`,
          formatMoney(entry.costsPaid),
          entry.outcome === 'completed'
            ? badge(`Bestanden (Note ${entry.grade})`, 'success')
            : badge('Abgebrochen', 'danger'),
        ]),
      }),
    );
  }
}
