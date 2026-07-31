/**
 * Character screen - identity, needs, body values and personality.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import { NeedsPanel } from '../components/NeedsPanel.js';
import {
  avatar,
  badge,
  button,
  card,
  definitionList,
  emptyState,
  grid,
  icon,
  progressBar,
  statTile,
} from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatNumber } from '../../utils/format.js';
import { getBackground } from '../../data/backgrounds.js';
import { APPEARANCE_LABELS } from '../../assets/characters/appearance.js';

const PERSONALITY_LABELS = {
  discipline: 'Disziplin',
  charisma: 'Charisma',
  intellect: 'Intellekt',
  resilience: 'Belastbarkeit',
};

export class CharacterScreen extends Screen {
  static get id() {
    return 'character';
  }

  static get title() {
    return 'Charakter';
  }

  static get subtitle() {
    return 'Wer du bist und wie es dir geht';
  }

  render() {
    this.needsPanel = new NeedsPanel({ game: this.game, bus: this.bus });
    this.nodes = {
      profile: el('div', { className: 'profile' }),
      body: el('div', { className: 'grid grid--tiles' }),
      personality: el('div', { className: 'personality' }),
      qualifications: el('div', { className: 'character-quals' }),
    };

    return el('div', {
      className: 'screen screen--character',
      children: [
        card({ title: 'Profil', iconKey: 'nav.character', children: [this.nodes.profile] }),
        el('div', {
          className: 'dashboard-columns',
          children: [
            el('div', {
              className: 'dashboard-columns__main',
              children: [
                card({ title: 'Bedürfnisse', iconKey: 'needs.health', children: [this.needsPanel.root] }),
                card({ title: 'Körperwerte', iconKey: 'skills.fitness', children: [this.nodes.body] }),
              ],
            }),
            el('div', {
              className: 'dashboard-columns__side',
              children: [
                card({
                  title: 'Abschlüsse',
                  iconKey: 'education.certificate',
                  subtitle: 'Formale Qualifikationen im Lebenslauf',
                  children: [this.nodes.qualifications],
                }),
                card({
                  title: 'Persönlichkeit',
                  iconKey: 'ui.sparkle',
                  subtitle: 'Aus deinem Hintergrund abgeleitet',
                  children: [this.nodes.personality],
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
    this.subs.on(EVENTS.PLAYER_AGED, () => this.refresh());
    this.subs.on(EVENTS.PLAYER_NEED_CHANGED, () => this.refreshBody());
    this.subs.on(EVENTS.DAY_CHANGED, () => this.refreshBody());
    this.subs.on(EVENTS.CAREER_JOB_STARTED, () => this.refreshProfile());
    this.subs.on(EVENTS.CAREER_JOB_ENDED, () => this.refreshProfile());
  }

  onUnmount() {
    this.needsPanel.dispose();
  }

  refresh() {
    this.refreshProfile();
    this.refreshBody();
    this.refreshPersonality();
    this.refreshQualifications();
  }

  refreshQualifications() {
    const qualifications = this.system('education').getQualifications();
    if (qualifications.length === 0) {
      replaceChildren(
        this.nodes.qualifications,
        emptyState({
          title: 'Noch kein Abschluss',
          message: 'Im Bildungs-Screen findest du Kurse, Weiterbildungen und Studiengänge.',
          iconKey: 'nav.education',
          action: button({
            label: 'Zur Bildung',
            variant: 'primary',
            size: 'sm',
            iconKey: 'nav.education',
            onClick: () => this.ui.navigate('education'),
          }),
        }),
      );
      return;
    }

    replaceChildren(
      this.nodes.qualifications,
      el('ul', {
        className: 'character-quals__list',
        children: qualifications.map((entry) =>
          el('li', {
            className: 'character-quals__item',
            children: [
              icon(entry.icon ?? 'education.certificate', { size: 28 }),
              el('div', {
                children: [
                  el('strong', { text: entry.label }),
                  el('span', {
                    className: 'character-quals__meta',
                    text: `Note „${entry.gradeLabel}" · ${entry.dateLabel || `Tag ${entry.awardedDay}`}`,
                  }),
                ],
              }),
            ],
          }),
        ),
      }),
    );
  }

  refreshProfile() {
    const player = this.system('player');
    const career = this.system('career');
    const housing = this.system('housing');
    const state = this.game.state;
    const background = getBackground(state.player.background);
    const look = state.player.appearance ?? {};

    replaceChildren(
      this.nodes.profile,
      el('div', {
        className: 'profile__avatar',
        children: [avatar(look, { size: 160, title: player.fullName })],
      }),
      el('div', {
        className: 'profile__details',
        children: [
          el('h2', { className: 'profile__name', text: player.fullName }),
          el('div', {
            className: 'profile__badges',
            children: [
              badge(`${player.age} Jahre`, 'info', { iconKey: 'ui.calendar' }),
              badge(player.getLifeStage(), 'accent'),
              background ? badge(background.label, 'neutral', { iconKey: background.icon }) : null,
            ],
          }),
          definitionList([
            { label: 'Beruf', value: career.getJobTitle() },
            {
              label: 'Arbeitgeber',
              value: career.jobDefinition?.employerName ?? 'Kein Arbeitsverhältnis',
            },
            { label: 'Wohnsituation', value: housing.current?.name ?? 'Ohne Wohnung' },
            { label: 'Geburtstag in', value: `${formatNumber(player.getDaysUntilBirthday())} Tagen` },
            { label: 'Frisur', value: APPEARANCE_LABELS.hair[look.hair] ?? '—' },
            { label: 'Kleidungsstil', value: APPEARANCE_LABELS.clothing[look.clothing] ?? '—' },
          ]),
        ],
      }),
    );
  }

  refreshBody() {
    const needs = this.system('needs');
    replaceChildren(
      this.nodes.body,
      statTile({
        label: 'Fitness',
        value: `${Math.round(needs.fitness)} / 100`,
        hint: 'Steigt durch Training, sinkt langsam ohne Bewegung',
        iconKey: 'skills.fitness',
        tone: needs.fitness > 60 ? 'success' : needs.fitness > 30 ? 'warning' : 'danger',
      }),
      statTile({
        label: 'Ernährung',
        value: `${Math.round(needs.nutrition)} / 100`,
        hint: 'Gesunde Mahlzeiten heben den Wert dauerhaft',
        iconKey: 'categories.food',
        tone: needs.nutrition > 60 ? 'success' : needs.nutrition > 30 ? 'warning' : 'danger',
      }),
      statTile({
        label: 'Wohlbefinden',
        value: `${Math.round(needs.wellbeing)} / 100`,
        hint: 'Gesamtindex aus allen Bedürfnissen',
        iconKey: 'needs.mood',
        tone: needs.wellbeing > 65 ? 'success' : needs.wellbeing > 40 ? 'warning' : 'danger',
      }),
    );
  }

  refreshPersonality() {
    const personality = this.game.state.player.personality ?? {};
    replaceChildren(
      this.nodes.personality,
      ...Object.entries(PERSONALITY_LABELS).map(([key, label]) =>
        el('div', {
          className: 'personality__row',
          children: [
            el('div', {
              className: 'personality__head',
              children: [
                el('span', { text: label }),
                el('strong', { text: String(Math.round(personality[key] ?? 50)) }),
              ],
            }),
            progressBar({ value: personality[key] ?? 50, tone: 'accent', height: 6, label }),
          ],
        }),
      ),
    );
  }
}
