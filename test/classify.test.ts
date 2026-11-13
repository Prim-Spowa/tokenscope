import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyCommand, splitSegments } from '../src/classify.js';

const cases: [string, string, string, string][] = [
  // commande, famille, outil, libellé
  ['ng build', 'build', 'angular', 'ng build'],
  ['ng build --configuration production', 'build', 'angular', 'ng build'],
  ['ng test --watch=false --browsers=ChromeHeadless', 'test', 'angular', 'ng test'],
  ['npx ng lint', 'lint', 'angular', 'ng lint'],
  ['cd frontend && ng build | tail -50', 'build', 'angular', 'ng build'],
  ['CI=true npm test', 'test', 'npm', 'npm test'],
  ['npm run build', 'build', 'npm', 'npm run build'],
  ['npm run test:e2e', 'test', 'npm', 'npm run test:e2e'],
  ['npm run lint', 'lint', 'npm', 'npm run lint'],
  ['npm ci', 'install', 'npm', 'npm install'],
  ['pnpm install', 'install', 'npm', 'pnpm install'],
  ['npx cypress run --spec cypress/e2e/login.cy.ts', 'test', 'cypress', 'cypress run'],
  ['mvn test', 'test', 'maven', 'mvn test'],
  ['./mvnw -q -DskipTests package', 'build', 'maven', 'mvn package'],
  ['cd api && ./mvnw clean verify', 'test', 'maven', 'mvn clean verify'],
  ['.\\mvnw.cmd test', 'test', 'maven', 'mvn test'],
  ['mvn dependency:tree', 'install', 'maven', 'mvn dependency:tree'],
  ['./gradlew build', 'build', 'gradle', 'gradle build'],
  ['gradle :api:test --info', 'test', 'gradle', 'gradle :api:test'],
  ['git status', 'git', 'git', 'git status'],
  ['docker compose logs api', 'logs', 'docker', 'docker logs'],
  ['tail -n 200 logs/app.log', 'logs', 'shell', 'tail'],
  ['cat target/app.log | grep ERROR', 'logs', 'shell', 'cat *.log'],
  ['cat pom.xml', 'read', 'shell', 'cat'],
  ['grep -rn "TODO" src', 'search', 'shell', 'grep'],
  ['python3 script.py', 'other', 'shell', 'python3'],
];

for (const [command, category, tool, label] of cases) {
  test(`classe « ${command} » en ${category} / ${tool}`, () => {
    assert.deepEqual(classifyCommand(command), { category, tool, label });
  });
}

test('une commande vide est classée « autre »', () => {
  assert.equal(classifyCommand('').category, 'other');
  assert.equal(classifyCommand('cd api').category, 'other');
});

test('splitSegments découpe sur &&, ||, ; et |', () => {
  assert.deepEqual(splitSegments('cd a && b; c || d | e'), ['cd a', 'b', 'c', 'd', 'e']);
});
