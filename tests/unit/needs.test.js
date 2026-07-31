import { describe, it, expect } from 'vitest';
import { createTestGame, advanceHours } from '../helpers.js';
import { EVENTS } from '../../src/core/events.js';
import { NEED_IDS } from '../../src/core/GameState.js';

describe('NeedsSystem', () => {
  it('startet mit Werten im gültigen Bereich', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    for (const id of NEED_IDS) {
      const value = needs.get(id);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(100);
    }
    game.destroy();
  });

  it('lässt Sättigung, Energie und Hygiene mit der Zeit sinken', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    const before = needs.snapshot();
    advanceHours(game, 6);
    expect(needs.get('hunger')).toBeLessThan(before.hunger);
    expect(needs.get('energy')).toBeLessThan(before.energy);
    expect(needs.get('hygiene')).toBeLessThan(before.hygiene);
    game.destroy();
  });

  it('begrenzt Werte auf 0 bis 100', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    needs.modify('hunger', 500, 'Test');
    expect(needs.get('hunger')).toBe(100);
    needs.modify('hunger', -500, 'Test');
    expect(needs.get('hunger')).toBe(0);
    game.destroy();
  });

  it('emittiert player:needChanged mit Delta', () => {
    const game = createTestGame();
    const events = [];
    game.bus.on(EVENTS.PLAYER_NEED_CHANGED, (payload) => events.push(payload));
    game.get('needs').modify('mood', -10, 'Test');
    const moodEvent = events.find((entry) => entry.needId === 'mood');
    expect(moodEvent).toBeTruthy();
    expect(moodEvent.delta).toBeLessThan(0);
    game.destroy();
  });

  it('zieht bei starkem Hunger die Stimmung nach unten', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    needs.modify('hunger', -100, 'Test');
    needs.modify('mood', 100, 'Test');
    const moodBefore = needs.get('mood');
    advanceHours(game, 4);
    expect(needs.get('mood')).toBeLessThan(moodBefore);
    game.destroy();
  });

  it('meldet kritische Bedürfnisse', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    needs.modify('hygiene', -100, 'Test');
    const critical = needs.getCriticalNeeds();
    expect(critical.some((entry) => entry.id === 'hygiene' && entry.level === 'critical')).toBe(true);
    game.destroy();
  });

  it('behandelt Stress invertiert', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    needs.modify('stress', 100, 'Test');
    const critical = needs.getCriticalNeeds();
    expect(critical.some((entry) => entry.id === 'stress' && entry.level === 'critical')).toBe(true);
    game.destroy();
  });

  it('schadet der Gesundheit bei Dauerstress', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    needs.modify('stress', 100, 'Test');
    const healthBefore = needs.get('health');
    advanceHours(game, 12);
    expect(needs.get('health')).toBeLessThan(healthBefore);
    game.destroy();
  });

  it('löst bei Energie 0 einen Zusammenbruch mit Zwangsschlaf aus', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    let collapsed = false;
    game.bus.on(EVENTS.PLAYER_COLLAPSED, () => {
      collapsed = true;
    });
    needs.modify('energy', -100, 'Test');
    advanceHours(game, 1);
    expect(collapsed).toBe(true);
    expect(needs.get('energy')).toBeGreaterThan(0);
    game.destroy();
  });

  it('senkt Fitness und Ernährung täglich', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    const fitnessBefore = needs.fitness;
    const nutritionBefore = needs.nutrition;
    advanceHours(game, 25);
    expect(needs.fitness).toBeLessThan(fitnessBefore);
    expect(needs.nutrition).toBeLessThan(nutritionBefore);
    game.destroy();
  });
});
