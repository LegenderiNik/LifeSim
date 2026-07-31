/**
 * Full screen start experience: main menu and character creation.
 *
 * Shown whenever no character exists (fresh start) or the player returns to
 * the menu. It is the only place that may call `game.newGame()` /
 * `game.loadGame()`.
 */
import {
  APPEARANCE_LABELS,
  ACCESSORIES,
  AVATAR_BACKGROUNDS,
  CLOTHING_COLORS,
  CLOTHING_STYLES,
  EYE_COLORS,
  FACIAL_HAIR,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
  createRandomAppearance,
} from '../../assets/characters/appearance.js';
import { BACKGROUNDS, GENDER_OPTIONS } from '../../data/backgrounds.js';
import { DEFAULT_START_MONEY, START_AGE, START_MONEY_MAX, START_MONEY_MIN } from '../../config/balance.js';
import { GAME_VERSION } from '../../config/version.js';
import { AssetRegistry } from '../../assets/AssetRegistry.js';
import { el, replaceChildren, setText } from '../../utils/dom.js';
import { formatMoney } from '../../utils/format.js';
import { avatar, button, field, icon, textInput } from '../components/primitives.js';

/** Cyclable appearance option groups. */
const APPEARANCE_CONTROLS = [
  { key: 'hair', label: 'Frisur', values: HAIR_STYLES, labels: APPEARANCE_LABELS.hair },
  { key: 'hairColor', label: 'Haarfarbe', values: HAIR_COLORS.map((c) => c.id) },
  { key: 'skin', label: 'Hautton', values: SKIN_TONES.map((c) => c.id) },
  { key: 'eyes', label: 'Augenfarbe', values: EYE_COLORS.map((c) => c.id) },
  { key: 'clothing', label: 'Kleidung', values: CLOTHING_STYLES, labels: APPEARANCE_LABELS.clothing },
  { key: 'clothingColor', label: 'Kleidungsfarbe', values: CLOTHING_COLORS.map((c) => c.id) },
  { key: 'accessory', label: 'Accessoire', values: ACCESSORIES, labels: APPEARANCE_LABELS.accessory },
  { key: 'facialHair', label: 'Bart', values: FACIAL_HAIR, labels: APPEARANCE_LABELS.facialHair },
  { key: 'background', label: 'Hintergrund', values: AVATAR_BACKGROUNDS.map((c) => c.id) },
];

export class StartOverlay {
  /**
   * @param {object} context
   * @param {import('../../core/Game.js').Game} context.game
   * @param {import('../UIManager.js').UIManager} context.ui
   */
  constructor({ game, ui }) {
    this.game = game;
    this.ui = ui;
    this.root = el('div', { className: 'start-overlay', attrs: { hidden: true } });
    this.draft = null;
  }

  get isOpen() {
    return !this.root.hidden;
  }

  /** Show the main menu. */
  showMenu() {
    this.root.hidden = false;
    document.body.classList.add('has-overlay');
    replaceChildren(this.root, this._buildMenu());
  }

  /** Show the character creator. */
  showCreator() {
    this.root.hidden = false;
    document.body.classList.add('has-overlay');
    this.draft = {
      firstName: '',
      lastName: '',
      gender: 'diverse',
      backgroundId: BACKGROUNDS[0].id,
      startMoney: DEFAULT_START_MONEY,
      appearance: createRandomAppearance(this.game.state.rng, 'diverse'),
    };
    replaceChildren(this.root, this._buildCreator());
  }

  hide() {
    this.root.hidden = true;
    document.body.classList.remove('has-overlay');
    replaceChildren(this.root);
  }

  // ------------------------------------------------------------------ menu

