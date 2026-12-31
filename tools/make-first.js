/*
 * Writes first.json: the textures that the menu and the scenes from `firstScenes` in scripts.json wear, in every stage
 * of the story. The game starts with them and fetches the others behind the menu (LateTextures in
 * scripts/engine/peopleTextures.bleed). Run it on a built game after a change to those scenes.
 *
 *   node tools/make-first.js <address of the built game> [--check]
 *
 * `--check` writes nothing and fails when a texture that is worn is not on the list.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { playwright, giveJump } = require('./game-pages.js');

const GAME = path.join(__dirname, '..');
const LIST = path.join(GAME, 'first.json');

/** Runs in the page before the game: collects the layers of all vertices that go to the graphics card. */
function watchLayers() {
  const page = WebGL2RenderingContext.prototype;
  const VERTICES = 34962;
  const layers = new Set();
  window.wornLayers = layers;
  let bound = null;
  /** Buffer → where its vertices keep the layer, and what it got before that was known. */
  const places = new WeakMap();
  const early = new WeakMap();
  const asBytes = (data) => new Uint8Array(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength);
  const look = (buffer, at, bytes) => {
    const place = places.get(buffer);
    if (!place) {
      if (!early.has(buffer)) early.set(buffer, []);
      early.get(buffer).push([at, bytes.slice()]);
      return;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const { offset, stride } = place;
    for (let i = ((stride - (at % stride)) % stride) + offset; i + 2 <= bytes.length; i += stride) layers.add(view.getUint16(i, true));
  };
  const over = (name, before) => {
    const usual = page[name];
    page[name] = function (...given) {
      before(...given);
      return usual.apply(this, given);
    };
  };
  over('bindBuffer', (target, buffer) => {
    if (target === VERTICES) bound = buffer;
  });
  over('vertexAttribPointer', (index, size, type, scaled, stride, offset) => {
    // The layer is the only single 16-bit number of a vertex.
    if (type !== 5123 || size !== 1 || !bound || places.has(bound)) return;
    places.set(bound, { offset, stride });
    for (const [at, bytes] of early.get(bound) ?? []) look(bound, at, bytes);
    early.delete(bound);
  });
  over('bufferData', (target, data) => {
    if (target === VERTICES && data && typeof data !== 'number') look(bound, 0, asBytes(data));
  });
  over('bufferSubData', (target, at, data, from = 0, count = 0) => {
    if (target !== VERTICES) return;
    const size = data.BYTES_PER_ELEMENT ?? 1;
    const bytes = asBytes(data);
    look(bound, at, count ? bytes.subarray(from * size, (from + count) * size) : bytes.subarray(from * size));
  });
}

async function main(args) {
  const check = args.includes('--check');
  const address = args.find((arg) => !arg.startsWith('--'));
  if (!address) throw new Error('Usage: node tools/make-first.js <address of the built game> [--check]');
  const scenes = JSON.parse(fs.readFileSync(path.join(GAME, 'scripts.json'), 'utf8')).firstScenes ?? [];
  const browser = await playwright.chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
    await page.addInitScript(watchLayers);
    await page.goto(address);
    await page.waitForFunction(() => document.getElementById('menu')?.className === 'on', null, { timeout: 300000 });
    await page.waitForTimeout(2000);
    await giveJump(page);
    const stages = await page.evaluate(() => {
      Game.machine.run('stages.bleed', 'window.stageCount = window.Jump.stages().length');
      return window.stageCount;
    });
    const seen = () => page.evaluate(() => window.wornLayers.size);
    console.log(`menu: ${await seen()} textures`);
    for (const scene of scenes) {
      for (let stage = 0; stage < stages; stage += 1) {
        await page.evaluate((code) => Game.machine.run('go.bleed', code), `window.Jump.to("${scene}", ${stage})`);
        await page.waitForTimeout(2500);
        console.log(`${scene}, stage ${stage}: ${await seen()}`);
      }
    }
    const names = await page.evaluate(() => {
      const byLayer = new Map(Packs.list('textures').map(Packs.info).map((entry) => [entry.layer, entry.name]));
      return [...window.wornLayers].map((layer) => byLayer.get(layer)).filter(Boolean).sort();
    });
    if (!check) {
      fs.writeFileSync(LIST, `[\n${names.map((name) => `  ${JSON.stringify(name)}`).join(',\n')}\n]\n`);
      console.log(`first.json: ${names.length} textures`);
      return;
    }
    const listed = new Set(JSON.parse(fs.readFileSync(LIST, 'utf8')));
    const missing = names.filter((name) => !listed.has(name));
    if (missing.length) throw new Error(`Not in first.json: ${missing.join(', ')}. Run this tool without --check.`);
    console.log('first.json is complete');
  } finally {
    await browser.close();
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
