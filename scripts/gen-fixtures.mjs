// Génère les exemples du dossier examples/ : des sorties de commandes typiques d'un
// projet Angular + Spring Boot, et deux sessions Claude Code qui les contiennent.
//
// Ces sorties sont synthétiques : elles imitent la forme des vraies (Angular CLI,
// Karma, Maven/Surefire, Spring Boot, npm, Gradle) pour la démo et les tests.
// Le script est déterministe : le relancer redonne exactement les mêmes fichiers.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'examples');
const pad = (n, w = 2) => String(n).padStart(w, '0');

// Générateur pseudo-aléatoire à graine fixe.
let seed = 42;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};
const hash = () => Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ234567'[Math.floor(rnd() * 30)]).join('');

/* ---------- ng build ---------- */
function ngBuild() {
  const out = ['❯ Building...', '✔ Building...'];
  out.push('Initial chunk files   | Names                    |  Raw size | Estimated transfer size');
  const initial = [
    ['main', 412.31, 98.12],
    ['chunk', 188.77, 54.02],
    ['polyfills', 34.58, 11.33],
    ['styles', 22.9, 4.81],
  ];
  for (const [name, raw, gz] of initial) {
    const file = `${name}-${hash()}.${name === 'styles' ? 'css' : 'js'}`;
    out.push(`${file.padEnd(21)} | ${String(name === 'chunk' ? '-' : name).padEnd(24)} | ${`${raw.toFixed(2)} kB`.padStart(9)} | ${`${gz.toFixed(2)} kB`.padStart(23)}`);
  }
  out.push('');
  out.push(`${''.padEnd(21)} | ${'Initial total'.padEnd(24)} | ${'658.56 kB'.padStart(9)} | ${'168.28 kB'.padStart(23)}`);
  out.push('');
  out.push('Lazy chunk files      | Names                    |  Raw size | Estimated transfer size');
  const features = ['dashboard', 'orders', 'order-detail', 'customers', 'customer-form', 'invoices', 'settings', 'profile', 'reports', 'admin', 'login', 'signup', 'catalog', 'product-detail', 'cart', 'checkout', 'help', 'notifications', 'search', 'audit-log'];
  for (const f of features) {
    for (const suffix of ['component', 'routes']) {
      const raw = 4 + rnd() * 60;
      out.push(`${`chunk-${hash()}.js`.padEnd(21)} | ${`${f}-${suffix}`.padEnd(24)} | ${`${raw.toFixed(2)} kB`.padStart(9)} | ${`${(raw / 3.4).toFixed(2)} kB`.padStart(23)}`);
    }
  }
  out.push('');
  out.push('Application bundle generation complete. [8.412 seconds]');
  out.push('');
  out.push('▲ [WARNING] bundle initial exceeded maximum budget. Budget 500.00 kB was not met by 158.56 kB with a total of 658.56 kB.');
  out.push('');
  out.push('Output location: /work/shop/frontend/dist/shop');
  return out.join('\n');
}

