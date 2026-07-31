#!/usr/bin/env node
/**
 * Asset acceptance check (`npm run verify`).
 *
 * Fails the build when the project's asset rules are violated:
 * - every asset file is an SVG authored in this repository
 * - no external URL, no <image>, no @import, no embedded raster data
 * - no emoji is used as a game asset
 * - every asset key referenced by the content data exists on disk
 *
 * Run this before declaring a version finished (see docs/TESTING.md).
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ASSET_DIR = join(ROOT, 'src', 'assets');

const EXTERNAL_URL = /(https?:)?\/\/(?!www\.w3\.org)/i;
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
const RASTER = /data:image\/(png|jpe?g|gif|webp)/i;

/** @param {string} dir */
async function collectSvgFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await collectSvgFiles(full)));
    else if (entry.name.endsWith('.svg')) files.push(full);
  }
  return files;
}

/** Convert an asset path into its registry key. */
function pathToKey(file) {
  return relative(ASSET_DIR, file)
    .replace(/\.svg$/, '')
    .split(sep)
    .filter((part, index, parts) => !(index === 0 && part === 'icons'))
    .join('.');
}

async function main() {
  const problems = [];
  const files = await collectSvgFiles(ASSET_DIR);
  const keys = new Set(files.map(pathToKey));

  for (const file of files) {
    const relativePath = relative(ROOT, file);
    const content = await readFile(file, 'utf8');
    if (!content.trimStart().startsWith('<svg')) {
      problems.push(`${relativePath}: beginnt nicht mit <svg>`);
    }
    if (EXTERNAL_URL.test(content)) {
      problems.push(`${relativePath}: enthält eine externe URL`);
    }
    if (content.includes('<image')) {
      problems.push(`${relativePath}: enthält ein eingebettetes Rasterbild`);
    }
    if (RASTER.test(content)) {
      problems.push(`${relativePath}: enthält Raster-Daten-URI`);
    }
    if (content.includes('@import')) {
      problems.push(`${relativePath}: enthält @import`);
    }
    if (EMOJI.test(content)) {
      problems.push(`${relativePath}: enthält ein Emoji`);
    }
    if (/PLACEHOLDER|TODO|FIXME/i.test(content)) {
      problems.push(`${relativePath}: enthält einen Platzhalter-Marker`);
    }
  }

  // Cross-check every key referenced by the content data.
  const dataDir = join(ROOT, 'src', 'data');
  const dataFiles = (await readdir(dataDir)).filter((name) => name.endsWith('.js'));
  const referenced = new Set();
  const keyPattern = /(?:icon|asset|illustration|logo):\s*'([a-z0-9_]+\.[a-z0-9_]+)'/gi;
  for (const name of dataFiles) {
    const content = await readFile(join(dataDir, name), 'utf8');
    for (const match of content.matchAll(keyPattern)) referenced.add(match[1]);
  }

  const aliasFile = await readFile(join(ROOT, 'src', 'assets', 'AssetRegistry.js'), 'utf8');
  const aliasTargets = new Set();
  for (const match of aliasFile.matchAll(/'([a-z0-9_.]+)':\s*'([a-z0-9_.]+)'/gi)) {
    aliasTargets.add(match[1]);
    if (!keys.has(match[2])) problems.push(`AssetRegistry-Alias zeigt auf fehlendes Asset: ${match[2]}`);
  }

  for (const key of referenced) {
    if (!keys.has(key) && !aliasTargets.has(key)) {
      problems.push(`Referenziertes Asset fehlt: ${key}`);
    }
  }

  // eslint-disable-next-line no-console
  console.log(`Assets geprüft: ${files.length} SVG-Dateien, ${referenced.size} referenzierte Keys.`);

  if (problems.length > 0) {
    // eslint-disable-next-line no-console
    console.error(`\n${problems.length} Problem(e):`);
    for (const problem of problems) {
      // eslint-disable-next-line no-console
      console.error(` - ${problem}`);
    }
    process.exitCode = 1;
    return;
  }
  // eslint-disable-next-line no-console
  console.log('Asset-Abnahme bestanden: keine externen, fremden oder Platzhalter-Assets.');
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error);
  process.exitCode = 1;
});
