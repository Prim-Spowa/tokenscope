import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { classifyCommand } from '../src/classify.js';
import {
  DropCounter,
  collapseBlankLines,
  collapseDuplicates,
  isImportant,
  resolveCarriageReturns,
  stripAnsi,
  trimStackTraces,
} from '../src/filters/common.js';
import { filterOutput } from '../src/filters/index.js';
import { estimateTokens } from '../src/tokens.js';

// Les tests s'exécutent depuis dist/test : les exemples sont à la racine du dépôt.
const examples = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'examples', 'logs');
const log = (name: string) => readFileSync(join(examples, name), 'utf8');
const run = (name: string, command: string) => {
  const raw = log(name);
  const result = filterOutput(raw, classifyCommand(command));
  return { raw, ...result, ratio: 1 - estimateTokens(result.output) / estimateTokens(raw) };
};

test('stripAnsi retire couleurs et séquences de curseur', () => {
  assert.equal(stripAnsi('\u001B[32m✔\u001B[0m ok\u001B[2K'), '✔ ok');
});

test('resolveCarriageReturns ne garde que le dernier état d’une ligne réécrite', () => {
  assert.equal(resolveCarriageReturns('10%\r50%\r100%\nfin\r\n'), '100%\nfin\n');
});

test('isImportant repère erreurs et avertissements, pas les totaux à zéro', () => {
  assert.ok(isImportant('java.lang.NullPointerException: boom'));
  assert.ok(isImportant('TypeError: x is not a function'));
  assert.ok(isImportant('▲ [WARNING] budget exceeded'));
  assert.ok(isImportant('Chrome: Executed 5 of 9 (1 FAILED)'));
  assert.ok(!isImportant('Tests run: 4, Failures: 0, Errors: 0, Skipped: 0'));
  assert.ok(!isImportant('found 0 errors'));
  assert.ok(!isImportant('Compiling 31 source files'));
});

test('collapseDuplicates regroupe les lignes consécutives identiques', () => {
  const c = new DropCounter();
  assert.deepEqual(collapseDuplicates(['a', 'b', 'b', 'b', 'c'], c), ['a', 'b  (×3)', 'c']);
  assert.equal(c.total, 2);
});

test('collapseBlankLines laisse au plus une ligne vide', () => {
  assert.deepEqual(collapseBlankLines(['', 'a', '', '', 'b', '', '']), ['a', '', 'b']);
});

test('trimStackTraces garde le début de la pile et les « Caused by »', () => {
  const frames = Array.from({ length: 20 }, (_, i) => `\tat pkg.Class.m${i}(Class.java:${i})`);
  const c = new DropCounter();
  const out = trimStackTraces(['java.lang.IllegalStateException: x', ...frames, 'Caused by: java.io.IOException: y', ...frames.slice(0, 3)], c, 5);
  assert.equal(out.filter((l) => /^\tat /.test(l)).length, 5 + 3);
  assert.ok(out.includes('Caused by: java.io.IOException: y'));
  assert.ok(out.some((l) => l.includes('15 lignes de pile masquées')));
  assert.equal(c.total, 15);
});

test('ng build : le détail des chunks disparaît, le total et l’avertissement restent', () => {
  const r = run('ng-build.log', 'ng build');
  assert.match(r.output, /Initial total/);
  assert.match(r.output, /\[WARNING\] bundle initial exceeded maximum budget/);
  assert.match(r.output, /Application bundle generation complete/);
  assert.doesNotMatch(r.output, /dashboard-component/);
  assert.doesNotMatch(r.output, /Building\.\.\./);
  assert.ok(r.ratio > 0.7, `gain attendu > 70 %, obtenu ${Math.round(r.ratio * 100)} %`);
});

test('npm run build applique aussi le filtre Angular', () => {
  const raw = `\n> shop@1.4.0 build\n> ng build\n\n${log('ng-build.log')}`;
  const out = filterOutput(raw, classifyCommand('npm run build')).output;
  assert.doesNotMatch(out, /dashboard-component/);
  assert.doesNotMatch(out, /shop@1\.4\.0/);
  assert.match(out, /Initial total/);
});

test('ng test (Karma) : une seule ligne de progression, l’échec complet', () => {
  const r = run('ng-test.log', 'ng test --watch=false');
  assert.equal(r.output.split('\n').filter((l) => /Executed \d+ of \d+/.test(l)).length, 1);
  assert.match(r.output, /Executed 214 of 214 \(1 FAILED\)/);
  assert.match(r.output, /OrderFormComponent should disable submit when the form is invalid FAILED/);
  assert.match(r.output, /Expected false to be true/);
  assert.match(r.output, /order-form\.component\.spec\.ts:58:41/);
  assert.match(r.output, /TOTAL: 1 FAILED, 213 SUCCESS/);
  assert.doesNotMatch(r.output, /karma-server/);
  assert.ok(r.ratio > 0.9, `gain attendu > 90 %, obtenu ${Math.round(r.ratio * 100)} %`);
});