/* ---------- ng test (Karma) ---------- */
function ngTest() {
  const out = [
    '13 11 2026 10:02:11.104:INFO [karma-server]: Karma v6.4.4 server started at http://localhost:9876/',
    '13 11 2026 10:02:11.106:INFO [launcher]: Launching browsers ChromeHeadless with concurrency unlimited',
    '13 11 2026 10:02:11.110:INFO [launcher]: Starting browser ChromeHeadless',
    '13 11 2026 10:02:12.482:INFO [Chrome Headless 130.0.0.0 (Linux x86_64)]: Connected on socket 4Fq1 with id 55120133',
  ];
  const total = 214;
  const browser = 'Chrome Headless 130.0.0.0 (Linux x86_64)';
  let failed = 0;
  for (let i = 1; i <= total; i++) {
    if (i === 137) {
      failed = 1;
      out.push(`${browser} OrderFormComponent should disable submit when the form is invalid FAILED`);
      out.push('\tError: Expected false to be true.');
      out.push('\t    at <Jasmine>');
      out.push('\t    at UserContext.apply (src/app/orders/order-form.component.spec.ts:58:41)');
      for (const f of ['_ZoneDelegate.invoke', 'ProxyZoneSpec.onInvoke', '_ZoneDelegate.invoke', 'ZoneImpl.run', 'runInTestZone', 'UserContext.<anonymous>', 'QueueRunner.run', 'QueueRunner.execute', 'queueRunnerFactory', 'TreeProcessor.execute']) {
        out.push(`\t    at ${f} (node_modules/zone.js/fesm2015/zone-testing.js:${200 + Math.floor(rnd() * 1800)}:${10 + Math.floor(rnd() * 40)})`);
      }
    }
    const state = failed ? `(${failed} FAILED)` : 'SUCCESS';
    out.push(`${browser}: Executed ${i} of ${total} ${state} (${(i * 0.021).toFixed(3)} secs / ${(i * 0.018).toFixed(3)} secs)`);
  }
  out.push(`TOTAL: 1 FAILED, ${total - 1} SUCCESS`);
  return out.join('\n');
}

/* ---------- Spring Boot ---------- */
const BANNER = [
  '  .   ____          _            __ _ _',
  " /\\\\ / ___'_ __ _ _(_)_ __  __ _ \\ \\ \\ \\",
  "( ( )\\___ | '_ | '_| | '_ \\/ _` | \\ \\ \\ \\",
  " \\\\/  ___)| |_)| | | | | || (_| |  ) ) ) )",
  "  '  |____| .__|_| |_|_| |_\\__, | / / / /",
  ' =========|_|==============|___/=/_/_/_/',
  ' :: Spring Boot ::                (v4.1.2)',
];
const SPRING_MSGS = [
  ['o.s.d.r.c.RepositoryConfigurationDelegate', 'Bootstrapping Spring Data JPA repositories in DEFAULT mode.'],
  ['o.s.d.r.c.RepositoryConfigurationDelegate', 'Finished Spring Data repository scanning in 61 ms. Found 9 JPA repository interfaces.'],
  ['o.s.b.w.e.tomcat.TomcatWebServer', 'Tomcat initialized with port 0 (http)'],
  ['o.apache.catalina.core.StandardService', 'Starting service [Tomcat]'],
  ['o.a.c.c.C.[Tomcat].[localhost].[/]', 'Initializing Spring embedded WebApplicationContext'],
  ['com.zaxxer.hikari.HikariDataSource', 'HikariPool-1 - Starting...'],
  ['com.zaxxer.hikari.pool.HikariPool', 'HikariPool-1 - Added connection conn0: url=jdbc:h2:mem:testdb user=SA'],
  ['com.zaxxer.hikari.HikariDataSource', 'HikariPool-1 - Start completed.'],
  ['o.hibernate.jpa.internal.util.LogHelper', 'HHH000204: Processing PersistenceUnitInfo [name: default]'],
  ['org.hibernate.Version', 'HHH000412: Hibernate ORM core version 7.1.4.Final'],
  ['o.s.o.j.p.SpringPersistenceUnitInfo', 'No LoadTimeWeaver setup: ignoring JPA class transformer'],
  ['j.LocalContainerEntityManagerFactoryBean', "Initialized JPA EntityManagerFactory for persistence unit 'default'"],
  ['o.s.b.a.e.web.EndpointLinksResolver', 'Exposing 3 endpoints beneath base path \'/actuator\''],
  ['o.s.b.w.e.tomcat.TomcatWebServer', 'Tomcat started on port 49152 (http) with context path \'/\''],
];
let clock = 0;
const ts = () => {
  clock += 7 + Math.floor(rnd() * 90);
  const s = Math.floor(clock / 1000);
  return `2026-11-13T10:${pad(4 + Math.floor(s / 60))}:${pad(s % 60)}.${pad(clock % 1000, 3)}+01:00`;
};
const springLine = (level, logger, msg) => `${ts()} ${level.padStart(5)} 48211 --- [shop-api] [           main] ${logger.padEnd(40)} : ${msg}`;

