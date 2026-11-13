/** Filtres pour l'écosystème front : Angular CLI, Karma/Jasmine, Jest/Vitest, Cypress, npm. */
import { DropCounter, dropWhere, isImportant } from './common.js';

const NG_PROGRESS = /^\s*[-❯✔⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]\s*(Building|Generating|Rebuilding|Changes detected|Browser application bundle|Compiling)/;
const NG_TABLE_HEADER = /^(Initial|Lazy) chunk files\s*\|/;

/**
 * `ng build` affiche un tableau avec une ligne par fichier généré.
 * Le total suffit presque toujours : on masque le détail des chunks.
 */
export function angularBuildFilter(lines: string[], counter: DropCounter): string[] {
  return dropWhere(lines, counter, (line) => {
    if (NG_PROGRESS.test(line)) return 'ng-progression';
    if (NG_TABLE_HEADER.test(line)) return 'ng-chunks';
    const pipes = line.split('|').length - 1;
    if (pipes >= 2 && /\b\d+(\.\d+)?\s?(bytes|kB|MB)\b/.test(line) && !/\btotal\b/i.test(line) && !isImportant(line)) {
      return 'ng-chunks';
    }
    return null;
  });
}

const KARMA_PROGRESS = /: Executed \d+ of \d+/;
const KARMA_INFO = /^\d{2} \d{2} \d{4} \d{2}:\d{2}:\d{2}\.\d+:INFO \[/;

/**
 * Karma réécrit "Executed 12 of 240 SUCCESS" à chaque test.
 * Seule la dernière ligne (le total) est utile ; les échecs ont leurs propres lignes, conservées.
 */
export function karmaFilter(lines: string[], counter: DropCounter): string[] {
  let last = -1;
  lines.forEach((line, i) => {
    if (KARMA_PROGRESS.test(line)) last = i;
  });
  return dropWhere(lines, counter, (line, i) => {
    if (KARMA_PROGRESS.test(line) && i !== last) return 'karma-progression';
    if (KARMA_INFO.test(line)) return 'karma-info';
    return null;
  });
}

// Tests réussis : " PASS src/x.spec.ts", "  ✓ fait ceci (12 ms)", "✓ src/x.spec.ts (5 tests) 12ms"
const TEST_PASS = /^\s*(PASS\s|[✓√✔]\s)/;

export function testRunnerFilter(lines: string[], counter: DropCounter): string[] {
  return dropWhere(lines, counter, (line) => (TEST_PASS.test(line) && !isImportant(line) ? 'tests-réussis' : null));
}

const NPM_NOISE = /^npm (warn|WARN) deprecated |^npm (notice|http|timing|sill|verb)\b|packages are looking for funding|run `npm fund` for details/;

export function npmFilter(lines: string[], counter: DropCounter): string[] {
  return dropWhere(lines, counter, (line) => {
    if (/^npm (warn|WARN) deprecated /.test(line)) return 'npm-dépréciations';
    if (NPM_NOISE.test(line)) return 'npm-bruit';
    // En-tête ajouté par "npm run" : "> projet@1.0.0 build" puis "> ng build"
    if (/^> \S+@\S+ \S+/.test(line)) return 'npm-bruit';
    return null;
  });
}
