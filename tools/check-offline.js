/*
 * Checks that a built game and its editor need no network once everything is fetched. A server of its own serves the
 * folder and counts what is asked of it; the browser notes every address a page asks for.
 *
 *   node check-offline.js <built game> [--only game|editor]
 *
 * The game: load it, wait until everything is kept, cut the network, go through ten scenes with their sounds, reload.
 * The editor: the same, with the scenes played by Play (F5) inside it. Needs playwright.
 */
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const { playwright, giveJump } = require('./game-pages');

const SCENES = ['house', 'yard', 'church', 'shop', 'school', 'basement', 'cemetery', 'cinema', 'clinic', 'highRise'];
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', css: 'text/css', wasm: 'application/wasm' };

/** A server of one folder that remembers what was asked. */
function serve(folder) {
    const asked = [];
    const server = http.createServer((request, reply) => {
        const name = decodeURIComponent(new URL(request.url, 'http://x').pathname);
        asked.push(name);
        const file = path.join(folder, name.endsWith('/') ? `${name}index.html` : name);
        if (!file.startsWith(folder) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return reply.writeHead(404).end();
        reply.writeHead(200, { 'content-type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(reply);
    });
    return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ server, asked, origin: `http://127.0.0.1:${server.address().port}` })));
}

/** A browser page of its own that notes errors and every address outside the game's own. */
async function open(browser, origin, size) {
    const context = await browser.newContext({ viewport: size });
    const seen = { outside: [], errors: [], failed: [] };
    context.on('request', (r) => {
        if (!r.url().startsWith(origin) && !/^(data|blob):/.test(r.url())) seen.outside.push(r.url().slice(0, 100));
    });
    context.on('requestfailed', (r) => seen.failed.push(r.url().slice(-80)));
    const page = await context.newPage();
    page.on('pageerror', (e) => seen.errors.push(e.message.slice(0, 200)));
    page.on('console', (m) => {
        if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels|AudioContext/.test(m.text())) seen.errors.push(m.text().slice(0, 200));
    });
    await page.addInitScript(() => {
        window.__started = 0;
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            window.__started += 1;
            return start.apply(this, args);
        };
    });
    return { context, page, seen };
}

const menuShown = (frame) => frame.waitForFunction('document.getElementById("menu")?.className == "on"', null, { timeout: 250000, polling: 500 });

/** Jumps through the scenes; gives for each how many sounds started while it was looked at. */
async function tour(page, frame) {
    const heard = [];
    await giveJump(frame);
    for (const scene of SCENES) {
        const before = await frame.evaluate(() => window.__started);
        await frame.evaluate((name) => {
            Game.machine.run('visit.bleed', `window.Jump.to("${name}", 0)`);
        }, scene);
        await page.waitForTimeout(3500);
        for (let i = 0; i < 4; i++) {
            await page.keyboard.press('e');
            await page.waitForTimeout(500);
        }
        heard.push(`${scene} ${await frame.evaluate(() => window.__started) - before}`);
    }
    return heard;
}

/** Decodes the last recording of each pack of sounds, as the game does when it plays one. */
const decode = (frame) => frame.evaluate(async () => {
    const audio = new AudioContext();
    const out = [];
    for (const folder of ['sounds/voices', 'sounds/music', 'sounds/effects']) {
        const list = Packs.list(folder);
        const buffer = await Packs.sound(list[list.length - 1], audio);
        out.push(`${folder} ${list.length} (${buffer.duration.toFixed(1)} s)`);
    }
    return out.join(', ');
});

async function game(browser, host) {
    const { context, page, seen } = await open(browser, host.origin, { width: 480, height: 300 });
    let began = Date.now();
    await page.goto(`${host.origin}/index.html`);
    await menuShown(page);
    await page.evaluate(() => Offline.ready);
    console.log(`game: everything fetched after ${(Date.now() - began) / 1000} s, ${host.asked.length} requests to the server`);
    await context.setOffline(true);
    const before = host.asked.length;
    seen.failed.length = 0;
    await page.mouse.click(2, 2);
    await page.click('#newGame');
    await page.waitForTimeout(1500);
    console.log(`no network, scenes (sounds): ${(await tour(page, page)).join(', ')}`);
    console.log(`no network, recordings from the packs: ${await decode(page)}`);
    began = Date.now();
    await page.reload();
    await menuShown(page);
    await page.mouse.click(2, 2);
    await page.click('#newGame');
    await page.waitForTimeout(1500);
    console.log(`after a reload without network: menu after ${(Date.now() - began) / 1000} s, ${(await tour(page, page)).slice(0, 3).join(', ')}`);
    report('game', host, before, seen);
    await context.close();
}

async function editor(browser, host) {
    const { context, page, seen } = await open(browser, host.origin, { width: 1100, height: 700 });
    const ready = () => page.waitForFunction('window.desk && document.getElementById("start").hidden', null, { timeout: 250000, polling: 500 });
    let began = Date.now();
    await page.goto(`${host.origin}/editor.html?scene=yard`);
    await ready();
    await page.evaluate(() => Offline.ready);
    console.log(`editor: everything fetched after ${(Date.now() - began) / 1000} s, ${host.asked.length} requests in all`);
    await context.setOffline(true);
    const before = host.asked.length;
    seen.failed.length = 0;
    await page.reload();
    await ready();
    /* the scene opens a few seconds after the window; Play needs it */
    await page.waitForTimeout(8000);
    await page.mouse.click(550, 400);
    await page.keyboard.press('F5');
    await page.waitForFunction(() => {
        const frame = document.getElementById('game');
        return frame?.contentDocument?.getElementById('hud')?.classList.contains('on') === true;
    }, null, { timeout: 90000, polling: 500 }).catch(async (error) => {
        await page.screenshot({ path: path.join(require('os').tmpdir(), 'check-offline-editor.png') });
        throw error;
    });
    await page.waitForTimeout(6000);
    const frame = await (await page.$('#game')).contentFrame();
    console.log(`Play without network, scenes (sounds): ${(await tour(page, frame)).join(', ')}`);
    console.log(`recordings from the packs in the editor's game: ${await decode(frame)}`);
    await page.screenshot({ path: path.join(require('os').tmpdir(), 'check-offline-editor.png') });
    report('editor', host, before, seen);
    await context.close();
}

function report(what, host, before, seen) {
    const reached = host.asked.slice(before);
    console.log(`${what}: requests to the server after the cut ${reached.length}${reached.length ? ` (${[...new Set(reached)].slice(0, 5).join(' ')})` : ''}, ` +
        `outside the game ${seen.outside.length}${seen.outside.length ? ` (${[...new Set(seen.outside)].slice(0, 5).join(' ')})` : ''}, ` +
        `failed after the cut ${seen.failed.length}${seen.failed.length ? ` (${[...new Set(seen.failed)].slice(0, 5).join(' ')})` : ''}, ` +
        `errors ${seen.errors.length}${seen.errors.length ? ` (${[...new Set(seen.errors)].slice(0, 5).join(' // ')})` : ''}`);
}

async function main() {
    const args = process.argv.slice(2);
    const at = args.indexOf('--only');
    const only = at >= 0 ? args.splice(at, 2)[1] : null;
    if (!args[0]) throw new Error('Usage: node check-offline.js <built game> [--only game|editor]');
    const host = await serve(path.resolve(args[0]));
    const browser = await playwright.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
    try {
        if (only !== 'editor') await game(browser, host);
        if (only !== 'game') await editor(browser, host);
    } finally {
        await browser.close();
        host.server.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
