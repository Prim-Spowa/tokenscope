import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { analyze } from '../src/analyze.js';
import { renderJson, renderMarkdown, renderText } from '../src/report.js';
import { estimateTokens } from '../src/tokens.js';
import { encodeProjectPath, findSessionFiles, parseSession, readSessions } from '../src/transcripts.js';

const sessionsDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'examples', 'sessions');

test('estimateTokens : règle caractères / ratio, arrondie au supérieur', () => {
  assert.equal(estimateTokens(''), 0);
  assert.equal(estimateTokens('abcdefg'), 2);
  assert.equal(estimateTokens('abcdefgh', 4), 2);
  assert.throws(() => estimateTokens('abc', 0));
});

test('encodeProjectPath reproduit le nommage des dossiers de Claude Code', () => {
  // Sous Windows, le chemin est résolu avec sa lettre de lecteur : "D:\\home\\…" devient "D--home-…".
  assert.match(encodeProjectPath('/home/ali/dev/shop_api'), /^(?:[A-Za-z]-)?-home-ali-dev-shop-api$/);
});

test('parseSession relie chaque tool_use à son tool_result', () => {
  const lines = [
    { type: 'assistant', message: { content: [{ type: 'text', text: 'Je lance le build.' }, { type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'ng build' } }] } },
    { type: 'user', timestamp: '2026-11-13T09:00:00Z', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't2', name: 'Read', input: { file_path: 'a.ts' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't2', content: [{ type: 'text', text: 'ligne 1' }, { type: 'image', source: {} }, { type: 'text', text: 'ligne 2' }], is_error: true }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'inconnu', content: 'orphelin' }] } },
    { type: 'user', message: { content: 'message texte simple' } },
  ];
  const text = ['ligne illisible {', ...lines.map((l) => JSON.stringify(l)), ''].join('\n');
  assert.deepEqual(parseSession(text, 's1'), [
    { sessionId: 's1', timestamp: '2026-11-13T09:00:00Z', toolName: 'Bash', command: 'ng build', output: 'ok', isError: false },
    { sessionId: 's1', timestamp: undefined, toolName: 'Read', command: undefined, output: 'ligne 1\nligne 2', isError: true },
  ]);
});

test('findSessionFiles trouve les sessions d’exemple', () => {
  const { files } = findSessionFiles({ dir: sessionsDir });
  assert.equal(files.length, 2);
  assert.equal(findSessionFiles({ dir: sessionsDir, sinceDays: 100000 }).files.length, 2);
});

test('analyze : totaux cohérents et tri par coût décroissant', () => {
  const runs = readSessions(findSessionFiles({ dir: sessionsDir }).files);
  const a = analyze(runs);

  assert.equal(a.sessions, 2);
  assert.equal(a.shell.runs, runs.filter((r) => r.command !== undefined).length);
  const sum = (key: 'tokensBefore' | 'tokensAfter' | 'runs', rows: typeof a.shell.byCategory) => rows.reduce((t, r) => t + r[key], 0);
  for (const rows of [a.shell.byCategory, a.shell.byCommand]) {
    assert.equal(sum('tokensBefore', rows), a.shell.tokensBefore);
    assert.equal(sum('tokensAfter', rows), a.shell.tokensAfter);
    assert.equal(sum('runs', rows), a.shell.runs);
    assert.deepEqual(rows.map((r) => r.tokensBefore), [...rows.map((r) => r.tokensBefore)].sort((x, y) => y - x));
    for (const r of rows) assert.ok(r.tokensAfter <= r.tokensBefore, `${r.label} : le filtre ne doit jamais coûter plus`);
  }

  assert.equal(a.shell.byCategory[0]!.key, 'test');
  assert.ok(a.shell.savedRatio > 0.8, `gain global attendu > 80 %, obtenu ${Math.round(a.shell.savedRatio * 100)} %`);
  assert.deepEqual(a.otherTools.map((o) => o.name).sort(), ['Edit', 'Grep', 'Read']);
  assert.ok((a.rules['maven-info'] ?? 0) > 0);
});

test('les trois formats de rapport contiennent les mêmes chiffres clés', () => {
  const a = analyze(readSessions(findSessionFiles({ dir: sessionsDir }).files));
  const text = renderText(a);
  const md = renderMarkdown(a);
  assert.match(text, /Par famille de commandes/);
  assert.match(text, /mvn test/);
  assert.match(md, /^# Rapport TokenScope/);
  assert.match(md, /\| `mvn test` \| 2 \|/);
  assert.equal(JSON.parse(renderJson(a)).shell.tokensBefore, a.shell.tokensBefore);
});

test('analyze sans aucune commande shell ne plante pas', () => {
  const a = analyze([]);
  assert.equal(a.shell.runs, 0);
  assert.match(renderText(a), /Aucune commande shell/);
});
