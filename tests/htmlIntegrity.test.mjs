import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const htmlPath = path.resolve(process.cwd(), 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

test('index.html DOM integrity', async (t) => {
  await t.test('has zero duplicate element IDs', () => {
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    const seen = new Set();
    const duplicates = [];
    for (const id of ids) {
      if (seen.has(id)) duplicates.push(id);
      seen.add(id);
    }
    assert.deepEqual(duplicates, [], `Duplicate IDs found in index.html: ${duplicates.join(', ')}`);
  });

  await t.test('has balanced structural HTML tags', () => {
    for (const tag of ['div', 'button', 'span', 'header', 'footer', 'section', 'aside', 'ul', 'li']) {
      const opens = (html.match(new RegExp(`<${tag}\\b`, 'g')) || []).length;
      const closes = (html.match(new RegExp(`</${tag}>`, 'g')) || []).length;
      assert.equal(opens, closes, `Unbalanced <${tag}> tags: ${opens} open vs ${closes} close`);
    }
  });

  await t.test('keeps all modals as direct top-level children of <body>', () => {
    let depth = 0;
    const modalDepths = {};
    const expectedModals = [
      'modal-security',
      'modal-lobby',
      'modal-room-staging',
      'modal-roulette',
      'modal-settings',
      'modal-victory',
      'modal-error-dialog',
    ];
    const tokenRe = /<div\b[^>]*>|<\/div>/g;
    let match;
    while ((match = tokenRe.exec(html)) !== null) {
      const tok = match[0];
      if (tok.startsWith('</div')) {
        depth--;
      } else {
        const idMatch = tok.match(/\bid="(modal-[^"]+)"/);
        if (idMatch && expectedModals.includes(idMatch[1])) {
          modalDepths[idMatch[1]] = depth;
        }
        depth++;
      }
    }
    assert.equal(depth, 0, 'Final <div> nesting depth must return to 0');
    for (const id of expectedModals) {
      assert.equal(modalDepths[id], 0, `#${id} must be a direct child of <body> (depth 0), found depth ${modalDepths[id]}`);
    }
  });
});
