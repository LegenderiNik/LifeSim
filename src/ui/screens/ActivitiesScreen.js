/**
 * Activities screen - the complete action catalogue grouped by category.
 */
import { Screen } from '../Screen.js';
import { ACTIVITY_CATEGORIES } from '../../data/activities.js';
import { ActionList } from '../components/ActionList.js';
import { card, segmented } from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';

export class ActivitiesScreen extends Screen {
  static get id() {
    return 'activities';
  }

  static get title() {
    return 'Aktivitäten';
  }

  static get subtitle() {
    return 'Alles, was du mit deiner Zeit anfangen kannst';
  }

  render() {
    this.activeCategory = 'all';
    this.listHost = el('div', { className: 'activities__list' });

    const filter = segmented({
      ariaLabel: 'Kategorie',
      value: this.activeCategory,
      options: [
        { value: 'all', label: 'Alle' },
        ...ACTIVITY_CATEGORIES.map((category) => ({
          value: category.id,
          label: category.label,
          iconKey: category.icon,
        })),
      ],
      onChange: (value) => this.setCategory(value),
    });
    this.filterHost = el('div', { className: 'activities__filter', children: [filter] });

    return el('div', {
      className: 'screen screen--activities',
      children: [
        card({
          title: 'Aktivitätenkatalog',
          subtitle: 'Gesperrte Aktivitäten zeigen dir, was ihnen fehlt.',
          iconKey: 'nav.activities',
          children: [this.filterHost, this.listHost],
        }),
      ],
    });
  }

  onMount() {
    this.renderList();
  }

  onUnmount() {
    this.actionList?.dispose();
  }

  /** @param {string} categoryId */
  setCategory(categoryId) {
    this.activeCategory = categoryId;
    replaceChildren(
      this.filterHost,
      segmented({
        ariaLabel: 'Kategorie',
        value: this.activeCategory,
        options: [
          { value: 'all', label: 'Alle' },
          ...ACTIVITY_CATEGORIES.map((category) => ({
            value: category.id,
            label: category.label,
            iconKey: category.icon,
          })),
        ],
        onChange: (value) => this.setCategory(value),
      }),
    );
    this.renderList();
  }

  renderList() {
    this.actionList?.dispose();
    this.actionList = new ActionList(
      { game: this.game, bus: this.bus, ui: this.ui },
      {
        categories: this.activeCategory === 'all' ? null : [this.activeCategory],
        hideUnavailable: false,
      },
    );
    replaceChildren(this.listHost, this.actionList.root);
  }
}
