/**
 * Reusable UI primitives.
 *
 * Every screen composes its layout from these builders so the design system
 * stays consistent and a visual change happens in exactly one place.
 * All builders return detached DOM nodes and never touch the game state.
 */
import { AssetRegistry } from '../../assets/AssetRegistry.js';
import { AvatarFactory } from '../../assets/characters/AvatarFactory.js';
import { el, setSvg } from '../../utils/dom.js';
import { clamp } from '../../utils/math.js';

/* -------------------------------------------------------------------------- */
/* Atoms                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Inline SVG icon.
 * @param {string} key AssetRegistry key
 * @param {object} [options]
 */
export function icon(key, { size = 20, className = '', title = '' } = {}) {
  return AssetRegistry.icon(key, { size, className, title });
}

/**
 * Larger illustration (housing, branding).
 * @param {string} key
 */
export function illustration(key, { className = '', title = '' } = {}) {
  return AssetRegistry.illustration(key, { className, title });
}

/**
 * Character avatar.
 * @param {object} appearance
 * @param {object} [options]
 */
export function avatar(appearance, { size = 72, className = '', title = 'Charakter' } = {}) {
  const host = el('div', { className: ['avatar', className] });
  host.style.setProperty('--avatar-size', `${size}px`);
  setSvg(host, AvatarFactory.render(appearance, { size, title }));
  return host;
}

/**
 * NPC avatar.
 * @param {object} npc
 */
export function npcAvatar(npc, { size = 56, className = '' } = {}) {
  const host = el('div', { className: ['avatar', className] });
  host.style.setProperty('--avatar-size', `${size}px`);
  setSvg(host, AvatarFactory.renderNpc(npc, { size }));
  return host;
}

/**
 * Button.
 * @param {object} options
 * @param {string} options.label
 * @param {() => void} [options.onClick]
 * @param {'primary'|'secondary'|'ghost'|'danger'|'success'} [options.variant]
 * @param {string} [options.iconKey]
 * @param {boolean} [options.disabled]
 * @param {string} [options.title] tooltip, e.g. the reason a button is disabled
 * @param {'sm'|'md'|'lg'} [options.size]
 */
export function button({
  label,
  onClick,
  variant = 'secondary',
  iconKey = null,
  disabled = false,
  title = '',
  size = 'md',
  type = 'button',
  dataset = {},
  fullWidth = false,
} = {}) {
  const node = el('button', {
    className: ['btn', `btn--${variant}`, `btn--${size}`, fullWidth ? 'btn--block' : ''],
    attrs: { type, disabled: disabled || null, title: title || null },
    dataset,
  });
  if (iconKey) node.append(icon(iconKey, { size: size === 'sm' ? 16 : 18 }));
  node.append(el('span', { className: 'btn__label', text: label }));
  if (onClick) {
    node.addEventListener('click', (event) => {
      if (node.disabled) return;
      onClick(event);
    });
  }
  return node;
}

/**
 * Small status pill.
 * @param {string} label
 * @param {'neutral'|'info'|'success'|'warning'|'danger'|'accent'} [tone]
 */
export function badge(label, tone = 'neutral', { iconKey = null } = {}) {
  const node = el('span', { className: ['badge', `badge--${tone}`] });
  if (iconKey) node.append(icon(iconKey, { size: 14 }));
  node.append(el('span', { text: label }));
  return node;
}

/**
 * Horizontal progress bar.
 * @param {object} options
 * @param {number} options.value 0-100
 * @param {string} [options.tone] css variable name without leading dashes
 */
export function progressBar({ value, tone = 'primary', height = 8, label = '' } = {}) {
  const track = el('div', {
    className: ['progress', `progress--${tone}`],
    attrs: {
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': String(Math.round(clamp(value, 0, 100))),
      'aria-label': label || null,
    },
  });
  track.style.setProperty('--progress-height', `${height}px`);
  const fill = el('div', { className: 'progress__fill' });
  fill.style.width = `${clamp(value, 0, 100)}%`;
  track.append(fill);
  return track;
}

/* -------------------------------------------------------------------------- */
/* Containers                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Panel / card container.
 * @param {object} options
 */
export function card({
  title = '',
  subtitle = '',
  iconKey = null,
  actions = [],
  children = [],
  className = '',
  tone = '',
} = {}) {
  const node = el('section', { className: ['card', tone ? `card--${tone}` : '', className] });

  if (title || actions.length) {
    const header = el('header', { className: 'card__header' });
    const titleGroup = el('div', { className: 'card__titles' });
    if (iconKey) header.append(icon(iconKey, { size: 20, className: 'card__icon' }));
    if (title) titleGroup.append(el('h2', { className: 'card__title', text: title }));
    if (subtitle) titleGroup.append(el('p', { className: 'card__subtitle', text: subtitle }));
    header.append(titleGroup);
    if (actions.length) header.append(el('div', { className: 'card__actions', children: actions }));
    node.append(header);
  }

  node.append(el('div', { className: 'card__body', children }));
  return node;
}

/**
 * Key figure tile.
 * @param {object} options
 */
