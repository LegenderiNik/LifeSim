import { describe, it, expect } from 'vitest';
import { createTestGame, raiseSkill } from '../helpers.js';
import { EVENTS } from '../../src/core/events.js';
import { xpForNextLevel } from '../../src/systems/SkillSystem.js';
import { SKILL_IDS } from '../../src/data/skills.js';
import { SKILL_MAX_LEVEL } from '../../src/config/balance.js';

describe('SkillSystem', () => {
  it('legt alle Skills mit Level 1 an', () => {
    const game = createTestGame({ backgroundId: 'athlete' });
    const skills = game.get('skills');
    for (const id of SKILL_IDS) {
      expect(skills.getLevel(id)).toBeGreaterThanOrEqual(1);
    }
    game.destroy();
  });

  it('vergibt XP und steigt im Level auf', () => {
    const game = createTestGame();
    const skills = game.get('skills');
    const needed = xpForNextLevel(1);
    const result = skills.addXp('cooking', needed, { reason: 'Test' });
    expect(result.levelsGained).toBe(1);
    expect(skills.getLevel('cooking')).toBe(2);
    game.destroy();
  });

  it('emittiert skill:levelUp', () => {
    const game = createTestGame();
    const events = [];
    game.bus.on(EVENTS.SKILL_LEVEL_UP, (payload) => events.push(payload));
    game.get('skills').addXp('technology', xpForNextLevel(1) * 3, { reason: 'Test' });
    expect(events.length).toBeGreaterThanOrEqual(1);
    expect(events[0].skillId).toBe('technology');
    game.destroy();
  });

  it('erhöht die XP-Kosten pro Level', () => {
    expect(xpForNextLevel(2)).toBeGreaterThan(xpForNextLevel(1));
    expect(xpForNextLevel(5)).toBeGreaterThan(xpForNextLevel(4));
  });

  it('begrenzt auf das Maximallevel', () => {
    const game = createTestGame();
    const skills = game.get('skills');
    raiseSkill(game, 'fitness', SKILL_MAX_LEVEL);
    expect(skills.getLevel('fitness')).toBe(SKILL_MAX_LEVEL);
    const result = skills.addXp('fitness', 10000, { reason: 'Test' });
    expect(result.gained).toBe(0);
    expect(skills.getLevel('fitness')).toBe(SKILL_MAX_LEVEL);
    game.destroy();
  });

  it('ignoriert unbekannte Skills und ungültige Werte', () => {
    const game = createTestGame();
    const skills = game.get('skills');
    expect(skills.addXp('gibtesnicht', 100).gained).toBe(0);
    expect(skills.addXp('cooking', -50).gained).toBe(0);
    game.destroy();
  });

  it('berücksichtigt Multiplikatoren', () => {
    const game = createTestGame();
    const skills = game.get('skills');
    const plain = skills.addXp('social', 100, { multiplier: 1 });
    const boosted = skills.addXp('social', 100, { multiplier: 2 });
    expect(boosted.gained).toBeGreaterThan(plain.gained);
    game.destroy();
  });

  it('zählt Skills ab einem Level', () => {
    const game = createTestGame();
    raiseSkill(game, 'cooking', 3);
    raiseSkill(game, 'social', 3);
    expect(game.get('skills').countAtLeast(3)).toBeGreaterThanOrEqual(2);
    game.destroy();
  });

  it('liefert Fortschrittsdaten für die UI', () => {
    const game = createTestGame();
    const view = game.get('skills').getSkill('education');
    expect(view).toMatchObject({ id: 'education', label: 'Bildung' });
    expect(view.progress).toBeGreaterThanOrEqual(0);
    expect(view.xpForNext).toBeGreaterThan(0);
    game.destroy();
  });
});
