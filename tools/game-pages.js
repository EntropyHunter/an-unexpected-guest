/*
 * What the tools that play the game in a browser share.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { playwright } = (() => {
    try {
        return { playwright: require('playwright') };
    } catch {
        throw new Error('This tool drives a browser: npm install --no-save playwright && npx playwright install chromium');
    }
})();

/** Puts jump.bleed into a page with the game. */
const giveJump = (page) => page.evaluate((code) => {
    Game.machine.run('jump.bleed', code);
}, fs.readFileSync(path.join(__dirname, 'jump.bleed'), 'utf8'));

module.exports = { playwright, giveJump };
