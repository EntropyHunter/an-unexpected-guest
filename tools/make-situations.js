// Makes the editor's ready situations from the story: for every chapter a new game in which everything before it is
// already settled, the same as the jumps of the debug menu (scripts/engine/debugMenu.krew) make.
//
//   node make-situations.js <translated data/story.json> <situations.json>
'use strict';
const fs = require('fs');

/** A stage without a chapter number is the last of its chapters. */
function chapterOf(stages, stage) {
  if (stage.chapter !== undefined) return stage.chapter;
  const numbers = stages.filter((other) => other.stage === stage.stage && other.chapter !== undefined).map((other) => other.chapter);
  return numbers.length ? Math.max(...numbers) + 1 : undefined;
}

function matches(value, pattern) {
  const [, sign, text] = String(pattern).match(/^(<=|>=|!=|<|>)?(.*)$/);
  if (!sign) return value === pattern;
  const wanted = text !== '' && !isNaN(text) ? Number(text) : text;
  const tests = { '<': value < wanted, '>': value > wanted, '<=': value <= wanted, '>=': value >= wanted, '!=': value !== wanted };
  return tests[sign];
}

/** Changes the state so that a condition of the story is met. */
function fulfil(condition, state) {
  if (!condition) return;
  for (const thing of condition.has ?? []) state.things[thing] ||= 1;
  for (const incident of condition.was ?? []) state.flags[incident] ||= 1;
  for (const [flag, pattern] of Object.entries(condition.flags ?? {})) {
    if (matches(state.flags[flag], pattern)) continue;
    const [, sign, amount] = String(pattern).match(/^(\D*)(.*)$/);
    state.flags[flag] = Number(amount) + (sign === '>' ? 1 : sign === '<' ? -1 : 0);
  }
  if (condition.any) fulfil(condition.any[0], state);
}

function situations(story) {
  const open = story.stages.filter((stage) => !stage.when);
  const order = (stage) => stage.stage * 100 + (chapterOf(story.stages, stage) || 0);
  const stages = open.sort((a, b) => order(a) - order(b));
  const settled = { flags: {}, things: {} };
  return stages.map((stage) => {
    const chapter = chapterOf(story.stages, stage);
    const state = { stage: stage.stage, ...(chapter !== undefined && { chapter }), scene: 'house', ...structuredClone(settled) };
    for (const goal of stage.goals) fulfil(goal.finished, settled);
    return { name: `${stage.stage}${chapter === undefined ? '' : `.${chapter}`}`, title: stage.title, state };
  });
}

const [story, out] = process.argv.slice(2);
if (!story || !out) {
  console.error('Użycie: make-situations.js <story.json> <situations.json>');
  process.exit(2);
}
const list = situations(JSON.parse(fs.readFileSync(story, 'utf8')));
fs.mkdirSync(require('path').dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(list, null, 1)}\n`);
console.log(`sytuacji: ${list.length}`);
