/**
 * Analyse : regroupe les résultats d'outils d'une ou plusieurs sessions,
 * estime les tokens consommés et simule ce que les filtres auraient économisé.
 */
import { CATEGORY_LABELS, classifyCommand, type Category } from './classify.js';
import { filterOutput } from './filters/index.js';
import { DEFAULT_CHARS_PER_TOKEN, estimateTokens } from './tokens.js';
import type { ToolRun } from './transcripts.js';

export interface Row {
  key: string;
  label: string;
  runs: number;
  tokensBefore: number;
  tokensAfter: number;
  saved: number;
  /** Part économisée, de 0 à 1. */
  savedRatio: number;
}

export interface Analysis {
  sessions: number;
  charsPerToken: number;
  /** Commandes shell (Bash / PowerShell). */
  shell: {
    runs: number;
    tokensBefore: number;
    tokensAfter: number;
    saved: number;
    savedRatio: number;
    byCategory: Row[];
    byCommand: Row[];
  };
  /** Autres outils (Read, Grep…), pour situer le shell dans le total. Non filtrés. */
  otherTools: { name: string; runs: number; tokens: number }[];
  /** Lignes masquées par règle, toutes commandes confondues. */
  rules: Record<string, number>;
}

function makeRow(key: string, label: string): Row {
  return { key, label, runs: 0, tokensBefore: 0, tokensAfter: 0, saved: 0, savedRatio: 0 };
}

function finish(row: Row): Row {
  row.saved = row.tokensBefore - row.tokensAfter;
  row.savedRatio = row.tokensBefore > 0 ? row.saved / row.tokensBefore : 0;
  return row;
}

export function analyze(runs: ToolRun[], charsPerToken: number = DEFAULT_CHARS_PER_TOKEN): Analysis {
  const byCategory = new Map<string, Row>();
  const byCommand = new Map<string, Row>();
  const others = new Map<string, { name: string; runs: number; tokens: number }>();
  const rules: Record<string, number> = {};
  const total = makeRow('total', 'Total');

  for (const run of runs) {
    const before = estimateTokens(run.output, charsPerToken);

    if (run.command === undefined) {
      const o = others.get(run.toolName) ?? { name: run.toolName, runs: 0, tokens: 0 };
      o.runs++;
      o.tokens += before;
      others.set(run.toolName, o);
      continue;
    }

    const cls = classifyCommand(run.command);
    const filtered = filterOutput(run.output, cls);
    // Un filtre ne doit jamais coûter plus cher que la sortie brute.
    const after = Math.min(before, estimateTokens(filtered.output, charsPerToken));
    for (const [rule, n] of Object.entries(filtered.dropped)) rules[rule] = (rules[rule] ?? 0) + n;

    const cat = byCategory.get(cls.category) ?? makeRow(cls.category, CATEGORY_LABELS[cls.category as Category]);
    const cmd = byCommand.get(cls.label) ?? makeRow(cls.label, cls.label);
    for (const row of [cat, cmd, total]) {
      row.runs++;
      row.tokensBefore += before;
      row.tokensAfter += after;
    }
    byCategory.set(cls.category, cat);
    byCommand.set(cls.label, cmd);
  }

  const sort = (rows: Iterable<Row>) => [...rows].map(finish).sort((a, b) => b.tokensBefore - a.tokensBefore);
  finish(total);

  return {
    sessions: new Set(runs.map((r) => r.sessionId)).size,
    charsPerToken,
    shell: {
      runs: total.runs,
      tokensBefore: total.tokensBefore,
      tokensAfter: total.tokensAfter,
      saved: total.saved,
      savedRatio: total.savedRatio,
      byCategory: sort(byCategory.values()),
      byCommand: sort(byCommand.values()),
    },
    otherTools: [...others.values()].sort((a, b) => b.tokens - a.tokens),
    rules: Object.fromEntries(Object.entries(rules).sort((a, b) => b[1] - a[1])),
  };
}
