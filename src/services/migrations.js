/**
 * Save game migrations.
 *
 * Every entry upgrades a save from version `n` to `n + 1`. Migrations run in
 * order until the save reaches {@link SAVE_VERSION}. They must be pure,
 * defensive functions: the input may be any historic (or damaged) shape.
 *
 * Adding a migration
 * ------------------
 * 1. Bump SAVE_VERSION in `src/config/version.js`.
 * 2. Add `[oldVersion]: (data) => nextData` below.
 * 3. Document the change in CHANGELOG.md and docs/DATA_MODEL.md.
 * 4. Add a test in `tests/unit/save.test.js`.
 */
import { SAVE_VERSION } from '../config/version.js';
import { createInitialState } from '../core/GameState.js';
import { DEFAULT_EMPLOYMENT_MODEL } from '../config/balance.js';
import { fail, isPlainObject, ok, toNumber } from '../utils/guards.js';

/**
 * v1 -> v2 (game version 0.2.0, "Bildung und erweiterte Karriere").
 *
 * Adds the `education` slice, the career fields introduced with probation,
 * work references and working-time models, and the new education statistics.
 * Everything the v1 save already contained is carried over untouched - the
 * migration only *adds* keys and never rewrites player data.
 *
 * @param {object} data raw save payload of version 1
 * @returns {object} save payload of version 2
 */
function migrateV1toV2(data) {
  const defaults = createInitialState();
  const state = isPlainObject(data.state) ? data.state : {};

  const career = isPlainObject(state.career) ? state.career : {};
  const statistics = isPlainObject(state.statistics) ? state.statistics : {};

  const nextState = {
    ...state,
    // The education slice did not exist in v1 - start it empty.
    education: isPlainObject(state.education) ? state.education : { ...defaults.education },
    career: {
      ...career,
      shiftsAtJob: toNumber(career.shiftsAtJob, career.jobId ? toNumber(career.shiftsTotal, 0) : 0),
      missedShiftsAtJob: toNumber(career.missedShiftsAtJob, 0),
      employmentModel:
        typeof career.employmentModel === 'string'
          ? career.employmentModel
          : DEFAULT_EMPLOYMENT_MODEL,
      modelChangedDay: toNumber(career.modelChangedDay, -99),
      // v1 employments were permanent; they must not suddenly gain a probation.
      probation: isPlainObject(career.probation) ? career.probation : null,
      references: Array.isArray(career.references) ? career.references : [],
      interview: isPlainObject(career.interview) ? career.interview : null,
      applications: Array.isArray(career.applications)
        ? career.applications.map((application) =>
            isPlainObject(application)
              ? { kind: 'direct', ...application }
              : application,
          )
        : [],
    },
    statistics: {
      ...statistics,
      programmesStarted: toNumber(statistics.programmesStarted, 0),
      learningUnitsCompleted: toNumber(statistics.learningUnitsCompleted, 0),
      examsPassed: toNumber(statistics.examsPassed, 0),
      examsFailed: toNumber(statistics.examsFailed, 0),
      degreesEarned: toNumber(statistics.degreesEarned, 0),
      educationSpending: toNumber(statistics.educationSpending, 0),
      interviewsAttended: toNumber(statistics.interviewsAttended, 0),
      probationsPassed: toNumber(statistics.probationsPassed, 0),
      referencesEarned: toNumber(statistics.referencesEarned, 0),
    },
  };

  if (isPlainObject(nextState.meta)) {
    nextState.meta = { ...nextState.meta, saveVersion: 2 };
  }

  return { ...data, saveVersion: 2, state: nextState };
}

/**
 * @type {Record<number, (data: object) => object>}
 */
export const MIGRATIONS = {
  1: migrateV1toV2,
};

/**
 * Bring a save payload up to the current schema version.
 * @param {object} data raw parsed save payload
 * @returns {import('../utils/guards.js').Result}
 */
export function migrate(data) {
  if (!isPlainObject(data)) return fail('Der Spielstand ist kein gültiges Objekt.', 'invalid');

  let current = data;
  let version = Number(current.saveVersion ?? current.meta?.saveVersion ?? 0);
  if (!Number.isInteger(version) || version < 0) {
    return fail('Der Spielstand hat keine gültige Version.', 'invalid_version');
  }
  if (version > SAVE_VERSION) {
    return fail(
      `Dieser Spielstand stammt aus einer neueren Spielversion (Save-Version ${version}).`,
      'too_new',
    );
  }

  const applied = [];
  while (version < SAVE_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) {
      return fail(
        `Für Save-Version ${version} existiert keine Migration.`,
        'missing_migration',
      );
    }
    try {
      current = migration(current);
      applied.push(version);
      version += 1;
    } catch (error) {
      return fail(`Migration von Version ${version} fehlgeschlagen: ${error.message}`, 'migration_failed');
    }
  }

  return ok({ data: current, appliedMigrations: applied, version });
}

/**
 * Merge a loaded state onto a fresh initial state so that keys added in newer
 * versions always exist. Recursive for plain objects only - arrays and
 * primitives are taken from the save as-is.
 *
 * @param {object} loaded
 * @returns {object}
 */
export function reconcileWithDefaults(loaded) {
  const defaults = createInitialState();
  return mergeDefaults(defaults, loaded);
}

/**
 * @param {any} defaults
 * @param {any} value
 */
function mergeDefaults(defaults, value) {
  if (!isPlainObject(defaults)) return value === undefined ? defaults : value;
  if (!isPlainObject(value)) return defaults;

  const result = {};
  const keys = new Set([...Object.keys(defaults), ...Object.keys(value)]);
  for (const key of keys) {
    if (key in defaults) result[key] = mergeDefaults(defaults[key], value[key]);
    else result[key] = value[key];
  }
  return result;
}
