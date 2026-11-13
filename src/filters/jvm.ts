/** Filtres pour l'écosystème Java : Maven, Gradle et les logs Spring Boot. */
import { DropCounter, dropWhere, isImportant } from './common.js';

// 2026-11-12T10:15:30.123+01:00  INFO 4242 --- [main] o.s.b.w.e.tomcat.TomcatWebServer : …
const SPRING_LOG = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[.,]\d+\S*\s+(TRACE|DEBUG|INFO)\b/;
const SPRING_BANNER = /^[\s._/\\()'|=,`-]{12,}$|:: Spring Boot ::/;
const HIBERNATE_SQL = /^Hibernate: /;

export function springLogFilter(lines: string[], counter: DropCounter): string[] {
  return dropWhere(lines, counter, (line) => {
    if (SPRING_BANNER.test(line)) return 'spring-bannière';
    if (HIBERNATE_SQL.test(line)) return 'hibernate-sql';
    if (SPRING_LOG.test(line) && !isImportant(line)) return 'spring-log-info';
    return null;
  });
}

// Lignes [INFO] que l'on garde toujours : le verdict et les totaux.
const MAVEN_KEEP = /^\[INFO\] (BUILD (SUCCESS|FAILURE)|Total time:|Tests run: \d+, Failures: \d+, Errors: \d+, Skipped: \d+\s*$|Reactor Summary|.*\b(FAILURE|SKIPPED)\b)/;
const MAVEN_DOWNLOAD = /^(\[INFO\] )?(Downloading|Downloaded) from |^Progress \(\d+\)|^(Downloading|Downloaded): /;

export function mavenFilter(lines: string[], counter: DropCounter): string[] {
  return dropWhere(lines, counter, (line) => {
    if (MAVEN_DOWNLOAD.test(line)) return 'maven-téléchargements';
    if (line.startsWith('[INFO]')) {
      if (MAVEN_KEEP.test(line)) return null;
      return 'maven-info';
    }
    // Résultat par classe de test quand tout passe (Surefire).
    if (/^Tests run: \d+, Failures: 0, Errors: 0, Skipped: \d+, Time elapsed.* in /.test(line)) return 'maven-tests-ok';
    if (/^Running [\w.$]+$/.test(line)) return 'maven-tests-ok';
    return null;
  });
}

const GRADLE_TASK = /^> Task :\S+( (UP-TO-DATE|NO-SOURCE|FROM-CACHE|SKIPPED))?$/;
const GRADLE_NOISE =
  /^(Starting a Gradle Daemon|Daemon will be stopped|Welcome to Gradle|Here are the highlights|For more details see|To honour the JVM settings|> (Configure project|Connecting to Daemon|Starting Daemon|IDLE)|Download(ing)? https?:|Deprecated Gradle features were used|You can use '--warning-mode all'|For more on this, please refer to|See https:\/\/docs\.gradle\.org)/;

export function gradleFilter(lines: string[], counter: DropCounter): string[] {
  return dropWhere(lines, counter, (line) => {
    if (GRADLE_TASK.test(line)) return 'gradle-tâches';
    if (GRADLE_NOISE.test(line)) return 'gradle-bruit';
    // Tests qui passent, quand le projet active testLogging.
    if (/^\S.* > .* PASSED$/.test(line)) return 'gradle-tests-ok';
    return null;
  });
}
