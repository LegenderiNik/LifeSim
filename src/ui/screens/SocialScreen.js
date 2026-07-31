/**
 * Social screen - known people, relationship levels and interactions.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import {
  badge,
  button,
  card,
  emptyState,
  icon,
  npcAvatar,
  progressBar,
  statTile,
} from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatNumber } from '../../utils/format.js';
import { NPCS } from '../../data/npcs.js';

export class SocialScreen extends Screen {
  static get id() {
    return 'social';
  }

  static get title() {
    return 'Soziales';
  }

  static get subtitle() {
    return 'Dein Umfeld und deine Beziehungen';
  }

  render() {
    this.nodes = {
      tiles: el('div', { className: 'grid grid--tiles' }),
      list: el('div', { className: 'npc-list' }),
      hint: el('div', { className: 'social-hint' }),
    };

    return el('div', {
      className: 'screen screen--social',
      children: [
        this.nodes.tiles,
        card({
          title: 'Kontakte',
          subtitle: 'Beziehungen kühlen ab, wenn du dich nicht meldest.',
          iconKey: 'nav.social',
          actions: [
            button({
              label: 'Leute kennenlernen',
              variant: 'primary',
              size: 'sm',
              iconKey: 'actions.meet',
              onClick: () => this.ui.runAction('meet_people'),
            }),
          ],
          children: [this.nodes.list, this.nodes.hint],
        }),
      ],
    });
  }

  onMount() {
    this.refresh();
    const refresh = () => this.refresh();
    this.subs.on(EVENTS.RELATIONSHIP_CHANGED, refresh);
    this.subs.on(EVENTS.RELATIONSHIP_MET, refresh);
    this.subs.on(EVENTS.RELATIONSHIP_STAGE_CHANGED, refresh);
    this.subs.on(EVENTS.DAY_CHANGED, refresh);
    this.subs.on(EVENTS.ACTION_COMPLETED, refresh);
  }

  refresh() {
    const relationships = this.system('relationships');
    const known = relationships.list();

    replaceChildren(
      this.nodes.tiles,
      statTile({
        label: 'Bekannte Personen',
        value: `${known.length} / ${NPCS.length}`,
        hint: 'Im Café und im Studio triffst du neue Leute',
        iconKey: 'nav.social',
        tone: 'info',
      }),
      statTile({
        label: 'Freundschaften',
        value: String(relationships.countAtStage('friend')),
        hint: 'Ab Beziehungswert 50',
        iconKey: 'actions.friends',
        tone: 'success',
      }),
      statTile({
        label: 'Soziale Aktivitäten',
        value: formatNumber(this.system('statistics').get('socialInteractions')),
        hint: 'Insgesamt unternommen',
        iconKey: 'skills.social',
        tone: 'neutral',
      }),
    );

    if (known.length === 0) {
      replaceChildren(
        this.nodes.list,
        emptyState({
          title: 'Du kennst noch niemanden',
          message: 'Nutze die Aktion "Leute kennenlernen", um Kontakte zu knüpfen.',
          iconKey: 'actions.meet',
          action: button({
            label: 'Leute kennenlernen',
            variant: 'primary',
            onClick: () => this.ui.runAction('meet_people'),
          }),
        }),
      );
      replaceChildren(this.nodes.hint);
      return;
    }

    replaceChildren(
      this.nodes.list,
      ...known.map((npc) =>
        el('article', {
          className: 'npc-card',
          children: [
            npcAvatar(npc, { size: 76 }),
            el('div', {
              className: 'npc-card__body',
              children: [
                el('div', {
                  className: 'npc-card__head',
                  children: [
                    el('strong', { className: 'npc-card__name', text: npc.fullName }),
                    badge(npc.stageLabel, this._toneForStage(npc.stage)),
                    badge(`${npc.age} Jahre`, 'neutral'),
                  ],
                }),
                el('p', { className: 'npc-card__occupation', text: npc.occupation }),
                el('p', { className: 'npc-card__bio', text: npc.bio }),
                progressBar({
                  value: npc.value,
                  tone: 'accent',
                  height: 7,
                  label: `Beziehung zu ${npc.fullName}`,
                }),
                el('p', {
                  className: 'npc-card__meta',
                  text: `Beziehungswert ${Math.round(npc.value)} / 100 · ${npc.interactions} gemeinsame Aktivitäten`,
                }),
              ],
            }),
            el('div', {
              className: 'npc-card__cta',
              children: [
                button({
                  label: 'Zeit verbringen',
                  variant: 'primary',
                  size: 'sm',
                  iconKey: 'actions.friends',
                  onClick: () => this.ui.runAction('hang_out', { npcId: npc.npcId }),
                }),
                button({
                  label: 'Anrufen',
                  variant: 'ghost',
                  size: 'sm',
                  iconKey: 'actions.phone',
                  onClick: () => this.ui.runAction('call_friend', { npcId: npc.npcId }),
                }),
              ],
            }),
          ],
        }),
      ),
    );

    const remaining = NPCS.length - known.length;
    replaceChildren(
      this.nodes.hint,
      remaining > 0
        ? el('p', {
            className: 'muted',
            children: [
              icon('ui.info', { size: 14 }),
              el('span', { text: ` Es gibt noch ${remaining} Person(en), die du kennenlernen kannst.` }),
            ],
          })
        : el('p', { className: 'muted', text: 'Du kennst inzwischen alle Menschen in deiner Stadt.' }),
    );
  }

  /** @private */
  _toneForStage(stage) {
    switch (stage) {
      case 'bestFriend':
      case 'goodFriend':
        return 'success';
      case 'friend':
        return 'info';
      case 'casual':
        return 'accent';
      default:
        return 'neutral';
    }
  }
}
