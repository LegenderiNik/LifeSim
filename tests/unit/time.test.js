import { describe, it, expect } from 'vitest';
import { createTestGame, advanceHours, sustainNeeds } from '../helpers.js';
import { EVENTS } from '../../src/core/events.js';
import { CALENDAR_START, DAYS_PER_YEAR, MINUTES_PER_DAY } from '../../src/config/balance.js';

describe('TimeSystem', () => {
  it('startet am konfigurierten Kalenderdatum', () => {
    const game = createTestGame();
    const date = game.get('time').getDate();
    expect(date.year).toBe(CALENDAR_START.year);
    expect(date.monthIndex).toBe(CALENDAR_START.monthIndex);
    expect(date.day).toBe(CALENDAR_START.day);
    expect(date.hour).toBe(CALENDAR_START.hour);
    expect(date.weekdayIndex).toBe(0); // Montag
    game.destroy();
  });

  it('erhöht die Gesamtminuten beim Voranschreiten', () => {
    const game = createTestGame();
    const time = game.get('time');
    const before = time.totalMinutes;
    time.advance(90, { reason: 'Test' });
    expect(time.totalMinutes).toBe(before + 90);
    game.destroy();
  });

  it('ignoriert nicht positive Zeitsprünge', () => {
    const game = createTestGame();
    const time = game.get('time');
    const before = time.totalMinutes;
    expect(time.advance(0)).toBe(0);
    expect(time.advance(-30)).toBe(0);
    expect(time.totalMinutes).toBe(before);
    game.destroy();
  });

  it('emittiert day:changed genau einmal pro Tagesgrenze', () => {
    const game = createTestGame();
    let dayChanges = 0;
    game.bus.on(EVENTS.DAY_CHANGED, () => {
      dayChanges += 1;
    });
    advanceHours(game, 48);
    expect(dayChanges).toBe(2);
    game.destroy();
  });

  it('emittiert month:changed beim Monatswechsel', () => {
    const game = createTestGame();
    const months = [];
    game.bus.on(EVENTS.MONTH_CHANGED, (payload) => months.push(payload.monthIndex));
    // 1. März + 31 Tage => 1. April
    game.get('time').advance(31 * MINUTES_PER_DAY, { reason: 'Test' });
    expect(months).toContain(3);
    game.destroy();
  });

  it('rollt den Kalender korrekt über ein Jahr', () => {
    const game = createTestGame();
    const time = game.get('time');
    time.advance(DAYS_PER_YEAR * MINUTES_PER_DAY, { reason: 'Test' });
    const date = time.getDate();
    expect(date.year).toBe(CALENDAR_START.year + 1);
    expect(date.monthIndex).toBe(CALENDAR_START.monthIndex);
    expect(date.day).toBe(CALENDAR_START.day);
    game.destroy();
  });

  it('führt verschachtelte Zeitsprünge sequentiell aus', () => {
    const game = createTestGame();
    sustainNeeds(game); // kein Zusammenbruch, der zusätzlich Zeit verbraucht
    const time = game.get('time');
    let nested = false;
    game.bus.on(EVENTS.DAY_CHANGED, () => {
      if (nested) return;
      nested = true;
      time.advance(60, { reason: 'nested' });
    });
    const before = time.totalMinutes;
    time.advance(MINUTES_PER_DAY, { reason: 'Test' });
    expect(time.totalMinutes).toBe(before + MINUTES_PER_DAY + 60);
    game.destroy();
  });

  it('wechselt Geschwindigkeiten und pausiert', () => {
    const game = createTestGame();
    const time = game.get('time');
    expect(time.setSpeed('fast')).toBe(true);
    expect(time.speed.id).toBe('fast');
    expect(time.isRunning).toBe(true);
    time.pause();
    expect(time.isRunning).toBe(false);
    expect(time.setSpeed('gibtesnicht')).toBe(false);
    game.destroy();
  });

  it('formatiert Datum und Wochentag auf Deutsch', () => {
    const game = createTestGame();
    const time = game.get('time');
    expect(time.formatDate()).toBe('Montag, 1. März 2031');
    expect(time.formatDateShort()).toBe('Mo, 01.03.2031');
    game.destroy();
  });
});
