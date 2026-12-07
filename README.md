<p align="center">
  <img src="assets/logo.svg" alt="Logo tokenscope" width="96" height="96">
</p>

# TokenScope

[![CI](https://github.com/Prim-Spowa/tokenscope/actions/workflows/ci.yml/badge.svg)](https://github.com/Prim-Spowa/tokenscope/actions/workflows/ci.yml)

**Mesurer, puis réduire, les tokens que Claude Code dépense à lire la sortie de vos commandes — sur des projets Angular et Spring Boot.**

Quand Claude Code lance `ng build`, `ng test` ou `./mvnw test`, toute la sortie de la commande entre dans son contexte : barres de progression, téléchargements Maven, bannière Spring, 200 lignes « Executed 12 of 214 SUCCESS »… L'agent n'a besoin que de quelques lignes (le verdict, les erreurs, les totaux), mais il paie pour tout le reste, en tokens et en place dans sa fenêtre de contexte.

TokenScope est un outil en ligne de commande qui répond à deux questions :

1. **Où partent les tokens ?** Il relit les sessions Claude Code d'un projet et classe les commandes par coût : build, tests, logs, installation, git…
2. **Combien peut-on en économiser ?** Il applique des filtres de sortie adaptés à Angular, Karma, Maven, Gradle, Spring Boot et npm, et produit un rapport avant/après. Les mêmes filtres s'utilisent ensuite en direct, devant n'importe quelle commande.

Aucune dépendance à l'exécution, aucun appel réseau : tout se passe en local.

---

## Sommaire

- [Aperçu](#aperçu)
- [Installation](#installation)
- [Les quatre commandes](#les-quatre-commandes)
- [Brancher TokenScope sur Claude Code](#brancher-tokenscope-sur-claude-code)
- [Comment ça marche](#comment-ça-marche)
- [Ce que les filtres masquent, et ce qu'ils gardent toujours](#ce-que-les-filtres-masquent-et-ce-quils-gardent-toujours)
- [Limites à connaître](#limites-à-connaître)
- [Développement](#développement)
- [Et rtk ?](#et-rtk-)
- [Pistes pour la suite](#pistes-pour-la-suite)

---

## Aperçu

Rapport obtenu avec `npm run demo` sur les deux sessions d'exemple du dépôt (une côté API Spring Boot, une côté front Angular) :

```text
TokenScope — consommation de tokens des commandes

Sessions analysées : 2   Commandes shell : 14
Sortie des commandes : 48 139 tokens → 4 979 après filtrage
Économie estimée     : 43 160 tokens (90 %)

Par famille de commandes
Famille       Exéc.   Avant  Après   Gain
────────────  ─────  ──────  ─────  ─────  ────────────────────
Tests             4  36 312    964  −97 %  ████████████████████
Logs              1   8 686  3 448  −60 %  █████
Build             4   2 773    324  −88 %  ██
Installation      1     211     86  −59 %  █
Git               3     129    129      —  █
Recherche         1      28     28      —  █

Commandes les plus coûteuses (top 10)
Commande       Exéc.   Avant  Après   Gain
─────────────  ─────  ──────  ─────  ─────
mvn test           2  23 648    498  −98 %
ng test            2  12 664    466  −96 %
tail               1   8 686  3 448  −60 %
npm run build      1   1 251    134  −89 %
ng build           1   1 242    127  −90 %
...
```

> **Ces chiffres viennent d'exemples synthétiques.** Les sorties du dossier `examples/` imitent la forme des vraies (Angular CLI, Karma, Surefire, Spring Boot…) et sont générées par `scripts/gen-fixtures.mjs`. Elles servent à la démo et aux tests ; elles ne prouvent rien sur votre projet. Le gain réel dépend de vos commandes : lancez `tokenscope analyze` sur vos propres sessions pour le connaître.

Et voici ce que devient un `./mvnw test` en échec de 380 lignes, une fois filtré (20 lignes) :

```text
[ERROR] Tests run: 10, Failures: 1, Errors: 0, Skipped: 0, Time elapsed: 0.412 s <<< FAILURE! -- in com.example.shop.InvoiceServiceTest
[ERROR] com.example.shop.InvoiceServiceTest.totalIncludesVat -- Time elapsed: 0.031 s <<< FAILURE!
org.opentest4j.AssertionFailedError: expected: <120.00> but was: <100.00>
	at org.junit.jupiter.api.AssertionFailureBuilder.build(AssertionFailureBuilder.java:151)
	at org.junit.jupiter.api.AssertEquals.failNotEqual(AssertEquals.java:197)
	at org.junit.jupiter.api.AssertEquals.assertEquals(AssertEquals.java:182)
	at org.junit.jupiter.api.Assertions.assertEquals(Assertions.java:1156)
	at com.example.shop.InvoiceServiceTest.totalIncludesVat(InvoiceServiceTest.java:47)
	… 34 lignes de pile masquées

[ERROR] Failures:
[ERROR]   InvoiceServiceTest.totalIncludesVat:47 expected: <120.00> but was: <100.00>
[ERROR] Tests run: 115, Failures: 1, Errors: 0, Skipped: 0
[INFO] BUILD FAILURE
[INFO] Total time:  41.870 s
[ERROR] Failed to execute goal org.apache.maven.plugins:maven-surefire-plugin:3.5.2:test (default-test) on project shop-api: There are test failures.
[ERROR]
[ERROR] See /work/shop/api/target/surefire-reports for the individual test results.
[ERROR] -> [Help 1]
[tokenscope] 355 lignes masquées (spring-log-info ×119, maven-info ×63, spring-bannière ×49, maven-téléchargements ×48, hibernate-sql ×42, pile-d-appels ×34). Relancer la commande sans tokenscope pour la sortie complète.
```

Le test en échec, le message d'assertion, la ligne fautive et le verdict sont là. Les téléchargements, la bannière Spring, les logs de démarrage et les requêtes Hibernate ont disparu.

---

## Installation

Prérequis : **Node.js 22 ou plus récent**. TokenScope n'est pas publié sur npm ; on l'installe depuis le dépôt.

```bash
git clone https://github.com/Prim-Spowa/tokenscope.git
cd tokenscope
npm install
npm run build
npm link          # rend la commande "tokenscope" disponible partout
```

Vérification :

```bash
tokenscope --version
npm run demo      # rapport sur les sessions d'exemple
```

Sans `npm link`, la commande se lance avec `node dist/src/cli.js …`. Linux, macOS et Windows sont pris en charge (la CI teste Linux et Windows).

---

## Les quatre commandes

### `tokenscope analyze` — le rapport avant/après

Relit les sessions Claude Code, estime les tokens de chaque sortie de commande, applique les filtres « à blanc » et compare.

```bash
cd mon-projet
tokenscope analyze                      # sessions du projet courant
tokenscope analyze --since 7            # seulement les 7 derniers jours
tokenscope analyze --project ../shop    # un autre projet
tokenscope analyze --all                # tous les projets de la machine
tokenscope analyze --format md --out rapport.md
```

| Option | Rôle |
| --- | --- |
| `--project <chemin>` | Projet à analyser (par défaut : le dossier courant) |
| `--all` | Toutes les sessions de tous les projets |
| `--dir <dossier>` | Dossier quelconque contenant des fichiers `.jsonl` (sessions copiées, exemples…) |
| `--since <jours>` | Ne garder que les sessions modifiées depuis N jours |
| `--top <n>` | Nombre de commandes affichées dans le classement (10 par défaut) |
| `--format text\|md\|json` | Texte pour le terminal, Markdown pour un article ou une PR, JSON pour un script |
| `--out <fichier>` | Écrit le rapport dans un fichier au lieu de l'afficher |

Le rapport contient : le total avant/après, la répartition par famille de commandes, le classement des commandes les plus coûteuses, le détail de ce que chaque règle de filtrage a masqué, et le poids des autres outils de Claude Code (Read, Grep…) pour situer le shell dans l'ensemble. Des exemples complets sont dans [`examples/rapport-demo.txt`](examples/rapport-demo.txt) et [`examples/rapport-demo.md`](examples/rapport-demo.md).

Cette commande ne modifie rien : elle lit les sessions et c'est tout.

### `tokenscope run -- <commande>` — lancer une commande avec le filtre

Exécute la commande, capture sa sortie (standard et erreur), et n'affiche que la version filtrée. C'est la commande à utiliser au quotidien.

```bash
tokenscope run -- ng build
tokenscope run -- ng test --watch=false --browsers=ChromeHeadless
tokenscope run -- ./mvnw test
```

- **Le code de sortie de la commande d'origine est transmis tel quel** : un build en échec reste en échec.
- La mesure (`[tokenscope] ng build : 1 242 → 127 tokens (−90 %)`) part sur la sortie d'erreur ; `--quiet` la supprime.
- Si le filtre ne fait rien gagner, la sortie brute est affichée sans modification.
- `--raw` affiche la sortie brute et ne fait que mesurer. `--no-footer` retire la ligne finale `[tokenscope] … lignes masquées`.

La sortie est affichée à la fin de la commande, pas au fil de l'eau : c'est adapté à un agent, moins à un humain qui regarde un long build.

### `tokenscope filter --as "<commande>"` — filtrer un flux

Même filtrage, mais sur l'entrée standard. Utile dans un pipe ou un script.

```bash
./mvnw test 2>&1 | tokenscope filter --as "mvn test"
docker compose logs api | tokenscope filter --as "docker logs"
```

`--as` indique de quelle commande vient la sortie, pour choisir le bon filtre. Sans `--as`, seules les règles génériques s'appliquent.

### `tokenscope measure <fichier> --as "<commande>"` — mesurer un fichier

Pour une sortie déjà enregistrée dans un fichier : combien de lignes et de tokens avant, combien après.

```bash
ng build > build.log 2>&1
tokenscope measure build.log --as "ng build"
```

```text
Fichier   : build.log
Filtre    : angular / build
Lignes    : 57 → 8
[tokenscope] tokens : 1 242 → 127 tokens (−90 %)
[tokenscope] masqué : ng-chunks ×46, ng-progression ×2
```

Options communes à toutes les commandes : `--chars-per-token <n>` (ratio d'estimation, 3,5 par défaut), `--help`, `--version`.

---

## Brancher TokenScope sur Claude Code

Le plus simple est de demander à Claude Code de passer par TokenScope, dans le fichier `CLAUDE.md` du projet :

```markdown
## Commandes de build et de test

Préfixe les commandes de build, de test et d'installation par `tokenscope run --` :

- `tokenscope run -- ng build`
- `tokenscope run -- ng test --watch=false --browsers=ChromeHeadless`
- `tokenscope run -- ./mvnw test`

La sortie est filtrée (erreurs, avertissements, verdict et totaux sont conservés).
Si tu as besoin de la sortie complète, relance la commande sans `tokenscope run --`.
```

La dernière ligne de chaque sortie filtrée rappelle d'ailleurs à l'agent ce qui a été masqué et comment obtenir la sortie complète.

Démarche conseillée :

1. Travailler quelques jours normalement, puis lancer `tokenscope analyze --since 7` pour voir où partent les tokens.
2. Ajouter le bloc ci-dessus à `CLAUDE.md`.
3. Relancer `tokenscope analyze` une semaine plus tard et comparer les deux rapports.

---

## Comment ça marche

### 1. Lecture des sessions

Claude Code enregistre chaque session dans un fichier JSONL (un objet JSON par ligne) :

```text
~/.claude/projects/<chemin-du-projet-encodé>/<id-de-session>.jsonl
```

Sous Windows : `%USERPROFILE%\.claude\projects\…`. Le dossier du projet porte le chemin du projet dont chaque caractère spécial est remplacé par un tiret (`/home/ali/dev/shop` devient `-home-ali-dev-shop`). La variable `CLAUDE_CONFIG_DIR` est respectée si elle est définie.

Dans ces fichiers, chaque appel d'outil est un bloc `tool_use` (avec, pour le shell, la commande lancée) et chaque résultat un bloc `tool_result`, reliés par un identifiant. TokenScope reconstitue les paires : pour chaque commande, le texte exact que le modèle a reçu en retour.

À savoir : Claude Code supprime par défaut les sessions de plus de 30 jours (réglage `cleanupPeriodDays`). L'analyse ne peut porter que sur ce qui est encore sur le disque.

### 2. Estimation des tokens

TokenScope n'appelle pas le tokenizer d'Anthropic. Il estime : **nombre de caractères ÷ 3,5**. C'est une approximation ; les valeurs absolues peuvent s'écarter sensiblement de la réalité. En revanche, l'avant et l'après sont mesurés avec la même règle : **le pourcentage d'économie, lui, est fiable**. Le ratio se change avec `--chars-per-token`.

### 3. Classement des commandes

Chaque commande est rangée dans une famille et rattachée à un outil, ce qui détermine le filtre appliqué :

| Famille | Exemples reconnus |
| --- | --- |
| Build | `ng build`, `ng serve`, `mvn package`, `mvn install`, `gradle build`, `npm run build`, `tsc`, `docker build` |
| Tests | `ng test`, `ng e2e`, `mvn test`, `mvn verify`, `gradle test`, `npm test`, `npm run test:e2e`, `cypress run`, `jest`, `vitest` |
| Lint / format | `ng lint`, `npm run lint`, `eslint`, `prettier` |
| Installation | `npm ci`, `npm install`, `pnpm install`, `yarn`, `mvn dependency:tree`, `gradle dependencies` |
| Logs | `tail`, `cat x.log`, `docker logs`, `docker compose logs`, `kubectl logs`, `journalctl` |
| Git | `git status`, `git diff`, `git log`… |
| Recherche | `grep`, `rg`, `find`, `ls`, `tree` |
| Lecture de fichiers | `cat`, `head`, `less` |
| Autres | tout le reste |

Les commandes composées sont comprises : `cd api && ./mvnw test | tail -50` est classée comme `mvn test`. Les variantes (`./mvnw`, `mvnw.cmd`, `npx ng`, `CI=true npm test`) aussi.

### 4. Filtrage

La sortie passe par trois étages :

1. **Nettoyage** : codes de couleur ANSI retirés, lignes réécrites par `\r` (barres de progression) réduites à leur dernier état.
2. **Règles de l'outil** : selon la commande, les règles Maven, Gradle, Spring, Angular, Karma, npm ou logs (détail ci-dessous).
3. **Règles génériques**, pour toutes les commandes : piles d'appels raccourcies, lignes identiques consécutives regroupées (`ligne  (×30)`), lignes vides en trop supprimées.

---

## Ce que les filtres masquent, et ce qu'ils gardent toujours

| Règle | Outil | Ce qui est masqué |
| --- | --- | --- |
| `maven-téléchargements` | Maven | Lignes `Downloading from…` / `Downloaded from…` |
| `maven-info` | Maven | Lignes `[INFO]` de déroulement : plugins, séparateurs, `Running …`, résultats par classe quand tout passe |
| `spring-bannière` | Maven, Gradle | La bannière ASCII de Spring Boot |
| `spring-log-info` | Maven, Gradle | Logs Spring de niveau INFO, DEBUG et TRACE pendant les tests |
| `hibernate-sql` | Maven, Gradle | Requêtes `Hibernate: select …` |
| `gradle-tâches` | Gradle | Lignes `> Task :x` (y compris `UP-TO-DATE`, `NO-SOURCE`…) |
| `gradle-bruit` | Gradle | Démarrage du daemon, rappels de dépréciation de Gradle |
| `gradle-tests-ok` | Gradle | Tests `PASSED` |
| `ng-progression` | Angular | Lignes `Building...`, `Generating…` |
| `ng-chunks` | Angular | Le détail fichier par fichier du tableau des bundles |
| `karma-progression` | Karma | Les lignes `Executed N of M`, sauf la dernière |
| `karma-info` | Karma | Démarrage du serveur et du navigateur |
| `tests-réussis` | Jest, Vitest, Cypress | Lignes `PASS …` et `✓ …` |
| `npm-dépréciations` | npm | `npm warn deprecated …` |
| `npm-bruit` | npm | `npm notice`, appels au financement, en-tête `> projet@1.0.0 build` |
| `logs-debug` | Logs | Lignes DEBUG et TRACE |
| `logs-répétés` | Logs | Lignes consécutives identiques à l'horodatage près, regroupées |
| `pile-d-appels` | Tous | Au-delà de 5 lignes `at …` par pile d'appels |
| `lignes-répétées` | Tous | Lignes consécutives strictement identiques, regroupées |

**Ce qui est toujours conservé :**

- les lignes `[ERROR]` et `[WARNING]` de Maven, les avertissements et erreurs d'Angular, les tâches Gradle `FAILED` ;
- les tests en échec, avec leur message et le début de leur pile d'appels ; les lignes `Caused by:` ;
- le verdict (`BUILD SUCCESS` / `BUILD FAILURE`, `BUILD SUCCESSFUL`, `TOTAL: 1 FAILED, 213 SUCCESS`) et les totaux (`Tests run: 115, Failures: 1…`, `Initial total`, durée) ;
- dans les logs et la sortie des tests, toute ligne qui mentionne une erreur, une exception, un échec ou un avertissement, quel que soit son niveau.

**Trois garanties, vérifiées par les tests :**

1. Rien n'est masqué en silence : chaque sortie filtrée se termine par le décompte de ce qui a été retiré, règle par règle.
2. Une commande que TokenScope ne reconnaît pas ne reçoit que les règles génériques.
3. Un filtre ne coûte jamais plus cher que la sortie brute : si le résultat n'est pas plus court, c'est la sortie d'origine qui est utilisée.

Deux choix sont discutables et assumés : les `npm warn deprecated` sont masqués bien que ce soient des avertissements (ils sont comptés dans le pied de page), et les logs Spring de niveau INFO sont masqués pendant les tests mais **conservés** quand on lit un fichier de logs, puisque c'est alors le sujet.

---

## Limites à connaître

- **Les tokens sont estimés**, pas comptés avec le tokenizer du modèle. Se fier aux pourcentages.
- **Le rapport mesure la taille des sorties qui entrent dans le contexte**, pas la facture. Le coût réel dépend aussi du cache de prompt et du nombre de tours pendant lesquels une sortie reste dans le contexte.
- **`analyze` simule** : il calcule ce que les filtres *auraient* économisé sur des sessions passées. L'économie devient réelle quand les commandes passent par `tokenscope run`.
- **Seules les commandes shell sont filtrées.** Les outils intégrés de Claude Code (Read, Grep, Glob…) ne passent pas par le shell ; ils apparaissent dans le rapport pour comparaison, sans filtre.
- **Le format des sessions est interne à Claude Code** et peut changer d'une version à l'autre. La lecture est tolérante (toute ligne inattendue est ignorée), mais une évolution du format peut demander une mise à jour. Les transcriptions des sous-agents ne sont pas lues.
- **Les filtres reposent sur des expressions régulières** écrites d'après la forme habituelle des sorties (Angular CLI récent avec esbuild, Karma, Surefire 3, Spring Boot 3 et 4, Gradle 8 et 9, npm 10+). Ils ont été validés sur les exemples du dépôt, pas encore sur un grand nombre de projets réels : une configuration de logs inhabituelle peut passer à travers. Si une sortie filtrée vous paraît amputée, `--raw` donne la version complète, et une issue avec l'exemple est bienvenue.
- **`run` n'affiche la sortie qu'à la fin** de la commande.

---

## Développement

```bash
npm install
npm test          # compile puis lance les 63 tests (node:test)
npm run demo      # rapport sur les sessions d'exemple
npm run fixtures  # régénère examples/ (déterministe)
```

```text
src/
  cli.ts            Analyse des arguments et les quatre commandes
  transcripts.ts    Localisation et lecture des sessions Claude Code (JSONL)
  classify.ts       Classement d'une commande : famille, outil, libellé
  tokens.ts         Estimation des tokens
  analyze.ts        Agrégation et simulation avant/après
  report.ts         Rendu texte, Markdown et JSON
  filters/
    index.ts        Enchaînement des filtres et pied de page
    common.ts       ANSI, retours chariot, doublons, piles d'appels, garde-fou
    jvm.ts          Maven, Gradle, Spring Boot, Hibernate
    front.ts        Angular CLI, Karma, Jest/Vitest/Cypress, npm
    logs.ts         Fichiers de logs
test/               Tests unitaires et tests de la CLI de bout en bout
examples/
  logs/             Sorties de commandes d'exemple (synthétiques)
  sessions/         Deux sessions Claude Code d'exemple
  rapport-demo.*    Rapports produits à partir de ces sessions
scripts/
  gen-fixtures.mjs  Génère le contenu de examples/
```

Ajouter un filtre : écrire une fonction `(lignes, compteur) => lignes` dans `src/filters/`, la brancher dans `src/filters/index.ts`, ajouter une sortie d'exemple et un test qui vérifie **ce qui disparaît et ce qui doit rester**.

Le code est en TypeScript strict, sans dépendance à l'exécution (TypeScript et les types Node sont les seules dépendances de développement). La CI GitHub Actions lance les tests sur Node 22 et 24, sous Linux et Windows.

---

## Et rtk ?

[rtk](https://github.com/rtk-ai/rtk) (Rust Token Killer) est le projet qui a popularisé l'idée d'un proxy qui compresse la sortie des commandes avant qu'elle n'atteigne l'agent. Il est bien plus complet : un binaire Rust, une centaine de commandes prises en charge, une intégration automatique à Claude Code par hook. Si vous cherchez un outil généraliste et éprouvé, c'est lui qu'il faut regarder.

TokenScope est un projet personnel, plus petit, avec un angle différent :

- **mesurer d'abord** : le point de départ est le rapport sur vos sessions réelles, pas le proxy ;
- **une pile précise** : Angular (CLI, Karma) et Spring Boot (Maven, Gradle, Surefire, logs Spring, Hibernate), là où les sorties sont les plus bavardes ;
- **du code lisible** : environ 1 200 lignes de TypeScript, des règles nommées une par une, faciles à auditer et à adapter à un projet.

---

## Pistes pour la suite

- Comptage exact des tokens, en option, via l'API de comptage d'Anthropic.
- Intégration à Claude Code par hook, pour réécrire les commandes sans passer par `CLAUDE.md`.
- Filtres Cypress plus fins (tableau récapitulatif, vidéos, captures) et prise en charge de Playwright.
- Comparaison de deux rapports (`tokenscope diff avant.json après.json`).
- Publication sur npm.

---

## Licence

[MIT](LICENSE) — Ali Guicheri