  /** @private */
  _buildMenu() {
    const summary = this.game.saves.getSummary();
    const hasSave = this.game.saves.hasSave();

    const mark = el('div', { className: 'start-hero__mark' });
    mark.innerHTML = AssetRegistry.markup('branding.logo');

    const actions = el('div', { className: 'start-menu__actions' });

    if (hasSave && summary) {
      actions.append(
        el('button', {
          className: 'start-slot',
          attrs: { type: 'button' },
          children: [
            icon('ui.load', { size: 22, className: 'start-slot__icon' }),
            el('div', {
              className: 'start-slot__body',
              children: [
                el('strong', { text: 'Spiel fortsetzen' }),
                el('span', {
                  className: 'start-slot__meta',
                  text: `${summary.name || 'Unbenannt'} · ${summary.age ?? START_AGE} Jahre · ${summary.job ?? ''}`.trim(),
                }),
                el('span', { className: 'start-slot__meta', text: summary.dateLabel ?? '' }),
              ],
            }),
          ],
          on: { click: () => this._continueGame() },
        }),
      );
    }

    actions.append(
      el('button', {
        className: 'start-slot start-slot--primary',
        attrs: { type: 'button' },
        children: [
          icon('ui.sparkle', { size: 22, className: 'start-slot__icon' }),
          el('div', {
            className: 'start-slot__body',
            children: [
              el('strong', { text: 'Neues Leben beginnen' }),
              el('span', {
                className: 'start-slot__meta',
                text: hasSave
                  ? 'Achtung: Ein vorhandener Spielstand wird beim ersten Speichern überschrieben.'
                  : 'Erstelle deinen Charakter und starte mit 18 Jahren.',
              }),
            ],
          }),
        ],
        on: { click: () => this.showCreator() },
      }),
    );

    if (this.game.isRunning) {
      actions.append(
        button({
          label: 'Zurück ins Spiel',
          iconKey: 'ui.chevron_right',
          variant: 'ghost',
          fullWidth: true,
          onClick: () => this.ui.closeMainMenu(),
        }),
      );
    }

    if (hasSave) {
      actions.append(
        button({
          label: 'Spielstand löschen',
          iconKey: 'ui.trash',
          variant: 'ghost',
          fullWidth: true,
          onClick: () => this._deleteSave(),
        }),
      );
    }

    return el('div', {
      className: 'start-panel',
      children: [
        el('div', {
          className: 'start-hero',
          children: [
            mark,
            el('div', {
              children: [
                el('h1', { className: 'start-hero__title', text: 'Life Simulator' }),
                el('p', {
                  className: 'start-hero__subtitle',
                  text: 'Führe ein Leben: Arbeit, Geld, Gesundheit, Freundschaften und alles dazwischen.',
                }),
              ],
            }),
          ],
        }),
        actions,
        el('p', { className: 'start-panel__version', text: `Version ${GAME_VERSION}` }),
      ],
    });
  }

  /** @private */
  _continueGame() {
    const result = this.game.loadGame();
    if (!result.ok) {
      this.ui.toast({
        title: 'Laden fehlgeschlagen',
        message: result.reason,
        type: 'danger',
        icon: 'ui.warning',
      });
      return;
    }
    this.hide();
    this.ui.onGameReady();
  }

  /** @private */
  _deleteSave() {
    this.ui.confirm({
      title: 'Spielstand löschen?',
      message: 'Der gespeicherte Fortschritt wird unwiderruflich entfernt.',
      confirmLabel: 'Endgültig löschen',
      danger: true,
      onConfirm: () => {
        this.game.saves.deleteSave();
        this.showMenu();
      },
    });
  }

  // --------------------------------------------------------------- creator

