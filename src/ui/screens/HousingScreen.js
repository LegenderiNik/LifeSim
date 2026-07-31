/**
 * Housing screen - current home and the apartment market.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import {
  badge,
  button,
  card,
  definitionList,
  icon,
  illustration,
  progressBar,
  statTile,
} from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatMoney } from '../../utils/format.js';

export class HousingScreen extends Screen {
  static get id() {
    return 'housing';
  }

  static get title() {
    return 'Wohnen';
  }

  static get subtitle() {
    return 'Deine Wohnsituation und verfügbare Angebote';
  }

  render() {
    this.nodes = {
      current: el('div', { className: 'housing-current' }),
      offers: el('div', { className: 'housing-offers' }),
    };

    return el('div', {
      className: 'screen screen--housing',
      children: [
        card({ title: 'Deine Wohnung', iconKey: 'nav.housing', children: [this.nodes.current] }),
        card({
          title: 'Wohnungsangebote',
          subtitle: 'Beim Einzug werden Kaution und erste Miete fällig.',
          iconKey: 'events.rent',
          children: [this.nodes.offers],
        }),
      ],
    });
  }

  onMount() {
    this.refresh();
    const refresh = () => this.refresh();
    this.subs.on(EVENTS.HOUSING_CHANGED, refresh);
    this.subs.on(EVENTS.HOUSING_RENT_CHANGED, refresh);
    this.subs.on(EVENTS.PLAYER_MONEY_CHANGED, () => this.refreshOffers());
    this.subs.on(EVENTS.CAREER_JOB_STARTED, refresh);
    this.subs.on(EVENTS.CAREER_JOB_ENDED, refresh);
    this.subs.on(EVENTS.INVENTORY_ITEM_ADDED, refresh);
  }

  refresh() {
    this.refreshCurrent();
    this.refreshOffers();
  }

  refreshCurrent() {
    const housing = this.system('housing');
    const apartment = housing.current;

    if (!apartment) {
      replaceChildren(
        this.nodes.current,
        el('p', { className: 'muted', text: 'Du hast aktuell keine Wohnung.' }),
      );
      return;
    }

    replaceChildren(
      this.nodes.current,
      el('div', {
        className: 'housing-current__visual',
        children: [illustration(apartment.illustration, { title: apartment.name })],
      }),
      el('div', {
        className: 'housing-current__details',
        children: [
          el('h3', { className: 'housing-current__title', text: apartment.name }),
          el('div', {
            className: 'housing-current__badges',
            children: [
              badge(apartment.type, 'info'),
              badge(apartment.district, 'neutral'),
              badge(`${apartment.sizeSqm} m²`, 'neutral'),
            ],
          }),
          el('p', { className: 'housing-current__description', text: apartment.description }),
          definitionList([
            { label: 'Kaltmiete', value: formatMoney(housing.getRent()) },
            { label: 'Nebenkosten', value: formatMoney(housing.getUtilities()) },
            { label: 'Gesamt / Monat', value: formatMoney(housing.getMonthlyCost()) },
            { label: 'Hinterlegte Kaution', value: formatMoney(this.game.state.housing.depositPaid) },
          ]),
          el('div', {
            className: 'housing-current__comfort',
            children: [
              el('div', {
                className: 'housing-current__comfort-head',
                children: [
                  el('span', { text: 'Wohnkomfort (inkl. Einrichtung)' }),
                  el('strong', { text: `${Math.round(housing.getComfort())} / 100` }),
                ],
              }),
              progressBar({ value: housing.getComfort(), tone: 'accent', height: 8, label: 'Komfort' }),
              el('p', {
                className: 'muted',
                text: `Schlafqualität: ×${housing.getSleepQualityFactor().toFixed(2).replace('.', ',')}`,
              }),
            ],
          }),
          el('ul', {
            className: 'feature-list',
            children: apartment.features.map((feature) =>
              el('li', { children: [icon('ui.check', { size: 14 }), el('span', { text: feature })] }),
            ),
          }),
        ],
      }),
    );
  }

  refreshOffers() {
    const housing = this.system('housing');
    const offers = housing.listOffers();

    replaceChildren(
      this.nodes.offers,
      ...offers.map((offer) =>
        el('article', {
          className: ['apartment-card', offer.isCurrent ? 'is-current' : '', offer.available ? '' : 'is-blocked'],
          children: [
            illustration(offer.illustration, { className: 'apartment-card__visual', title: offer.name }),
            el('div', {
              className: 'apartment-card__body',
              children: [
                el('div', {
                  className: 'apartment-card__head',
                  children: [
                    el('strong', { className: 'apartment-card__title', text: offer.name }),
                    offer.isCurrent ? badge('Aktuell', 'success') : badge(offer.type, 'neutral'),
                  ],
                }),
                el('p', { className: 'apartment-card__district', text: `${offer.district} · ${offer.districtQuality}` }),
                el('p', { className: 'apartment-card__description', text: offer.description }),
                el('div', {
                  className: 'apartment-card__facts',
                  children: [
                    el('span', { text: `${formatMoney(offer.rent, { short: true })} Miete` }),
                    el('span', { text: `${formatMoney(offer.utilities, { short: true })} Nebenkosten` }),
                    el('span', { text: `${offer.sizeSqm} m² · ${offer.rooms} Zimmer` }),
                    el('span', { text: `Komfort ${offer.comfort}` }),
                  ],
                }),
                offer.isCurrent
                  ? null
                  : el('p', {
                      className: 'apartment-card__cost',
                      text: `Einzugskosten: ${formatMoney(offer.cost.total)} (Kaution ${formatMoney(offer.cost.deposit, { short: true })} + erste Miete ${formatMoney(offer.cost.firstRent, { short: true })}${offer.cost.refund > 0 ? ` − Rückzahlung ${formatMoney(offer.cost.refund, { short: true })}` : ''})`,
                    }),
                offer.available || offer.isCurrent
                  ? null
                  : el('p', { className: 'apartment-card__blocked', text: offer.blockedReason ?? '' }),
              ],
            }),
            el('div', {
              className: 'apartment-card__cta',
              children: [
                offer.isCurrent
                  ? badge('Hier wohnst du', 'success', { iconKey: 'ui.check' })
                  : button({
                      label: 'Einziehen',
                      variant: 'primary',
                      size: 'sm',
                      disabled: !offer.available,
                      title: offer.available ? '' : offer.blockedReason ?? '',
                      onClick: () =>
                        this.ui.confirm({
                          title: `Nach ${offer.name} ziehen?`,
                          message: `Der Umzug kostet ${formatMoney(offer.cost.total)} und dauert etwa vier Stunden.`,
                          confirmLabel: 'Umziehen',
                          onConfirm: () => {
                            const result = housing.moveIn(offer.id);
                            if (!result.ok) {
                              this.ui.toast({
                                title: 'Umzug nicht möglich',
                                message: result.reason,
                                type: 'warning',
                              });
                            }
                          },
                        }),
                    }),
              ],
            }),
          ],
        }),
      ),
    );
  }
}
