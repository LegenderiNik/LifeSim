/**
 * Content barrel.
 *
 * Systems import their content from here so that a future content pipeline
 * (or a mod loader) only has to swap this module.
 */
import { FOODS, FOOD_BY_ID } from './foods.js';
import { ITEMS, ITEM_BY_ID, ITEM_CATEGORIES } from './items.js';

export * from './needs.js';
export * from './skills.js';
export * from './jobs.js';
export * from './apartments.js';
export * from './foods.js';
export * from './items.js';
export * from './activities.js';
export * from './npcs.js';
export * from './events.js';
export * from './lifeGoals.js';
export * from './shops.js';
export * from './locations.js';
export * from './backgrounds.js';

/**
 * Every purchasable/ownable thing: foods and items share one runtime model.
 * @type {ReadonlyArray<object>}
 */
export const PRODUCTS = Object.freeze([...FOODS, ...ITEMS]);

/** @type {Record<string, object>} */
export const PRODUCT_BY_ID = Object.freeze({ ...FOOD_BY_ID, ...ITEM_BY_ID });

/**
 * Resolve any product (food or item) by id.
 * @param {string} id
 * @returns {object|undefined}
 */
export function getProduct(id) {
  return PRODUCT_BY_ID[id];
}

/** All product categories including food. */
export const PRODUCT_CATEGORIES = ITEM_CATEGORIES;

/**
 * Products offered by a shop, resolved from each product's `shopIds`.
 * @param {string} shopId
 * @returns {object[]}
 */
export function productsForShop(shopId) {
  return PRODUCTS.filter((product) => product.shopIds?.includes(shopId));
}