  /** @private */
  _buildCreator() {
    const preview = el('div', { className: 'creator__preview' });
    const previewName = el('p', { className: 'creator__preview-name', text: 'Neue Person' });
    const previewMeta = el('p', {
      className: 'creator__preview-meta',
      text: `${START_AGE} Jahre · ${formatMoney(this.draft.startMoney, { short: true })} Startkapital`,
    });

    const renderPreview = () => {
      replaceChildren(
        preview,
        avatar(this.draft.appearance, { size: 168, title: 'Vorschau des Charakters' }),
      );
      const name = `${this.draft.firstName} ${this.draft.lastName}`.trim();
      setText(previewName, name || 'Neue Person');
      setText(
        previewMeta,
        `${START_AGE} Jahre · ${formatMoney(this.draft.startMoney, { short: true })} Startkapital`,
      );
    };
    renderPreview();

    // --- identity -------------------------------------------------------
    const firstName = textInput({
      placeholder: 'Vorname',
      onInput: (value) => {
        this.draft.firstName = value;
        renderPreview();
        validate();
      },
    });
    const lastName = textInput({
      placeholder: 'Nachname',
      onInput: (value) => {
        this.draft.lastName = value;
        renderPreview();
        validate();
      },
    });

    const genderGroup = el('div', { className: 'chip-row', attrs: { role: 'radiogroup', 'aria-label': 'Geschlecht' } });
    const genderButtons = new Map();
    for (const option of GENDER_OPTIONS) {
      const node = el('button', {
        className: ['chip', option.id === this.draft.gender ? 'is-active' : ''],
        attrs: { type: 'button', role: 'radio', 'aria-checked': String(option.id === this.draft.gender) },
        text: option.label,
        on: {
          click: () => {
            this.draft.gender = option.id;
            for (const [id, btn] of genderButtons) {
              btn.classList.toggle('is-active', id === option.id);
              btn.setAttribute('aria-checked', String(id === option.id));
            }
          },
        },
      });
      genderButtons.set(option.id, node);
      genderGroup.append(node);
    }

    // --- appearance -----------------------------------------------------
    const appearanceControls = el('div', { className: 'creator__appearance' });
    for (const control of APPEARANCE_CONTROLS) {
      const valueLabel = el('span', { className: 'cycler__value' });
      const updateLabel = () => {
        const current = this.draft.appearance[control.key];
        const text = control.labels
          ? control.labels[current] ?? String(current)
          : `${control.values.indexOf(current) + 1} / ${control.values.length}`;
        setText(valueLabel, text);
      };
      const step = (direction) => {
        const values = control.values;
        const index = values.indexOf(this.draft.appearance[control.key]);
        const next = (index + direction + values.length) % values.length;
        this.draft.appearance = { ...this.draft.appearance, [control.key]: values[next] };
        updateLabel();
        renderPreview();
      };
      updateLabel();

      appearanceControls.append(
        el('div', {
          className: 'cycler',
          children: [
            el('span', { className: 'cycler__label', text: control.label }),
            el('div', {
              className: 'cycler__controls',
              children: [
                el('button', {
                  className: 'cycler__btn',
                  attrs: { type: 'button', 'aria-label': `${control.label}: vorheriges` },
                  children: [icon('ui.chevron_right', { size: 14, className: 'is-flipped' })],
                  on: { click: () => step(-1) },
                }),
                valueLabel,
                el('button', {
                  className: 'cycler__btn',
                  attrs: { type: 'button', 'aria-label': `${control.label}: nächstes` },
                  children: [icon('ui.chevron_right', { size: 14 })],
                  on: { click: () => step(1) },
                }),
              ],
            }),
          ],
        }),
      );
    }

    // --- background -----------------------------------------------------
    const backgroundGrid = el('div', { className: 'creator__backgrounds' });
    const backgroundButtons = new Map();
    for (const background of BACKGROUNDS) {
      const node = el('button', {
        className: ['background-card', background.id === this.draft.backgroundId ? 'is-active' : ''],
        attrs: { type: 'button' },
        children: [
          icon(background.icon, { size: 22, className: 'background-card__icon' }),
          el('strong', { className: 'background-card__title', text: background.label }),
          el('p', { className: 'background-card__text', text: background.description }),
          el('p', {
            className: 'background-card__bonus',
            text: this._describeBackground(background),
          }),
        ],
        on: {
          click: () => {
            this.draft.backgroundId = background.id;
            for (const [id, btn] of backgroundButtons) btn.classList.toggle('is-active', id === background.id);
          },
        },
      });
      backgroundButtons.set(background.id, node);
      backgroundGrid.append(node);
    }

    // --- start money ----------------------------------------------------
    const moneyValue = el('output', {
      className: 'creator__money-value',
      text: formatMoney(this.draft.startMoney, { short: true }),
    });
    const moneySlider = el('input', {
      className: 'range',
      attrs: {
        type: 'range',
        min: String(START_MONEY_MIN),
        max: String(START_MONEY_MAX),
        step: '50',
        value: String(this.draft.startMoney),
        'aria-label': 'Startkapital',
      },
    });
    moneySlider.addEventListener('input', () => {
      this.draft.startMoney = Number(moneySlider.value);
      setText(moneyValue, formatMoney(this.draft.startMoney, { short: true }));
      renderPreview();
    });

    // --- actions --------------------------------------------------------
    const error = el('p', { className: 'creator__error', attrs: { hidden: true, role: 'alert' } });
    const startButton = button({
      label: 'Leben starten',
      variant: 'primary',
      iconKey: 'ui.play',
      disabled: true,
      onClick: () => this._startGame(error),
    });

    const validate = () => {
      const valid = this.draft.firstName.trim().length >= 2 && this.draft.lastName.trim().length >= 2;
      startButton.disabled = !valid;
      startButton.title = valid ? '' : 'Bitte Vor- und Nachnamen mit mindestens 2 Zeichen eingeben.';
    };
    validate();

    return el('div', {
      className: 'creator',
      children: [
        el('div', {
          className: 'creator__left',
          children: [
            preview,
            previewName,
            previewMeta,
            button({
              label: 'Zufälliges Aussehen',
              iconKey: 'ui.refresh',
              variant: 'ghost',
              size: 'sm',
              onClick: () => {
                this.draft.appearance = createRandomAppearance(this.game.state.rng, this.draft.gender);
                replaceChildren(this.root, this._buildCreatorWithDraft());
              },
            }),
          ],
        }),
        el('div', {
          className: 'creator__right',
          children: [
            el('header', {
              className: 'creator__header',
              children: [
                el('h1', { className: 'creator__title', text: 'Charakter erstellen' }),
                el('p', {
                  className: 'creator__subtitle',
                  text: 'Du startest mit 18 Jahren in einem WG-Zimmer. Alles Weitere entscheidest du.',
                }),
              ],
            }),
            el('div', {
              className: 'creator__grid',
              children: [
                field({ label: 'Vorname', control: firstName, id: 'creator-first-name' }),
                field({ label: 'Nachname', control: lastName, id: 'creator-last-name' }),
              ],
            }),
            field({ label: 'Geschlecht', control: genderGroup }),
            el('div', {
              className: 'creator__section',
              children: [
                el('h2', { className: 'creator__section-title', text: 'Aussehen' }),
                appearanceControls,
              ],
            }),
            el('div', {
              className: 'creator__section',
              children: [
                el('h2', { className: 'creator__section-title', text: 'Hintergrund' }),
                backgroundGrid,
              ],
            }),
            el('div', {
              className: 'creator__section',
              children: [
                el('h2', { className: 'creator__section-title', text: 'Startkapital' }),
                el('div', { className: 'creator__money', children: [moneySlider, moneyValue] }),
                el('p', {
                  className: 'creator__hint',
                  text: 'Weniger Startkapital macht die ersten Wochen deutlich anspruchsvoller.',
                }),
              ],
            }),
            error,
            el('div', {
              className: 'creator__footer',
              children: [
                button({ label: 'Zurück', variant: 'ghost', onClick: () => this.showMenu() }),
                startButton,
              ],
            }),
          ],
        }),
      ],
    });
  }

