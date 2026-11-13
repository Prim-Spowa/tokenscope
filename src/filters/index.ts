/**
 * Point d'entrée des filtres : à partir de la sortie brute d'une commande et de
 * son classement, produit une sortie réduite qui garde ce qui sert à décider
 * (erreurs, avertissements, verdict, totaux) et masque le bruit.
 */
import type { Classification } from '../classify.js';
import {
  DropCounter,
  collapseBlankLines,
  collapseDuplicates,
  resolveCarriageReturns,
  stripAnsi,
  trimStackTraces,
} from './common.js';
import { angularBuildFilter, karmaFilter, npmFilter, testRunnerFilter } from './front.js';
import { gradleFilter, mavenFilter, springLogFilter } from './jvm.js';
import { logsFilter } from './logs.js';

export interface FilterResult {
  /** Sortie filtrée, pied de page compris. */
  output: string;
  /** Nombre de lignes masquées, par règle. */
  dropped: Record<string, number>;
  linesBefore: number;
  linesAfter: number;
}

export interface FilterOptions {
  /** Ajoute une ligne finale qui signale ce qui a été masqué (activé par défaut). */
  footer?: boolean;
  /** Nombre de lignes "at …" conservées par pile d'appels. */
  stackFrames?: number;
}

export function filterOutput(raw: string, cls: Classification, options: FilterOptions = {}): FilterResult {
  const counter = new DropCounter();
  const cleaned = resolveCarriageReturns(stripAnsi(raw));
  let lines = cleaned.split('\n').map((l) => l.replace(/\s+$/, ''));
  const linesBefore = raw === '' ? 0 : raw.replace(/\r?\n$/, '').split('\n').length;

  switch (cls.tool) {
    case 'maven':
      lines = springLogFilter(mavenFilter(lines, counter), counter);
      break;
    case 'gradle':
      lines = springLogFilter(gradleFilter(lines, counter), counter);
      break;
    case 'angular':
    case 'npm':
    case 'jest':
    case 'cypress':
      // "npm run build" lance souvent "ng build" et "npm test" lance Karma, Jest ou Vitest :
      // toute la famille front partage les mêmes règles, assez spécifiques pour ne rien casser.
      lines = npmFilter(lines, counter);
      lines = angularBuildFilter(lines, counter);
      lines = karmaFilter(lines, counter);
      if (cls.category === 'test') lines = testRunnerFilter(lines, counter);
      break;
    default:
      break;
  }
  // Logs applicatifs : on garde les lignes INFO (c'est le sujet), on retire DEBUG/TRACE et les répétitions.
  if (cls.category === 'logs') lines = logsFilter(lines, counter);

  lines = trimStackTraces(lines, counter, options.stackFrames ?? 5);
  lines = collapseDuplicates(lines, counter);
  lines = collapseBlankLines(lines);

  if (counter.total > 0 && options.footer !== false) {
    const detail = counter
      .entries()
      .map(([rule, n]) => `${rule} ×${n}`)
      .join(', ');
    lines.push(`[tokenscope] ${counter.total} lignes masquées (${detail}). Relancer la commande sans tokenscope pour la sortie complète.`);
  }

  return {
    output: lines.join('\n'),
    dropped: counter.toObject(),
    linesBefore,
    linesAfter: lines.length,
  };
}