function springStartup(testClass) {
  const out = [...BANNER, ''];
  out.push(springLine('INFO', `c.e.shop.${testClass}`, `Starting ${testClass} using Java 21.0.5 with PID 48211 (started by dev in /work/shop/api)`));
  out.push(springLine('INFO', `c.e.shop.${testClass}`, 'No active profile set, falling back to 1 default profile: "default"'));
  for (const [logger, msg] of SPRING_MSGS) out.push(springLine('INFO', logger, msg));
  out.push(springLine('INFO', `c.e.shop.${testClass}`, `Started ${testClass} in 3.${Math.floor(rnd() * 900)} seconds (process running for 4.2)`));
  return out;
}

/* ---------- mvn test ---------- */
function mvnTest({ failing }) {
  clock = 0;
  const out = ['[INFO] Scanning for projects...'];
  const deps = ['spring-boot-starter-web', 'spring-boot-starter-data-jpa', 'spring-boot-starter-validation', 'spring-boot-starter-actuator', 'spring-boot-starter-test', 'h2', 'jackson-databind', 'hibernate-core', 'junit-jupiter', 'mockito-core', 'assertj-core', 'byte-buddy'];
  for (const d of deps) {
    for (const ext of ['pom', 'jar']) {
      const url = `https://repo.maven.apache.org/maven2/org/example/${d}/4.1.2/${d}-4.1.2.${ext}`;
      out.push(`[INFO] Downloading from central: ${url}`);
      out.push(`[INFO] Downloaded from central: ${url} (${(2 + rnd() * 900).toFixed(1)} kB at ${(0.4 + rnd() * 8).toFixed(1)} MB/s)`);
    }
  }
  out.push('[INFO] ', '[INFO] ------------------------< com.example:shop-api >------------------------', '[INFO] Building shop-api 1.4.0-SNAPSHOT', '[INFO]   from pom.xml', '[INFO] --------------------------------[ jar ]---------------------------------', '[INFO] ');
  for (const [plugin, msgs] of [
    ['resources:3.3.1:resources (default-resources) @ shop-api', ['Copying 1 resource from src/main/resources to target/classes', 'Copying 6 resources from src/main/resources to target/classes']],
    ['compiler:3.14.0:compile (default-compile) @ shop-api', ['Nothing to compile - all classes are up to date.']],
    ['resources:3.3.1:testResources (default-testResources) @ shop-api', ['Copying 2 resources from src/test/resources to target/test-classes']],
    ['compiler:3.14.0:testCompile (default-testCompile) @ shop-api', ['Recompiling the module because of changed source code.', 'Compiling 31 source files with javac [debug parameters release 21] to target/test-classes']],
    ['surefire:3.5.2:test (default-test) @ shop-api', ['Using auto detected provider org.apache.maven.surefire.junitplatform.JUnitPlatformProvider']],
  ]) {
    out.push(`[INFO] --- ${plugin} ---`);
    for (const m of msgs) out.push(`[INFO] ${m}`);
    out.push('[INFO] ');
  }
  out.push('[INFO] -------------------------------------------------------', '[INFO]  T E S T S', '[INFO] -------------------------------------------------------');

  const classes = ['OrderControllerTest', 'OrderServiceTest', 'OrderRepositoryTest', 'CustomerControllerTest', 'CustomerServiceTest', 'InvoiceServiceTest', 'InvoiceControllerTest', 'CatalogControllerTest', 'CatalogServiceTest', 'PriceCalculatorTest', 'StockServiceTest', 'AuthControllerTest', 'JwtFilterTest', 'ShopApplicationTests'];
  let total = 0;
  for (const c of classes) {
    const fqn = `com.example.shop.${c}`;
    const n = 3 + Math.floor(rnd() * 9);
    total += n;
    out.push(`[INFO] Running ${fqn}`);
    const integration = /Controller|Repository|Application/.test(c);
    if (integration) {
      out.push(...springStartup(c));
      for (let q = 0; q < 6; q++) out.push(`Hibernate: select o1_0.id,o1_0.created_at,o1_0.customer_id,o1_0.status,o1_0.total from orders o1_0 where o1_0.id=?`);
    }
    if (failing && c === 'InvoiceServiceTest') {
      out.push(`[ERROR] Tests run: ${n}, Failures: 1, Errors: 0, Skipped: 0, Time elapsed: 0.412 s <<< FAILURE! -- in ${fqn}`);
      out.push(`[ERROR] ${fqn}.totalIncludesVat -- Time elapsed: 0.031 s <<< FAILURE!`);
      out.push('org.opentest4j.AssertionFailedError: expected: <120.00> but was: <100.00>');
      out.push('\tat org.junit.jupiter.api.AssertionFailureBuilder.build(AssertionFailureBuilder.java:151)');
      out.push('\tat org.junit.jupiter.api.AssertEquals.failNotEqual(AssertEquals.java:197)');
      out.push('\tat org.junit.jupiter.api.AssertEquals.assertEquals(AssertEquals.java:182)');
      out.push('\tat org.junit.jupiter.api.Assertions.assertEquals(Assertions.java:1156)');
      out.push('\tat com.example.shop.InvoiceServiceTest.totalIncludesVat(InvoiceServiceTest.java:47)');
      for (let k = 0; k < 34; k++) out.push(`\tat org.junit.platform.engine.support.hierarchical.NodeTestTask.lambda$executeRecursively$${k}(NodeTestTask.java:${100 + k * 3})`);
      out.push('');
    } else {
      out.push(`[INFO] Tests run: ${n}, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: ${(0.05 + rnd() * 4).toFixed(3)} s -- in ${fqn}`);
    }
  }
  out.push('[INFO] ', '[INFO] Results:', '[INFO] ');
  if (failing) {
    out.push('[ERROR] Failures: ', '[ERROR]   InvoiceServiceTest.totalIncludesVat:47 expected: <120.00> but was: <100.00>', '[INFO] ');
    out.push(`[ERROR] Tests run: ${total}, Failures: 1, Errors: 0, Skipped: 0`);
    out.push('[INFO] ', '[INFO] ------------------------------------------------------------------------', '[INFO] BUILD FAILURE', '[INFO] ------------------------------------------------------------------------', '[INFO] Total time:  41.870 s', '[INFO] Finished at: 2026-11-13T10:06:12+01:00', '[INFO] ------------------------------------------------------------------------');
    out.push('[ERROR] Failed to execute goal org.apache.maven.plugins:maven-surefire-plugin:3.5.2:test (default-test) on project shop-api: There are test failures.');
    out.push('[ERROR] ', '[ERROR] See /work/shop/api/target/surefire-reports for the individual test results.', '[ERROR] -> [Help 1]');
  } else {
    out.push(`[INFO] Tests run: ${total}, Failures: 0, Errors: 0, Skipped: 0`);
    out.push('[INFO] ', '[INFO] ------------------------------------------------------------------------', '[INFO] BUILD SUCCESS', '[INFO] ------------------------------------------------------------------------', '[INFO] Total time:  39.204 s', '[INFO] Finished at: 2026-11-13T10:09:40+01:00', '[INFO] ------------------------------------------------------------------------');
  }
  return out.join('\n');
}