  /**
   * Rebuild the creator keeping the current draft (used after randomising).
   * @private
   */
  _buildCreatorWithDraft() {
    const draft = this.draft;
    const node = this._buildCreator();
    this.draft = draft;
    // Restore text inputs that were rebuilt empty.
    const inputs = node.querySelectorAll('.input');
    if (inputs[0]) inputs[0].value = draft.firstName;
    if (inputs[1]) inputs[1].value = draft.lastName;
    const startButton = node.querySelector('.btn--primary');
    if (startButton) {
      startButton.disabled = !(draft.firstName.trim().length >= 2 && draft.lastName.trim().length >= 2);
    }
    return node;
  }

  /** @private */
  _describeBackground(background) {
    const parts = [];
    if (background.startMoneyBonus) {
      parts.push(`${background.startMoneyBonus > 0 ? '+' : '−'}${formatMoney(Math.abs(background.startMoneyBonus), { short: true })}`);
    }
    for (const [skillId, xp] of Object.entries(background.startSkillXp ?? {})) {
      parts.push(`+${xp} XP ${skillId}`);
    }
    if (background.startFitness) parts.push(`+${background.startFitness} Fitness`);
    return parts.join(' · ');
  }

  /** @private */
  _startGame(errorNode) {
    const result = this.game.newGame({
      firstName: this.draft.firstName,
      lastName: this.draft.lastName,
      gender: this.draft.gender,
      backgroundId: this.draft.backgroundId,
      appearance: this.draft.appearance,
      startMoney: this.draft.startMoney,
    });

    if (!result.ok) {
      errorNode.hidden = false;
      setText(errorNode, result.reason);
      return;
    }
    this.hide();
    this.ui.onGameReady();
  }
}
