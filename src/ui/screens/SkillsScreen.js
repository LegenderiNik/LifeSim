/**
 * Skills screen - levels, XP progress and how to train each skill.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import { SKILL_MAX_LEVEL } from '../../config/balance.js';
import { ACTIVITIES } from '../../data/activities.js';
import { badge, button, card, icon, progressBar } from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatNumber } from '../../utils/format.js';

export class SkillsScreen extends Screen {
  static get id() {
    return 'skills';
  }

  static get title() {
    return 'Skills';
  }

  static get subtitle() {
    return 'Fähigkeiten, Level und Trainingsmöglichkeiten';
  }

  render() {
    this.nodes = { list: el('div', { className: 'skill-list' }) };
    return el('div', {
      className: 'screen screen--skills',
      children: [
        card({
          title: 'Fähigkeiten',
          subtitle: `Maximallevel ${SKILL_MAX_LEVEL}. XP-Bedarf steigt mit jedem Level.`,
          iconKey: 'nav.skills',
          children: [this.nodes.list],
        }),
      ],
    });
  }

  onMount() {
    this.refresh();
    this.subs.on(EVENTS.SKILL_XP_GAINED, () => this.refresh());
    this.subs.on(EVENTS.SKILL_LEVEL_UP, () => this.refresh());
  }

  refresh() {
    const skills = this.system('skills').getAll();
    replaceChildren(
      this.nodes.list,
      ...skills.map((skill) => {
        const trainers = ACTIVITIES.filter((activity) => (activity.skillXp?.[skill.id] ?? 0) > 0);
        return el('article', {
          className: 'skill-card',
          children: [
            el('div', {
              className: 'skill-card__icon',
              children: [icon(skill.icon, { size: 30 })],
            }),
            el('div', {
              className: 'skill-card__body',
              children: [
                el('div', {
                  className: 'skill-card__head',
                  children: [
                    el('strong', { className: 'skill-card__title', text: skill.label }),
                    badge(`Level ${skill.level}`, skill.maxed ? 'success' : 'info'),
                    badge(skill.category, 'neutral'),
                  ],
                }),
                el('p', { className: 'skill-card__description', text: skill.description }),
                progressBar({
                  value: skill.progress,
                  tone: 'accent',
                  height: 8,
                  label: `${skill.label} Fortschritt`,
                }),
                el('p', {
                  className: 'skill-card__xp',
                  text: skill.maxed
                    ? 'Maximales Level erreicht.'
                    : `${formatNumber(skill.xp)} / ${formatNumber(skill.xpForNext)} XP bis Level ${skill.level + 1}`,
                }),
                trainers.length
                  ? el('div', {
                      className: 'skill-card__trainers',
                      children: [
                        el('span', { className: 'muted', text: 'Trainieren mit:' }),
                        ...trainers.slice(0, 4).map((activity) =>
                          button({
                            label: activity.name,
                            variant: 'ghost',
                            size: 'sm',
                            iconKey: activity.icon,
                            onClick: () => this.ui.runAction(activity.id),
                          }),
                        ),
                      ],
                    })
                  : null,
              ],
            }),
          ],
        });
      }),
    );
  }
}