/* ---------- npm ci ---------- */
function npmCi() {
  const out = [];
  for (const [p, why] of [
    ['inflight@1.0.6', 'This module is not supported, and leaks memory.'],
    ['rimraf@3.0.2', 'Rimraf versions prior to v4 are no longer supported'],
    ['glob@7.2.3', 'Glob versions prior to v9 are no longer supported'],
    ['@humanwhocodes/config-array@0.13.0', 'Use @eslint/config-array instead'],
    ['@humanwhocodes/object-schema@2.0.3', 'Use @eslint/object-schema instead'],
    ['eslint@8.57.1', 'This version is no longer supported.'],
  ]) {
    out.push(`npm warn deprecated ${p}: ${why}`);
  }
  out.push('', 'added 1184 packages, and audited 1185 packages in 38s', '', '176 packages are looking for funding', '  run `npm fund` for details', '', '4 vulnerabilities (1 low, 3 moderate)', '', 'To address all issues, run:', '  npm audit fix', '', 'Run `npm audit` for details.');
  return out.join('\n');
}

/* ---------- logs applicatifs ---------- */
function appLog() {
  clock = 0;
  const out = [];
  for (let i = 0; i < 60; i++) {
    out.push(springLine('DEBUG', 'o.s.web.servlet.DispatcherServlet', `GET "/api/orders?page=${i}", parameters={masked}`));
    out.push(springLine('INFO', 'c.e.shop.orders.OrderController', `Listing orders page=${i} size=20`));
    if (i % 4 === 0) for (let k = 0; k < 5; k++) out.push(springLine('INFO', 'c.e.shop.health.Heartbeat', 'heartbeat ok'));
    if (i === 41) {
      out.push(springLine('ERROR', 'c.e.shop.orders.OrderService', 'Could not load order 9913'));
      out.push('jakarta.persistence.EntityNotFoundException: Unable to find com.example.shop.orders.Order with id 9913');
      for (let k = 0; k < 22; k++) out.push(`\tat org.hibernate.internal.SessionImpl.frame${k}(SessionImpl.java:${900 + k})`);
    }
  }
  return out.join('\n');
}

