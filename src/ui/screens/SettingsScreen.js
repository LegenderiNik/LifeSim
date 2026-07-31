/**
 * Settings screen - preferences, save management and keyboard reference.
 */
import { Screen } from '../Screen.js';
import { TIME_SPEEDS } from '../../config/balance.js';
import { UI_SCALE_OPTIONS, NAV_ITEMS } from '../../config/gameConfig.js';
import { GAME_VERSION, SAVE_VERSION } from '../../config/version.js';
import { Storage } from '../../services/storage.js';
import {
  badge,
  button,
  card,
  definitionList,
  field,
  select,
  toggle,
} from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';

export class SettingsScreen extends Screen {
  static get id() {
    return 'settings';
  }

  static get title() {
    return 'Einstellungen';
  }

  static get subtitle() {
    return 'Spielverhalten, Darstellung und Spielstand';
  }

  render() {
    this.nodes = {
      preferences: el('div', { className: 'settings-list' }),
      save: el('div', { className: 'settings-save' }),
    };

    return el('div', {
      className: 'screen screen--settings',
      children: [
        el('div', {
          className: 'dashboard-columns',
          children: [
            el('div', {
              className: 'dashboard-columns__main',
              children: [
                card({ title: 'Einstellungen', iconKey: 'nav.settings', children: [this.nodes.preferences] }),
                card({ title: 'Spielstand', iconKey: 'ui.save', children: [this.nodes.save] }),
              ],
            }),
            el('div', {
              className: 'dashboard-columns__side',
              children: [
                card({
                  title: 'Tastatur',
                  iconKey: 'ui.info',
                  children: [
                    definitionList([
                      ...NAV_ITEMS.filter((item) => item.accessKey).map((item) => ({
                        label: `Taste ${item.accessKey}`,
                        value: item.label,
                      })),
                      { label: 'Leertaste', value: 'Zeit pausieren / fortsetzen' },
                      { label: 'Esc', value: 'Dialog schließen' },
                    ]),
                  ],
                }),
                card({
                  title: 'Über das Spiel',
                  iconKey: 'branding.logo',
                  children: [
                    definitionList([
                      { label: 'Version', value: GAME_VERSION },
                      { label: 'Save-Version', value: String(SAVE_VERSION) },
                      { label: 'Speicher verfügbar', value: Storage.available ? 'Ja' : 'Nein' },
                      { label: 'Assets', value: 'Ausschließlich projekteigene SVG-Grafiken' },
                    ]),
                  ],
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
  }

  refresh() {
    this.refreshPreferences();
    this.refreshSave();
  }

  refreshPreferences() {
    const settings = this.game.settings;

    replaceChildren(
      this.nodes.preferences,
      this._row(
        'Autospeichern',
        'Speichert automatisch bei Tageswechsel, Jobwechsel, Umzug und in Intervallen.',
        toggle({
          checked: settings.get('autosave'),
          label: 'Autospeichern',
          onChange: (value) => settings.set('autosave', value),
        }),
      ),
      this._row(
        'Animationen',
        'Deaktiviert Übergänge und Bewegungen im gesamten Interface.',
        toggle({
          checked: settings.get('animations'),
          label: 'Animationen',
          onChange: (value) => {
            settings.set('animations', value);
            this.ui.applySettings();
          },
        }),
      ),
      this._row(
        'UI-Skalierung',
        'Vergrößert oder verkleinert die gesamte Oberfläche.',
        select({
          value: settings.get('uiScale'),
          options: UI_SCALE_OPTIONS.map((value) => ({ value: String(value), label: `${value} %` })),
          onChange: (value) => {
            settings.set('uiScale', Number(value));
            this.ui.applySettings();
          },
        }),
      ),
      this._row(
        'Standardgeschwindigkeit',
        'Geschwindigkeit, mit der ein geladenes Spiel startet.',
        select({
          value: settings.get('defaultSpeed'),
          options: TIME_SPEEDS.filter((speed) => speed.id !== 'paused').map((speed) => ({
            value: speed.id,
            label: speed.label,
          })),
          onChange: (value) => settings.set('defaultSpeed', value),
        }),
      ),
      this._row(
        'Sicherheitsabfragen',
        'Fragt vor folgenreichen Aktionen wie Kündigung oder Umzug nach.',
        toggle({
          checked: settings.get('confirmRiskyActions'),
          label: 'Sicherheitsabfragen',
          onChange: (value) => settings.set('confirmRiskyActions', value),
        }),
      ),
      el('div', {
        className: 'settings-row settings-row--actions',
        children: [
          button({
            label: 'Auf Standard zurücksetzen',
            variant: 'ghost',
            onClick: () => {
              this.game.settings.reset();
              this.ui.applySettings();
              this.refresh();
            },
          }),
        ],
      }),
    );
  }

  refreshSave() {
    const summary = this.game.saves.getSummary();

    replaceChildren(
      this.nodes.save,
      summary
        ? definitionList([
            { label: 'Charakter', value: summary.name ?? '—' },
            { label: 'Alter', value: `${summary.age ?? '—'} Jahre` },
            { label: 'Beruf', value: summary.job ?? '—' },
            { label: 'Spielzeitpunkt', value: summary.dateLabel ?? '—' },
            {
              label: 'Zuletzt gespeichert',
              value: summary.savedAt ? new Date(summary.savedAt).toLocaleString('de-DE') : '—',
            },
            { label: 'Save-Version', value: String(summary.saveVersion ?? '—') },
          ])
        : el('p', { className: 'muted', text: 'Es existiert noch kein gespeicherter Spielstand.' }),
      el('div', {
        className: 'settings-row settings-row--actions',
        children: [
          button({
            label: 'Jetzt speichern',
            variant: 'primary',
            iconKey: 'ui.save',
            onClick: () => {
              this.ui.saveGame();
              this.refreshSave();
            },
          }),
          button({
            label: 'Spielstand laden',
            variant: 'secondary',
            iconKey: 'ui.load',
            disabled: !this.game.saves.hasSave(),
            onClick: () =>
              this.ui.confirm({
                title: 'Spielstand laden?',
                message: 'Nicht gespeicherter Fortschritt geht verloren.',
                confirmLabel: 'Laden',
                onConfirm: () => {
                  const result = this.game.loadGame();
                  if (!result.ok) {
                    this.ui.toast({ title: 'Laden fehlgeschlagen', message: result.reason, type: 'danger' });
                    return;
                  }
                  this.ui.onGameReady();
                },
              }),
          }),
          button({
            label: 'Spielstand löschen',
            variant: 'danger',
            iconKey: 'ui.trash',
            disabled: !this.game.saves.hasSave(),
            onClick: () =>
              this.ui.confirm({
                title: 'Spielstand löschen?',
                message: 'Der gespeicherte Fortschritt wird unwiderruflich entfernt.',
                confirmLabel: 'Endgültig löschen',
                danger: true,
                onConfirm: () => {
                  this.game.saves.deleteSave();
                  this.refreshSave();
                },
              }),
          }),
          button({
            label: 'Zum Hauptmenü',
            variant: 'ghost',
            onClick: () => this.ui.openMainMenu(),
          }),
        ],
      }),
    );
  }

  /** @private */
  _row(label, description, control) {
    return el('div', {
      className: 'settings-row',
      children: [
        el('div', {
          className: 'settings-row__text',
          children: [
            el('strong', { className: 'settings-row__label', text: label }),
            el('p', { className: 'settings-row__description', text: description }),
          ],
        }),
        el('div', { className: 'settings-row__control', children: [control] }),
      ],
    });
  }
}
