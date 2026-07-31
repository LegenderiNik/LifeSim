/**
 * Finance screen - balance, budget, fixed costs and the transaction log.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import { OVERDRAFT_LIMIT } from '../../config/balance.js';
import {
  badge,
  card,
  definitionList,
  emptyState,
  statTile,
  table,
} from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatMoney } from '../../utils/format.js';

export class FinanceScreen extends Screen {
  static get id() {
    return 'finance';
  }

  static get title() {
    return 'Finanzen';
  }

  static get subtitle() {
    return 'Einnahmen, Ausgaben und dein Kontoverlauf';
  }

  render() {
    this.nodes = {
      tiles: el('div', { className: 'grid grid--tiles' }),
      fixed: el('div', { className: 'fixed-costs' }),
      months: el('div', { className: 'month-history' }),
      log: el('div', { className: 'transaction-log' }),
    };

    return el('div', {
      className: 'screen screen--finance',
      children: [
        this.nodes.tiles,
        el('div', {
          className: 'dashboard-columns',
          children: [
            el('div', {
              className: 'dashboard-columns__main',
              children: [
                card({
                  title: 'Kontobewegungen',
                  subtitle: 'Neueste zuerst',
                  iconKey: 'nav.finance',
                  children: [this.nodes.log],
                }),
              ],
            }),
            el('div', {
              className: 'dashboard-columns__side',
              children: [
                card({ title: 'Monatliche Fixkosten', iconKey: 'nav.housing', children: [this.nodes.fixed] }),
                card({ title: 'Monatsbilanzen', iconKey: 'nav.statistics', children: [this.nodes.months] }),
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
    this.subs.on(EVENTS.FINANCE_TRANSACTION, refresh);
    this.subs.on(EVENTS.MONTH_CHANGED, refresh);
    this.subs.on(EVENTS.HOUSING_CHANGED, refresh);
    this.subs.on(EVENTS.CAREER_JOB_STARTED, refresh);
  }

  refresh() {
    this.refreshTiles();
    this.refreshFixedCosts();
    this.refreshMonths();
    this.refreshLog();
  }

  refreshTiles() {
    const finance = this.system('finance');
    const month = finance.getCurrentMonth();
    const weekly = finance.getWeeklyIncome();
    const fixed = finance.getFixedCostTotal();

    replaceChildren(
      this.nodes.tiles,
      statTile({
        label: 'Kontostand',
        value: formatMoney(finance.balance),
        hint:
          finance.balance < 0
            ? `Dispolimit ${formatMoney(OVERDRAFT_LIMIT, { short: true })}`
            : 'Verfügbares Guthaben',
        iconKey: 'ui.money',
        tone: finance.balance < 0 ? 'danger' : 'success',
      }),
      statTile({
        label: 'Einnahmen (Monat)',
        value: formatMoney(month.income, { short: true }),
        hint: `Woche geplant: ${formatMoney(weekly, { short: true })}`,
        iconKey: 'ui.arrow_up',
        tone: 'info',
      }),
      statTile({
        label: 'Ausgaben (Monat)',
        value: formatMoney(month.expenses, { short: true }),
        hint: `Fixkosten: ${formatMoney(fixed, { short: true })}`,
        iconKey: 'ui.arrow_down',
        tone: 'warning',
      }),
      statTile({
        label: 'Monatsbilanz',
        value: formatMoney(month.balance, { sign: true, short: true }),
        hint: month.balance >= 0 ? 'Du legst Geld zurück' : 'Du lebst über deinen Verhältnissen',
        iconKey: 'nav.statistics',
        tone: month.balance >= 0 ? 'success' : 'danger',
      }),
    );
  }

  refreshFixedCosts() {
    const finance = this.system('finance');
    const costs = finance.getFixedCosts();
    if (!costs.length) {
      replaceChildren(
        this.nodes.fixed,
        emptyState({ title: 'Keine Fixkosten', message: 'Du hast aktuell keine Wohnung.', iconKey: 'nav.housing' }),
      );
      return;
    }
    replaceChildren(
      this.nodes.fixed,
      definitionList([
        ...costs.map((cost) => ({ label: cost.label, value: formatMoney(cost.amount) })),
        { label: 'Summe', value: formatMoney(finance.getFixedCostTotal()), tone: 'strong' },
      ]),
    );
  }

  refreshMonths() {
    const history = this.system('finance').getMonthlyHistory(8);
    if (!history.length) {
      replaceChildren(
        this.nodes.months,
        emptyState({
          title: 'Noch kein abgeschlossener Monat',
          message: 'Am Monatsersten wird abgerechnet.',
          iconKey: 'ui.calendar',
        }),
      );
      return;
    }
    replaceChildren(
      this.nodes.months,
      table({
        head: ['Monat', 'Ein', 'Aus', 'Bilanz'],
        rows: history.map((entry) => [
          entry.label,
          formatMoney(entry.income, { short: true }),
          formatMoney(entry.expenses, { short: true }),
          badge(formatMoney(entry.balance, { sign: true, short: true }), entry.balance >= 0 ? 'success' : 'danger'),
        ]),
      }),
    );
  }

  refreshLog() {
    const transactions = this.system('finance').getTransactions(40);
    if (!transactions.length) {
      replaceChildren(
        this.nodes.log,
        emptyState({ title: 'Noch keine Buchungen', iconKey: 'nav.finance' }),
      );
      return;
    }
    replaceChildren(
      this.nodes.log,
      table({
        head: ['Datum', 'Beschreibung', 'Kategorie', 'Betrag', 'Kontostand'],
        rows: transactions.map((tx) => [
          tx.dateLabel,
          tx.description,
          badge(tx.categoryLabel, tx.type === 'income' ? 'success' : 'neutral'),
          el('span', {
            className: tx.type === 'income' ? 'amount amount--in' : 'amount amount--out',
            text: formatMoney(tx.amount, { sign: true }),
          }),
          formatMoney(tx.balanceAfter),
        ]),
      }),
    );
  }
}