/* ---------- gradle build ---------- */
function gradleBuild() {
  const out = ['Starting a Gradle Daemon (subsequent builds will be faster)'];
  for (const t of ['compileJava', 'processResources', 'classes', 'resolveMainClassName', 'bootJar', 'jar', 'assemble', 'compileTestJava', 'processTestResources', 'testClasses']) {
    out.push(`> Task :${t}${rnd() > 0.5 ? ' UP-TO-DATE' : ''}`);
  }
  out.push('> Task :test', '', 'OrderServiceTest > appliesDiscount() PASSED', 'OrderServiceTest > rejectsEmptyCart() PASSED', 'PriceCalculatorTest > roundsHalfUp() PASSED', '', '> Task :check', '> Task :build', '');
  out.push('Deprecated Gradle features were used in this build, making it incompatible with Gradle 10.0.', '', "You can use '--warning-mode all' to show the individual deprecation warnings and determine if they come from your own scripts or plugins.", '', 'For more on this, please refer to https://docs.gradle.org/9.2/userguide/command_line_interface.html#sec:command_line_warnings in the Gradle documentation.', '');
  out.push('BUILD SUCCESSFUL in 24s', '9 actionable tasks: 5 executed, 4 up-to-date');
  return out.join('\n');
}

/* ---------- écriture des journaux ---------- */
const logs = {
  'ng-build.log': ngBuild(),
  'ng-test.log': ngTest(),
  'mvn-test-failure.log': mvnTest({ failing: true }),
  'mvn-test-success.log': mvnTest({ failing: false }),
  'npm-ci.log': npmCi(),
  'app.log': appLog(),
  'gradle-build.log': gradleBuild(),
};
mkdirSync(join(root, 'logs'), { recursive: true });
for (const [name, text] of Object.entries(logs)) writeFileSync(join(root, 'logs', name), `${text}\n`);