test('mvn test en échec : tout ce qui explique l’échec est conservé', () => {
  const r = run('mvn-test-failure.log', './mvnw test');
  for (const expected of [
    /\[ERROR\] Tests run: \d+, Failures: 1, Errors: 0, Skipped: 0, Time elapsed.*InvoiceServiceTest/,
    /AssertionFailedError: expected: <120\.00> but was: <100\.00>/,
    /InvoiceServiceTest\.totalIncludesVat\(InvoiceServiceTest\.java:47\)/,
    /\[ERROR\] {3}InvoiceServiceTest\.totalIncludesVat:47/,
    /BUILD FAILURE/,
    /There are test failures/,
  ]) {
    assert.match(r.output, expected);
  }
  for (const noise of [/Downloading from central/, /:: Spring Boot ::/, /HikariPool/, /^Hibernate: /m, /Running com\.example/, /NodeTestTask.*\$20/]) {
    assert.doesNotMatch(r.output, noise);
  }
  assert.ok(r.ratio > 0.85, `gain attendu > 85 %, obtenu ${Math.round(r.ratio * 100)} %`);
});

test('mvn test réussi : il reste le total, le verdict et la durée', () => {
  const r = run('mvn-test-success.log', 'mvn test');
  assert.match(r.output, /\[INFO\] Tests run: \d+, Failures: 0, Errors: 0, Skipped: 0\n/);
  assert.match(r.output, /BUILD SUCCESS/);
  assert.match(r.output, /Total time/);
  assert.ok(r.linesAfter <= 6, `sortie attendue ≤ 6 lignes, obtenu ${r.linesAfter}`);
});

test('npm ci : dépréciations et financement masqués, vulnérabilités conservées', () => {
  const r = run('npm-ci.log', 'npm ci');
  assert.doesNotMatch(r.output, /npm warn deprecated/);
  assert.doesNotMatch(r.output, /looking for funding/);
  assert.match(r.output, /added 1184 packages/);
  assert.match(r.output, /4 vulnerabilities/);
  assert.equal(r.dropped['npm-dépréciations'], 6);
});

test('logs applicatifs : DEBUG masqué, répétitions regroupées, erreur conservée', () => {
  const r = run('app.log', 'tail -n 400 api/logs/app.log');
  assert.doesNotMatch(r.output, / DEBUG /);
  assert.match(r.output, /heartbeat ok {2}\(×5, à l'horodatage près\)/);
  assert.match(r.output, /ERROR .*Could not load order 9913/);
  assert.match(r.output, /EntityNotFoundException/);
  assert.match(r.output, /Listing orders page=59/);
});

test('gradle build : tâches et rappels de dépréciation masqués, verdict conservé', () => {
  const r = run('gradle-build.log', './gradlew build');
  assert.doesNotMatch(r.output, /> Task :compileJava/);
  assert.doesNotMatch(r.output, /Deprecated Gradle features/);
  assert.doesNotMatch(r.output, /PASSED/);
  assert.match(r.output, /BUILD SUCCESSFUL in 24s/);
  assert.match(r.output, /9 actionable tasks/);
});

test('une tâche Gradle en échec n’est jamais masquée', () => {
  const out = filterOutput('> Task :compileJava UP-TO-DATE\n> Task :test FAILED\n\nFAILURE: Build failed with an exception.', classifyCommand('gradle test')).output;
  assert.match(out, /> Task :test FAILED/);
  assert.match(out, /FAILURE: Build failed/);
});

test('le pied de page annonce ce qui a été masqué et peut être désactivé', () => {
  const cls = classifyCommand('ng build');
  assert.match(filterOutput(log('ng-build.log'), cls).output, /\[tokenscope\] \d+ lignes masquées \(ng-chunks ×\d+/);
  assert.doesNotMatch(filterOutput(log('ng-build.log'), cls, { footer: false }).output, /\[tokenscope\]/);
});

test('une sortie sans bruit ressort inchangée, sans pied de page', () => {
  const raw = 'On branch main\nnothing to commit, working tree clean';
  const r = filterOutput(raw, classifyCommand('git status'));
  assert.equal(r.output, raw);
  assert.deepEqual(r.dropped, {});
});

test('une commande inconnue ne reçoit que les règles génériques', () => {
  const raw = '[INFO] ceci ressemble à Maven\n> Task :compileJava\nfin';
  assert.equal(filterOutput(raw, classifyCommand('python3 outil.py')).output, raw);
});
