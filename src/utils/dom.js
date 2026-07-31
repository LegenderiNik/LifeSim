/**
 * Minimal DOM helpers.
 *
 * The UI layer builds DOM imperatively but never with `innerHTML` on data that
 * originates from user input. Static, project-owned SVG markup is the single
 * exception (see {@link setSvg}).
 */

/**
 * Create an element.
 * @param {string} tag
 * @param {object} [options]
 * @param {string|string[]} [options.className]
 * @param {string} [options.text] Text content (escaped by the DOM).
 * @param {Record<string, string|number|boolean|null|undefined>} [options.attrs]
 * @param {Record<string, string>} [options.dataset]
 * @param {Record<string, Function>} [options.on] Event listeners.
 * @param {Node[]} [options.children]
 * @returns {HTMLElement}
 */
export function el(tag, options = {}) {
  const node = document.createElement(tag);
  const { className, text, attrs, dataset, on, children, html } = options;

  if (className) {
    const classes = Array.isArray(className) ? className.filter(Boolean) : [className];
    if (classes.length) node.classList.add(...classes.join(' ').split(/\s+/).filter(Boolean));
  }
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (html !== undefined) node.innerHTML = html;
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  if (dataset) {
    for (const [key, value] of Object.entries(dataset)) {
      if (value === undefined || value === null) continue;
      node.dataset[key] = String(value);
    }
  }
  if (on) {
    for (const [type, handler] of Object.entries(on)) node.addEventListener(type, handler);
  }
  if (children) {
    for (const child of children) {
      if (child) node.append(child);
    }
  }
  return node;
}

/**
 * Insert project-owned SVG markup into a host element.
 * Only ever called with markup from the {@link AssetRegistry}.
 * @param {HTMLElement} host
 * @param {string} markup
 */
export function setSvg(host, markup) {
  host.innerHTML = markup ?? '';
  return host;
}

/** Remove all children of a node. */
export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

/** Replace the children of a node in one operation. */
export function replaceChildren(node, ...children) {
  clear(node);
  for (const child of children.flat()) {
    if (child) node.append(child);
  }
  return node;
}

/**
 * Set text content only when it actually changed. Avoids needless layout work
 * in the frequently-updating dashboard widgets.
 */
export function setText(node, value) {
  if (!node) return;
  const text = value === null || value === undefined ? '' : String(value);
  if (node.textContent !== text) node.textContent = text;
}

/** Toggle a class only when needed. */
export function setClass(node, className, enabled) {
  if (!node) return;
  node.classList.toggle(className, Boolean(enabled));
}

/**
 * Set an inline style property only when it changed.
 */
export function setStyle(node, property, value) {
  if (!node) return;
  if (node.style.getPropertyValue(property) !== value) {
    node.style.setProperty(property, value);
  }
}

/** Query helper scoped to a root element. */
export function qs(root, selector) {
  return root.querySelector(selector);
}

/** Query-all helper returning a real array. */
export function qsa(root, selector) {
  return Array.from(root.querySelectorAll(selector));
}

/**
 * Delegate an event from a container to matching descendants.
 * @returns {() => void} unbind
 */
export function delegate(root, eventType, selector, handler) {
  const listener = (event) => {
    const target = event.target instanceof Element ? event.target.closest(selector) : null;
    if (target && root.contains(target)) handler(event, target);
  };
  root.addEventListener(eventType, listener);
  return () => root.removeEventListener(eventType, listener);
}
