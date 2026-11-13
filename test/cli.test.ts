import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, '..', 'src', 'cli.js');
const examples = join(here, '..', '..', 'examples');

function tokenscope(args: string[], input?: string) {
  const r = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', input });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

test('--help et --version', () => {
  assert.match(tokenscope(['--help']).stdout, /tokenscope analyze/);
  assert.match(tokenscope(['--version']).stdout, /^\d+\.\d+\.\d+\n$/);
  assert.equal(tokenscope([]).status, 0);
});

test('commande inconnue : code 2 et message clair', () => {
  const r = tokenscope(['nimporte']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /commande inconnue/);
});

test('analyze --dir affiche le rapport texte', () => {
  const r = tokenscope(['analyze', '--dir', join(examples, 'sessions')]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Sessions analysées : 2/);
  assert.match(r.stdout, /Économie estimée/);
});

test('analyze --format json --out écrit un fichier exploitable', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'tokenscope-')), 'rapport.json');
  const r = tokenscope(['analyze', '--dir', join(examples, 'sessions'), '--format', 'json', '--out', out]);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).sessions, 2);
});

test('analyze sans session : code 2 et conseil', () => {
  const r = tokenscope(['analyze', '--dir', mkdtempSync(join(tmpdir(), 'tokenscope-vide-'))]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /aucune session trouvée/);
});

test('filter lit l’entrée standard et mesure sur la sortie d’erreur', () => {
  const r = tokenscope(['filter', '--as', 'mvn test'], readFileSync(join(examples, 'logs', 'mvn-test-failure.log'), 'utf8'));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /BUILD FAILURE/);
  assert.doesNotMatch(r.stdout, /Downloading from central/);
  assert.match(r.stderr, /\[tokenscope\] mvn test : [\d\s  ]+ → [\d\s  ]+ tokens \(−\d+ %\)/);
});

test('measure compare avant et après pour un fichier', () => {
  const r = tokenscope(['measure', join(examples, 'logs', 'ng-test.log'), '--as', 'ng test']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Filtre {4}: angular \/ test/);
  assert.match(r.stdout, /Lignes {4}: \d+ → \d+/);
});

test('run transmet le code de sortie et filtre la sortie', () => {
  const script = "for (let i = 0; i < 30; i++) console.log('même ligne'); console.error('Error: cassé'); process.exit(3)";
  const r = tokenscope(['run', '--', `"${process.execPath}"`, '-e', JSON.stringify(script)]);
  assert.equal(r.status, 3);
  assert.match(r.stdout, /même ligne {2}\(×30\)/);
  assert.match(r.stdout, /Error: cassé/);
  assert.match(r.stderr, /\[tokenscope\]/);
});

test('run --raw laisse la sortie intacte', () => {
  const script = "for (let i = 0; i < 5; i++) console.log('ligne')";
  const r = tokenscope(['run', '--raw', '--quiet', '--', `"${process.execPath}"`, '-e', JSON.stringify(script)]);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, 'ligne\n'.repeat(5));
  assert.equal(r.stderr, '');
});

test('run sans commande : code 2', () => {
  assert.equal(tokenscope(['run', '--']).status, 2);
});
