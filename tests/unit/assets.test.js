/**
 * Asset integrity.
 *
 * Guarantees the promise from CLAUDE.md / ART_DIRECTION.md: every asset key
 * referenced by content data exists, all assets are project owned SVG and
 * nothing is loaded from the network.
 */
import { describe, it, expect } from 'vitest';
import { AssetRegistry } from '../../src/assets/AssetRegistry.js';
import { AvatarFactory } from '../../src/assets/characters/AvatarFactory.js';
import { NAV_ITEMS } from '../../src/config/gameConfig.js';
import { NEED_DEFINITIONS } from '../../src/data/needs.js';
import { SKILLS } from '../../src/data/skills.js';
import { JOBS } from '../../src/data/jobs.js';
import { APARTMENTS } from '../../src/data/apartments.js';
import { ACTIVITIES, ACTIVITY_CATEGORIES } from '../../src/data/activities.js';
import { LIFE_EVENTS } from '../../src/data/events.js';
import { LIFE_GOALS } from '../../src/data/lifeGoals.js';
import { SHOPS } from '../../src/data/shops.js';
import { LOCATIONS } from '../../src/data/locations.js';
import { BACKGROUNDS } from '../../src/data/backgrounds.js';
import { ITEM_CATEGORIES } from '../../src/data/items.js';
import { PRODUCTS } from '../../src/data/index.js';
import { NPCS } from '../../src/data/npcs.js';

/** All asset keys the game can request. */
function collectReferencedKeys() {
  const keys = new Set();
  for (const item of NAV_ITEMS) keys.add(item.icon);
  for (const need of NEED_DEFINITIONS) keys.add(need.icon);
  for (const skill of SKILLS) keys.add(skill.icon);
  for (const job of JOBS) keys.add(job.icon);
  for (const apartment of APARTMENTS) keys.add(apartment.illustration);
  for (const activity of ACTIVITIES) keys.add(activity.icon);
  for (const category of ACTIVITY_CATEGORIES) keys.add(category.icon);
  for (const category of ITEM_CATEGORIES) keys.add(category.icon);
  for (const event of LIFE_EVENTS) keys.add(event.icon);
  for (const goal of LIFE_GOALS) keys.add(goal.icon);
  for (const shop of SHOPS) {
    keys.add(shop.logo);
    keys.add(shop.icon);
  }
  for (const location of LOCATIONS) keys.add(location.icon);
  for (const background of BACKGROUNDS) keys.add(background.icon);
  for (const product of PRODUCTS) keys.add(product.asset);
  keys.add('branding.logo');
  return [...keys].filter(Boolean);
}

describe('AssetRegistry', () => {
  it('hat Assets registriert', () => {
    expect(AssetRegistry.size).toBeGreaterThan(150);
  });

  it('kennt jeden von Inhaltsdaten referenzierten Key', () => {
    const missing = collectReferencedKeys().filter((key) => !AssetRegistry.has(key));
    expect(missing).toEqual([]);
  });

  it('liefert gültiges SVG-Markup', () => {
    for (const key of collectReferencedKeys()) {
      const markup = AssetRegistry.markup(key);
      expect(markup.startsWith('<svg')).toBe(true);
      expect(markup).toContain('</svg>');
    }
  });

  it('lädt keine externen Ressourcen', () => {
    const forbidden = /(https?:)?\/\/(?!www\.w3\.org)/i;
    for (const key of AssetRegistry.keys()) {
      const markup = AssetRegistry.markup(key);
      expect(forbidden.test(markup), `Externe Referenz in ${key}`).toBe(false);
      expect(markup).not.toContain('<image');
      expect(markup).not.toContain('@import');
    }
  });

  it('erzeugt ein Icon-Element mit Größe', () => {
    const node = AssetRegistry.icon('nav.dashboard', { size: 24, title: 'Dashboard' });
    expect(node.querySelector('svg')).toBeTruthy();
    expect(node.getAttribute('aria-label')).toBe('Dashboard');
    expect(node.style.getPropertyValue('--icon-size')).toBe('24px');
  });

  it('meldet unbekannte Keys, ohne zu werfen', () => {
    expect(() => AssetRegistry.markup('gibt.es.nicht')).not.toThrow();
    expect(AssetRegistry.has('gibt.es.nicht')).toBe(false);
  });
});

describe('AvatarFactory', () => {
  it('rendert einen Spieleravatar aus Einzelteilen', () => {
    const markup = AvatarFactory.render({ hair: 'long', clothing: 'blazer' }, { size: 96 });
    expect(markup.startsWith('<svg')).toBe(true);
    expect(markup).toContain('viewBox="0 0 120 120"');
  });

  it('rendert jeden NPC eindeutig', () => {
    const rendered = NPCS.map((npc) => AvatarFactory.renderNpc(npc));
    expect(new Set(rendered).size).toBe(NPCS.length);
    for (const markup of rendered) expect(markup).toContain('</svg>');
  });

  it('repariert unvollständige Erscheinungsbilder', () => {
    expect(() => AvatarFactory.render(null)).not.toThrow();
    expect(() => AvatarFactory.render({ hair: 'kaputt', skin: 99 })).not.toThrow();
  });
});