export function statTile({
  label,
  value,
  hint = '',
  iconKey = null,
  tone = 'neutral',
  onClick = null,
} = {}) {
  const children = [
    el('div', {
      className: 'stat-tile__head',
      children: [
        iconKey ? icon(iconKey, { size: 18, className: 'stat-tile__icon' }) : null,
        el('span', { className: 'stat-tile__label', text: label }),
      ],
    }),
    el('strong', { className: 'stat-tile__value', text: value }),
    hint ? el('span', { className: 'stat-tile__hint', text: hint }) : null,
  ];
  if (onClick) {
    const node = el('button', {
      className: ['stat-tile', `stat-tile--${tone}`, 'stat-tile--interactive'],
      attrs: { type: 'button' },
      children,
      on: { click: onClick },
    });
    return node;
  }
  return el('div', { className: ['stat-tile', `stat-tile--${tone}`], children });
}

/**
 * Definition list row used across detail panels.
 * @param {Array<{label: string, value: string|Node, tone?: string}>} rows
 */
export function definitionList(rows) {
  const list = el('dl', { className: 'definition-list' });
  for (const row of rows) {
    if (!row) continue;
    list.append(el('dt', { text: row.label }));
    const dd = el('dd', { className: row.tone ? `is-${row.tone}` : '' });
    if (row.value instanceof Node) dd.append(row.value);
    else dd.textContent = String(row.value);
    list.append(dd);
  }
  return list;
}

/**
 * Section heading inside a screen.
 */
export function sectionHeader(title, { subtitle = '', actions = [] } = {}) {
  return el('div', {
    className: 'section-header',
    children: [
      el('div', {
        children: [
          el('h3', { className: 'section-header__title', text: title }),
          subtitle ? el('p', { className: 'section-header__subtitle', text: subtitle }) : null,
        ],
      }),
      actions.length ? el('div', { className: 'section-header__actions', children: actions }) : null,
    ],
  });
}

/**
 * Empty state placeholder with an explanation of what to do.
 */
export function emptyState({ title, message = '', iconKey = 'ui.info', action = null } = {}) {
  return el('div', {
    className: 'empty-state',
    children: [
      icon(iconKey, { size: 32, className: 'empty-state__icon' }),
      el('p', { className: 'empty-state__title', text: title }),
      message ? el('p', { className: 'empty-state__message', text: message }) : null,
      action,
    ],
  });
}

/**
 * Simple data table.
 * @param {object} options
 * @param {string[]} options.head
 * @param {Array<Array<string|Node>>} options.rows
 */
export function table({ head, rows, className = '' } = {}) {
  const thead = el('thead', {
    children: [el('tr', { children: head.map((label) => el('th', { text: label, attrs: { scope: 'col' } })) })],
  });
  const tbody = el('tbody');
  for (const row of rows) {
    const tr = el('tr');
    for (const cell of row) {
      const td = el('td');
      if (cell instanceof Node) td.append(cell);
      else td.textContent = String(cell ?? '');
      tr.append(td);
    }
    tbody.append(tr);
  }
  return el('div', {
    className: ['table-wrap', className],
    children: [el('table', { className: 'table', children: [thead, tbody] })],
  });
}

/** Grid container with a fixed number of columns. */
export function grid(children, { columns = 'auto', className = '' } = {}) {
  const node = el('div', { className: ['grid', className], children });
  if (columns !== 'auto') node.style.setProperty('--grid-columns', String(columns));
  return node;
}

/** A labelled form field. */
export function field({ label, control, hint = '', id = '' } = {}) {
  if (id && control) control.id = id;
  return el('div', {
    className: 'field',
    children: [
      el('label', { className: 'field__label', text: label, attrs: { for: id || null } }),
      control,
      hint ? el('p', { className: 'field__hint', text: hint }) : null,
    ],
  });
}

/** Text input. */
export function textInput({ value = '', placeholder = '', maxLength = 24, onInput = null } = {}) {
  const node = el('input', {
    className: 'input',
    attrs: { type: 'text', value, placeholder, maxlength: String(maxLength), autocomplete: 'off' },
  });
  node.value = value;
  if (onInput) node.addEventListener('input', () => onInput(node.value));
  return node;
}

/** Select control built from options. */
export function select({ options, value, onChange = null } = {}) {
  const node = el('select', { className: 'input input--select' });
  for (const option of options) {
    node.append(
      el('option', { text: option.label, attrs: { value: option.value, selected: option.value === value || null } }),
    );
  }
  node.value = String(value);
  if (onChange) node.addEventListener('change', () => onChange(node.value));
  return node;
}

/** Toggle switch. */
export function toggle({ checked = false, onChange = null, label = '' } = {}) {
  const input = el('input', {
    className: 'toggle__input',
    attrs: { type: 'checkbox', checked: checked || null, 'aria-label': label || null },
  });
  input.checked = Boolean(checked);
  if (onChange) input.addEventListener('change', () => onChange(input.checked));
  return el('label', {
    className: 'toggle',
    children: [input, el('span', { className: 'toggle__track', children: [el('span', { className: 'toggle__thumb' })] })],
  });
}

/** Segmented control (radio group styled as buttons). */
export function segmented({ options, value, onChange = null, ariaLabel = '' } = {}) {
  const group = el('div', {
    className: 'segmented',
    attrs: { role: 'radiogroup', 'aria-label': ariaLabel || null },
  });
  for (const option of options) {
    const node = el('button', {
      className: ['segmented__item', option.value === value ? 'is-active' : ''],
      attrs: { type: 'button', role: 'radio', 'aria-checked': String(option.value === value) },
      children: [
        option.iconKey ? icon(option.iconKey, { size: 16 }) : null,
        el('span', { text: option.label }),
      ],
      on: {
        click: () => {
          if (onChange) onChange(option.value);
        },
      },
    });
    group.append(node);
  }
  return group;
}
