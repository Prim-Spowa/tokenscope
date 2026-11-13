/** Outils communs à tous les filtres de sortie. */

/** Compte les lignes masquées, règle par règle, pour pouvoir l'annoncer dans le rapport. */
export class DropCounter {
  private readonly counts = new Map<string, number>();

  add(rule: string, n = 1): void {
    if (n > 0) this.counts.set(rule, (this.counts.get(rule) ?? 0) + n);
  }

  get total(): number {
    let t = 0;
    for (const n of this.counts.values()) t += n;
    return t;
  }

  entries(): [string, number][] {
    return [...this.counts.entries()].sort((a, b) => b[1] - a[1]);
  }

  toObject(): Record<string, number> {
    return Object.fromEntries(this.entries());
  }
}

// Séquences d'échappement ANSI (couleurs, déplacement du curseur, liens OSC).
const ANSI = /\u001B\[[0-?]*[ -/]*[@-~]|\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)|\u001B[@-Z\\-_]/g;

export function stripAnsi(text: string): string {
  return text.replace(ANSI, '');
}

/**
 * Les barres de progression réécrivent la même ligne avec "\r".
 * Dans un terminal on ne voit que le dernier état : on ne garde que lui.
 */
export function resolveCarriageReturns(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      const trimmed = line.replace(/\r+$/, '');
      const i = trimmed.lastIndexOf('\r');
      return i >= 0 ? trimmed.slice(i + 1) : trimmed;
    })
    .join('\n');
}

const IMPORTANT = /(error|erreur|exception|failure|fatal)s?\b|\b(fail|failed|fails|warn|warning|warnings|denied|refused|cannot|panic)\b|[✘✖]/i;
const BENIGN = /Failures: 0, Errors: 0|\b0 (errors?|failures?|failed|warnings?)\b|\b(errors?|failures?|warnings?): 0\b/i;

/**
 * Garde-fou : une ligne qui parle d'erreur, d'échec ou d'avertissement
 * n'est jamais masquée par une règle générique.
 */
export function isImportant(line: string): boolean {
  return IMPORTANT.test(line) && !BENIGN.test(line);
}

/** "x\nx\nx" → "x  (×3)". Les lignes vides sont traitées à part. */
export function collapseDuplicates(lines: string[], counter: DropCounter): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    let j = i + 1;
    while (j < lines.length && lines[j] === line) j++;
    const n = j - i;
    if (n > 1 && line.trim() !== '') {
      out.push(`${line}  (×${n})`);
      counter.add('lignes-répétées', n - 1);
    } else {
      for (let k = i; k < j; k++) out.push(line);
    }
    i = j;
  }
  return out;
}

/** Jamais plus d'une ligne vide de suite, aucune au début ni à la fin. */
export function collapseBlankLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const blank = line.trim() === '';
    if (blank && (out.length === 0 || out[out.length - 1] === '')) continue;
    out.push(blank ? '' : line);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}

const FRAME = /^\s+at\s/;

/**
 * Piles d'appels Java / JavaScript : on garde les premières lignes "at …"
 * (celles qui situent l'erreur) et on résume le reste.
 * Les lignes "Caused by:" ne sont pas des frames : elles sont toujours conservées.
 */
export function trimStackTraces(lines: string[], counter: DropCounter, keep = 5): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    if (!FRAME.test(lines[i]!)) {
      out.push(lines[i]!);
      i++;
      continue;
    }
    let j = i;
    while (j < lines.length && FRAME.test(lines[j]!)) j++;
    const n = j - i;
    if (n > keep + 1) {
      for (let k = i; k < i + keep; k++) out.push(lines[k]!);
      const indent = /^\s+/.exec(lines[i]!)?.[0] ?? '    ';
      out.push(`${indent}… ${n - keep} lignes de pile masquées`);
      counter.add('pile-d-appels', n - keep);
    } else {
      for (let k = i; k < j; k++) out.push(lines[k]!);
    }
    i = j;
  }
  return out;
}

/** Applique une règle "faut-il masquer cette ligne ?" et compte ce qui part. */
export function dropWhere(
  lines: string[],
  counter: DropCounter,
  rule: (line: string, index: number) => string | null,
): string[] {
  const out: string[] = [];
  lines.forEach((line, index) => {
    const name = rule(line, index);
    if (name) counter.add(name);
    else out.push(line);
  });
  return out;
}
