/** Semantic version of the game build. Keep in sync with package.json and CHANGELOG.md. */
export const GAME_VERSION = '0.2.0';

/**
 * Schema version of persisted save games.
 * Increment whenever the shape of the serialised {@link GameState} changes and
 * add a matching migration in `src/services/migrations.js`.
 *
 * History
 * -------
 * 1 - initial schema (v0.1.0)
 * 2 - adds the `education` slice, career probation/reference/employment-model
 *     fields and the education statistics (v0.2.0)
 */
export const SAVE_VERSION = 2;

/** localStorage namespace. All keys of this game are prefixed with it. */
export const STORAGE_NAMESPACE = 'lifesim';

/**
 * Storage keys.
 *
 * `SAVE` deliberately keeps the `.v1` suffix: it is the *slot* name, not the
 * schema version. Renaming it would hide every existing save game from the
 * migration path (see DECISIONS.md D-015).
 */
export const STORAGE_KEYS = Object.freeze({
  SAVE: `${STORAGE_NAMESPACE}.save.v1`,
  SETTINGS: `${STORAGE_NAMESPACE}.settings`,
  META: `${STORAGE_NAMESPACE}.meta`,
});
