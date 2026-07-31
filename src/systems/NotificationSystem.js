/**
 * Owns `state.notifications`.
 *
 * The single place where gameplay events are translated into player-facing
 * messages. UI components never build notification text themselves - they
 * render what this system produced.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  MINUTES_PER_HOUR,
  NEED_WARNING_COOLDOWN_HOURS,
  NOTIFICATION_LOG_LIMIT,
} from '../config/balance.js';
import { NEED_BY_ID } from '../data/needs.js';
import { formatMoney } from '../utils/format.js';

/** Notification severity levels mapped to the design system's status colours. */
export const NOTIFICATION_TYPES = Object.freeze(['info', 'success', 'warning', 'danger']);

export class NotificationSystem extends System {
  static get id() {
    return 'notifications';
  }

  init() {
    super.init();
    this._bindGameplayEvents();
  }

  // --------------------------------------------------------------- reading

  /** Newest first. */
  list(limit = 40) {
    return this.state.notifications.list.slice(0, limit);
  }

  get unreadCount() {
    return this.state.notifications.unread;
  }

  // --------------------------------------------------------------- writing

  /**
   * Push a notification.
   * @param {object} notification
   * @param {string} notification.title
   * @param {string} [notification.message]
   * @param {'info'|'success'|'warning'|'danger'} [notification.type]
   * @param {string} [notification.icon] AssetRegistry key
   * @param {boolean} [notification.toast] show as a transient toast
   */
  push({ title, message = '', type = 'info', icon = 'ui.info', toast = true } = {}) {
    if (!title) return null;
    const time = this.game.get('time');
    const date = time ? time.getDate() : null;

    const entry = {
      id: `n_${Date.now().toString(36)}_${this.state.notifications.list.length}`,
      title,
      message,
      type: NOTIFICATION_TYPES.includes(type) ? type : 'info',
      icon,
      absoluteDay: date?.absoluteDay ?? 0,
      minuteOfDay: date?.minuteOfDay ?? 0,
      timeLabel: date
        ? `${String(date.hour).padStart(2, '0')}:${String(date.minute).padStart(2, '0')}`
        : '',
      dateLabel: date ? `${String(date.day).padStart(2, '0')}.${String(date.monthIndex + 1).padStart(2, '0')}.` : '',
      read: false,
    };

    this.state.notifications.list.unshift(entry);
    if (this.state.notifications.list.length > NOTIFICATION_LOG_LIMIT) {
      this.state.notifications.list.length = NOTIFICATION_LOG_LIMIT;
    }
    this.state.notifications.unread += 1;

    this.bus.emit(EVENTS.NOTIFICATION_PUSHED, { notification: entry, toast });
    return entry;
  }

  /** Mark everything as read. */
  markAllRead() {
    for (const entry of this.state.notifications.list) entry.read = true;
    this.state.notifications.unread = 0;
    this.bus.emit(EVENTS.NOTIFICATION_READ, { all: true });
  }

  /** Clear the notification log. */
  clear() {
    this.state.notifications.list.length = 0;
    this.state.notifications.unread = 0;
    this.bus.emit(EVENTS.NOTIFICATION_CLEARED, {});
  }

  /**
   * Push a notification at most once per cooldown window.
   * @private
   */
  _pushThrottled(key, payload, cooldownHours = NEED_WARNING_COOLDOWN_HOURS) {
    const time = this.game.get('time');
    const now = time ? time.totalMinutes : 0;
    const last = this.state.notifications.warningCooldowns[key] ?? -Infinity;
    if (now - last < cooldownHours * MINUTES_PER_HOUR) return null;
    this.state.notifications.warningCooldowns[key] = now;
    return this.push(payload);
  }

  // ---------------------------------------------------- event translations

