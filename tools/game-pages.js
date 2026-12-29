/*
 * What the tools that play both games in a browser share: where the games are, how to find playwright, and the harness
 * that makes a game repeatable.
 */
'use strict';
const fs = require('fs');
const path = require('path');

/** The repository, whose root holds the old game. */
const ROOT = path.resolve(__dirname, '../..');

/** Address of the old game on a server of the whole disk. */
const OLD_URL = (server) => `${server}${ROOT}/index.html`;

/** Address of a built new game on a server of the whole disk. */
const newUrl = (server, built) => `${server}${built}/index.html`;

/** Playwright from the node path, else the one installed for everybody. */
const playwright = () => {
    try {
        return require('playwright');
    } catch {
        return require('/opt/node22/lib/node_modules/playwright');
    }
};

/**
 * Put into the page before its scripts: `Math.random` as the engine computes it, and a clock that runs as usual until
 * `__freeze()`, after which frames and timers happen only in `__step(frames)`.
 */
function harness(seed) {
    const view = new DataView(new ArrayBuffer(8));
    const mask = (1n << 64n) - 1n;
    let state = 0n;
    window.__seed = (value) => {
        view.setFloat64(0, value);
        state = view.getBigUint64(0) | 1n;
    };
    window.__seed(seed);
    Math.random = () => {
        let x = state;
        x = (x ^ (x << 13n)) & mask;
        x ^= x >> 7n;
        x = (x ^ (x << 17n)) & mask;
        state = x;
        return Number(((x * 2685821657736338717n) & mask) >> 11n) / 9007199254740992;
    };

    const real = {
        now: performance.now.bind(performance),
        frame: requestAnimationFrame.bind(window),
        timeout: setTimeout.bind(window),
        clear: clearTimeout.bind(window),
    };
    let frozen = false;
    let now = 0;
    let number = 1e6;
    let frames = [];
    const timers = new Map();
    performance.now = () => (frozen ? now : real.now());
    window.requestAnimationFrame = (f) => {
        if (!frozen) return real.frame(() => (frozen ? frames.push(f) : f(real.now())));
        frames.push(f);
        return number++;
    };
    const later = (f, delay, repeats, args) => {
        number += 1;
        timers.set(number, { at: now + (delay || 0), f, repeats: repeats ? Math.max(delay || 0, 16) : 0, args });
        return number;
    };
    window.setTimeout = (f, delay, ...args) => (frozen ? later(f, delay, false, args) : real.timeout(f, delay, ...args));
    window.setInterval = (f, delay, ...args) => later(f, delay, true, args);
    window.clearTimeout = window.clearInterval = (id) => (timers.delete(id) ? undefined : real.clear(id));
    /* Lets promises and loading go on without moving the clock of the game. */
    const breathe = () => new Promise((done) => real.timeout(done, 4));
    window.__freeze = () => {
        now = real.now();
        frozen = true;
    };
    window.__step = async (count) => {
        for (let i = 0; i < count; i++) {
            now += 1000 / 60;
            window.__beforeFrame?.();
            for (const [id, timer] of [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at)) {
                if (timer.repeats) timer.at = now + timer.repeats;
                else timers.delete(id);
                if (typeof timer.f === 'function') timer.f(...timer.args);
            }
            for (const f of frames.splice(0)) f(now);
            await breathe();
        }
    };

    window.__heard = { started: 0 };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
        window.__heard.started += 1;
        return start.apply(this, args);
    };
}

/** Gives the new game `window.Jump`, once its scripts have run (jump.bleed). */
const giveJump = (page) => page.evaluate((code) => {
    Game.machine.run('jump.bleed', code);
}, fs.readFileSync(path.join(__dirname, 'jump.bleed'), 'utf8'));

module.exports = { ROOT, OLD_URL, newUrl, playwright, harness, giveJump };