/* ---------- sessions Claude Code ---------- */
function session(id, steps) {
  const lines = [];
  let n = 0;
  let minute = 0;
  const stamp = () => `2026-11-13T09:${pad(minute++ % 60)}:00.000Z`;
  lines.push({ type: 'user', sessionId: id, timestamp: stamp(), cwd: '/work/shop', message: { role: 'user', content: 'Corrige le calcul de TVA des factures et vérifie que tout passe.' } });
  for (const [tool, input, output, isError] of steps) {
    const toolId = `toolu_${id.slice(0, 4)}${pad(++n, 4)}`;
    lines.push({ type: 'assistant', sessionId: id, timestamp: stamp(), cwd: '/work/shop', message: { role: 'assistant', content: [{ type: 'tool_use', id: toolId, name: tool, input }] } });
    // Claude Code renvoie le résultat soit en chaîne, soit en liste de blocs texte : les deux formes sont représentées.
    const content = n % 2 ? output : [{ type: 'text', text: output }];
    lines.push({ type: 'user', sessionId: id, timestamp: stamp(), cwd: '/work/shop', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolId, content, ...(isError ? { is_error: true } : {}) }] } });
  }
  lines.push({ type: 'assistant', sessionId: id, timestamp: stamp(), cwd: '/work/shop', message: { role: 'assistant', content: [{ type: 'text', text: 'Le calcul est corrigé et les tests passent.' }] } });
  return `${lines.map((l) => JSON.stringify(l)).join('\n')}\n`;
}

const javaFile = Array.from({ length: 60 }, (_, i) => `${String(i + 1).padStart(4)}\t    // ligne ${i + 1} de InvoiceService.java`).join('\n');
const gitStatus = 'On branch fix/invoice-vat\nChanges not staged for commit:\n\tmodified:   api/src/main/java/com/example/shop/InvoiceService.java\n';
const gitDiff = 'diff --git a/api/src/main/java/com/example/shop/InvoiceService.java b/api/src/main/java/com/example/shop/InvoiceService.java\n@@ -41,7 +41,7 @@\n-    return net;\n+    return net.multiply(VAT_FACTOR);\n';

const bash = (command, output, isError = false) => ['Bash', { command }, output, isError];

mkdirSync(join(root, 'sessions'), { recursive: true });
writeFileSync(
  join(root, 'sessions', 'a1b2c3d4-backend.jsonl'),
  session('a1b2c3d4-backend', [
    bash('git status', gitStatus),
    ['Read', { file_path: '/work/shop/api/src/main/java/com/example/shop/InvoiceService.java' }, javaFile, false],
    ['Grep', { pattern: 'VAT_FACTOR', path: 'api/src' }, 'api/src/main/java/com/example/shop/InvoiceService.java:12:  private static final BigDecimal VAT_FACTOR = new BigDecimal("1.20");', false],
    bash('cd api && ./mvnw test', logs['mvn-test-failure.log'], true),
    ['Edit', { file_path: '/work/shop/api/src/main/java/com/example/shop/InvoiceService.java' }, 'The file has been updated successfully.', false],
    bash('cd api && ./mvnw test', logs['mvn-test-success.log']),
    bash('git diff', gitDiff),
    bash('tail -n 400 api/logs/app.log', logs['app.log']),
    bash('cd api && ./mvnw -q -DskipTests package', ''),
    bash('./gradlew build', logs['gradle-build.log']),
  ]),
);
writeFileSync(
  join(root, 'sessions', 'e5f6a7b8-frontend.jsonl'),
  session('e5f6a7b8-frontend', [
    bash('cd frontend && npm ci', logs['npm-ci.log']),
    bash('cd frontend && ng build', logs['ng-build.log']),
    ['Read', { file_path: '/work/shop/frontend/src/app/orders/order-form.component.ts' }, javaFile.replaceAll('InvoiceService.java', 'order-form.component.ts'), false],
    bash('cd frontend && ng test --watch=false --browsers=ChromeHeadless', logs['ng-test.log'], true),
    bash('cd frontend && ng test --watch=false --browsers=ChromeHeadless', logs['ng-test.log'], true),
    bash('cd frontend && npm run build', `\n> shop@1.4.0 build\n> ng build\n\n${logs['ng-build.log']}`),
    bash('ls frontend/src/app/orders', 'order-form.component.html\norder-form.component.spec.ts\norder-form.component.ts\norders.routes.ts'),
    bash('git status', gitStatus),
  ]),
);

console.log(`Exemples écrits dans ${root}`);