  /** @private */
  _bindGameplayEvents() {
    const on = (event, handler) => this.subs.on(event, handler);

    on(EVENTS.PLAYER_NEED_CRITICAL, ({ needId, level, value }) => {
      const need = NEED_BY_ID[needId];
      if (!need) return;
      const critical = level === 'critical';
      this._pushThrottled(`need_${needId}_${level}`, {
        title: critical ? `${need.lowLabel}!` : `${need.label} niedrig`,
        message: critical
          ? `${need.label}: ${Math.round(value)} / 100 - kümmere dich sofort darum.`
          : `${need.label}: ${Math.round(value)} / 100.`,
        type: critical ? 'danger' : 'warning',
        icon: need.icon,
      });
    });

    on(EVENTS.PLAYER_COLLAPSED, () => {
      this.push({
        title: 'Zusammengebrochen',
        message: 'Deine Energie war vollständig aufgebraucht. Du bist eingeschlafen, wo du gerade warst.',
        type: 'danger',
        icon: 'needs.energy',
      });
    });

    on(EVENTS.CAREER_SALARY_PAID, ({ amount }) => {
      if (amount <= 0) return;
      this.push({
        title: 'Lohn ausgezahlt',
        message: `${formatMoney(amount)} wurden deinem Konto gutgeschrieben.`,
        type: 'success',
        icon: 'ui.money',
      });
    });

    on(EVENTS.CAREER_JOB_STARTED, ({ job, title }) => {
      this.push({
        title: 'Neuer Job',
        message: `Du arbeitest jetzt als ${title} bei ${job.employerName}.`,
        type: 'success',
        icon: 'nav.career',
      });
    });

    on(EVENTS.CAREER_APPLICATION_RESOLVED, ({ application, success }) => {
      this.push({
        title: success ? 'Bewerbung erfolgreich' : 'Absage erhalten',
        message: success
          ? `${application.employerName} stellt dich als ${application.jobTitle} ein.`
          : `${application.employerName} hat sich gegen dich entschieden.`,
        type: success ? 'success' : 'warning',
        icon: 'nav.career',
      });
    });

    on(EVENTS.CAREER_PROMOTED, ({ title, hourlyWage }) => {
      this.push({
        title: 'Beförderung!',
        message: `Du bist jetzt ${title} - neuer Stundenlohn: ${formatMoney(hourlyWage)}.`,
        type: 'success',
        icon: 'goals.promotion',
      });
    });

    on(EVENTS.CAREER_FIRED, ({ job }) => {
      this.push({
        title: 'Gekündigt',
        message: `${job?.employerName ?? 'Dein Arbeitgeber'} hat das Arbeitsverhältnis beendet.`,
        type: 'danger',
        icon: 'nav.career',
      });
    });

    on(EVENTS.CAREER_SHIFT_MISSED, ({ warnings, maxWarnings, missedDay }) => {
      if (missedDay === undefined && warnings === undefined) return;
      this.push({
        title: 'Abmahnung',
        message:
          warnings !== undefined && maxWarnings !== undefined
            ? `Du hast eine Schicht versäumt. Verwarnung ${warnings} von ${maxWarnings}.`
            : 'Du hast eine Schicht versäumt.',
        type: 'warning',
        icon: 'ui.warning',
      });
    });

    on(EVENTS.FINANCE_BILLS_PAID, ({ total, covered }) => {
      this.push({
        title: covered ? 'Miete bezahlt' : 'Miete nicht gedeckt',
        message: covered
          ? `${formatMoney(total)} für Miete und Nebenkosten wurden abgebucht.`
          : `${formatMoney(total)} konnten nicht gedeckt werden. Es fällt eine Mahngebühr an.`,
        type: covered ? 'info' : 'danger',
        icon: 'nav.housing',
      });
    });

    on(EVENTS.CAREER_MODEL_CHANGED, ({ label, weeklyHours, weeklyWage }) => {
      this.push({
        title: `Arbeitszeitmodell: ${label}`,
        message: `Ab sofort ${weeklyHours} Std./Woche - rechnerisch ${formatMoney(weeklyWage)} pro Woche.`,
        type: 'info',
        icon: 'ui.clock',
      });
    });

    on(EVENTS.CAREER_PROBATION_PASSED, ({ title }) => {
      this.push({
        title: 'Probezeit bestanden',
        message: `Dein Arbeitsverhältnis als ${title} ist jetzt unbefristet.`,
        type: 'success',
        icon: 'education.certificate',
      });
    });

    on(EVENTS.CAREER_PROBATION_EXTENDED, ({ requiredShifts }) => {
      this.push({
        title: 'Probezeit verlängert',
        message: `Deine Leistung reicht noch nicht. Die Probezeit läuft bis Schicht ${requiredShifts}.`,
        type: 'warning',
        icon: 'ui.warning',
      });
    });

    on(EVENTS.CAREER_PROBATION_FAILED, ({ job }) => {
      this.push({
        title: 'Probezeit nicht bestanden',
        message: `${job?.employerName ?? 'Dein Arbeitgeber'} beendet das Arbeitsverhältnis in der Probezeit.`,
        type: 'danger',
        icon: 'ui.warning',
      });
    });

    on(EVENTS.CAREER_REFERENCE_ISSUED, ({ reference }) => {
      this.push({
        title: 'Arbeitszeugnis erhalten',
        message: `${reference.employerName} bewertet deine Arbeit mit „${reference.gradeLabel}".`,
        type: 'info',
        icon: 'education.certificate',
      });
    });

    on(EVENTS.CAREER_INTERVIEW_FINISHED, ({ employerName, success, score }) => {
      this.push({
        title: success ? 'Gespräch überzeugt' : 'Gespräch nicht überzeugt',
        message: success
          ? `${employerName} hat dich überzeugt (Gesprächswert ${score}).`
          : `${employerName} entscheidet sich gegen dich (Gesprächswert ${score}).`,
        type: success ? 'success' : 'warning',
        icon: 'events.interview',
      });
    });

    // ------------------------------------------------------------- education

    on(EVENTS.EDUCATION_ENROLLED, ({ programme, upfront }) => {
      this.push({
        title: 'Eingeschrieben',
        message:
          upfront > 0
            ? `${programme.name} bei ${programme.provider} - erste Zahlung ${formatMoney(upfront)}.`
            : `${programme.name} bei ${programme.provider} - bezahlt wird pro Modul.`,
        type: 'success',
        icon: programme.icon,
      });
    });

    on(EVENTS.EDUCATION_EXAM_TAKEN, ({ programme, passed, score }) => {
      if (passed) return; // the graduation notification is more informative
      this.push({
        title: 'Prüfung nicht bestanden',
        message: `${programme.name}: ${score} von 100 Punkten. Du kannst es erneut versuchen.`,
        type: 'warning',
        icon: 'education.exam',
      });
    });

    on(EVENTS.EDUCATION_GRADUATED, ({ qualification }) => {
      this.push({
        title: 'Abschluss erworben',
        message: `${qualification.label} - Note „${qualification.gradeLabel}" (${qualification.score} Punkte).`,
        type: 'success',
        icon: 'education.certificate',
      });
    });

    on(EVENTS.EDUCATION_DROPPED, ({ programme, refund }) => {
      this.push({
        title: 'Ausbildung abgebrochen',
        message: `${programme?.name ?? 'Dein Bildungsangebot'} wurde beendet. Erstattung: ${formatMoney(refund)}.`,
        type: 'warning',
        icon: 'nav.education',
      });
    });

    on(EVENTS.EDUCATION_FEE_PAID, ({ amount, kind, covered }) => {
      if (kind !== 'instalment') return;
      this.push({
        title: covered === false ? 'Studienrate nicht gedeckt' : 'Studienrate abgebucht',
        message: `${formatMoney(amount)} Studiengebühren wurden fällig.`,
        type: covered === false ? 'danger' : 'info',
        icon: 'nav.education',
      });
    });

    on(EVENTS.SKILL_LEVEL_UP, ({ label, level }) => {
      this.push({
        title: 'Skill verbessert',
        message: `${label} hat Level ${level} erreicht.`,
        type: 'success',
        icon: 'nav.skills',
      });
    });

    on(EVENTS.RELATIONSHIP_MET, ({ npc }) => {
      this.push({
        title: 'Neue Bekanntschaft',
        message: `Du hast ${npc.firstName} ${npc.lastName} kennengelernt.`,
        type: 'success',
        icon: 'nav.social',
      });
    });

    on(EVENTS.RELATIONSHIP_STAGE_CHANGED, ({ npc, stageLabel, improved }) => {
      if (!npc) return;
      this.push({
        title: improved ? 'Beziehung vertieft' : 'Beziehung abgekühlt',
        message: `${npc.firstName} ${npc.lastName}: ${stageLabel}.`,
        type: improved ? 'success' : 'warning',
        icon: 'nav.social',
      });
    });

    on(EVENTS.HOUSING_CHANGED, ({ apartment, isStarter }) => {
      if (isStarter) return;
      this.push({
        title: 'Umzug abgeschlossen',
        message: `Du wohnst jetzt in: ${apartment.name}.`,
        type: 'success',
        icon: 'nav.housing',
      });
    });

    on(EVENTS.GOAL_COMPLETED, ({ goal }) => {
      this.push({
        title: 'Lebensziel erreicht',
        message: `${goal.title} - ${goal.reward?.message ?? ''}`.trim(),
        type: 'success',
        icon: 'nav.statistics',
      });
    });

    on(EVENTS.PLAYER_AGED, ({ age }) => {
      this.push({
        title: 'Geburtstag',
        message: `Du bist jetzt ${age} Jahre alt.`,
        type: 'info',
        icon: 'ui.calendar',
      });
    });

    on(EVENTS.FINANCE_PAYMENT_FAILED, ({ description, amount }) => {
      this._pushThrottled(
        'payment_failed',
        {
          title: 'Zahlung nicht möglich',
          message: `${description ?? 'Zahlung'} über ${formatMoney(amount)} konnte nicht gedeckt werden.`,
          type: 'danger',
          icon: 'ui.warning',
        },
        2,
      );
    });

    on(EVENTS.SAVE_WRITTEN, ({ auto }) => {
      if (!auto) {
        this.push({
          title: 'Spiel gespeichert',
          message: 'Dein Fortschritt wurde gesichert.',
          type: 'success',
          icon: 'ui.save',
        });
      }
    });

    on(EVENTS.SAVE_FAILED, ({ reason }) => {
      this.push({
        title: 'Speichern fehlgeschlagen',
        message: reason ?? 'Der Spielstand konnte nicht geschrieben werden.',
        type: 'danger',
        icon: 'ui.warning',
      });
    });
  }
}
