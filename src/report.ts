/** Mise en forme du rapport avant/après : texte (terminal), Markdown ou JSON. */
import type { Analysis, Row } from './analyze.js';

const nf = new Intl.NumberFormat('fr-FR');

export function formatTokens(n: number): string {
  return nf.format(Math.round(n));
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)} %`;
}

/** "−88 %", ou "—" quand le filtre n'a rien changé. */
export function formatGain(ratio: number): string {
  return Math.round(ratio * 100) > 0 ? `−${formatPercent(ratio)}` : '—';
}

function bar(value: number, max: number, width = 20): string {
  if (max <= 0 || value <= 0) return '';
  return '█'.repeat(Math.max(1, Math.round((value / max) * width)));
}

function table(headers: string[], rows: string[][], alignRight: boolean[]): string {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? '').length)));
  const fmt = (cells: string[]) =>
    cells.map((c, i) => (alignRight[i] ? c.padStart(widths[i]!) : c.padEnd(widths[i]!))).join('  ').trimEnd();
  return [fmt(headers), widths.map((w) => '─'.repeat(w)).join('  '), ...rows.map(fmt)].join('\n');
}

function rowCells(row: Row, max: number, withBar: boolean): string[] {
  const cells = [
    row.label,
    String(row.runs),
    formatTokens(row.tokensBefore),
    formatTokens(row.tokensAfter),
    formatGain(row.savedRatio),
  ];
  if (withBar) cells.push(bar(row.tokensBefore, max));
  return cells;
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

export function renderText(a: Analysis, top = 10): string {
  const out: string[] = [];
  const s = a.shell;
  out.push('TokenScope — consommation de tokens des commandes');
  out.push('');
  out.push(`Sessions analysées : ${a.sessions}   Commandes shell : ${s.runs}`);

  if (s.runs === 0) {
    out.push('');
    out.push('Aucune commande shell trouvée dans ces sessions.');
  } else {
    out.push(`Sortie des commandes : ${formatTokens(s.tokensBefore)} tokens → ${formatTokens(s.tokensAfter)} après filtrage`);
    out.push(`Économie estimée     : ${formatTokens(s.saved)} tokens (${formatPercent(s.savedRatio)})`);
    out.push('');
    out.push('Par famille de commandes');
    const maxCat = Math.max(...s.byCategory.map((r) => r.tokensBefore));
    out.push(
      table(
        ['Famille', 'Exéc.', 'Avant', 'Après', 'Gain', ''],
        s.byCategory.map((r) => rowCells(r, maxCat, true)),
        [false, true, true, true, true, false],
      ),
    );
    out.push('');
    out.push(`Commandes les plus coûteuses (top ${Math.min(top, s.byCommand.length)})`);
    out.push(
      table(
        ['Commande', 'Exéc.', 'Avant', 'Après', 'Gain'],
        s.byCommand.slice(0, top).map((r) => rowCells({ ...r, label: truncate(r.label, 44) }, 0, false)),
        [false, true, true, true, true],
      ),
    );
    const rules = Object.entries(a.rules);
    if (rules.length) {
      out.push('');
      out.push('Ce que les filtres ont masqué (lignes)');
      out.push(table(['Règle', 'Lignes'], rules.map(([r, n]) => [r, formatTokens(n)]), [false, true]));
    }
  }

  if (a.otherTools.length) {
    out.push('');
    out.push('Autres outils (non filtrés, pour comparaison)');
    out.push(
      table(
        ['Outil', 'Appels', 'Tokens'],
        a.otherTools.map((o) => [o.name, String(o.runs), formatTokens(o.tokens)]),
        [false, true, true],
      ),
    );
  }

  out.push('');
  out.push(`Estimation : 1 token ≈ ${String(a.charsPerToken).replace('.', ',')} caractères. Les pourcentages sont plus fiables que les valeurs absolues.`);
  return out.join('\n');
}

function mdTable(headers: string[], rows: string[][], alignRight: boolean[]): string {
  const esc = (c: string) => c.replace(/\|/g, '\\|');
  return [
    `| ${headers.join(' | ')} |`,
    `| ${alignRight.map((r) => (r ? '---:' : '---')).join(' | ')} |`,
    ...rows.map((r) => `| ${r.map(esc).join(' | ')} |`),
  ].join('\n');
}

export function renderMarkdown(a: Analysis, top = 10): string {
  const s = a.shell;
  const out: string[] = ['# Rapport TokenScope', ''];
  out.push(`- Sessions analysées : **${a.sessions}**`);
  out.push(`- Commandes shell : **${s.runs}**`);
  if (s.runs > 0) {
    out.push(`- Sortie des commandes : **${formatTokens(s.tokensBefore)}** tokens avant, **${formatTokens(s.tokensAfter)}** après filtrage`);
    out.push(`- Économie estimée : **${formatTokens(s.saved)} tokens (${formatPercent(s.savedRatio)})**`);
    out.push('', '## Par famille de commandes', '');
    out.push(
      mdTable(
        ['Famille', 'Exécutions', 'Avant', 'Après', 'Gain'],
        s.byCategory.map((r) => rowCells(r, 0, false)),
        [false, true, true, true, true],
      ),
    );
    out.push('', '## Commandes les plus coûteuses', '');
    out.push(
      mdTable(
        ['Commande', 'Exécutions', 'Avant', 'Après', 'Gain'],
        s.byCommand.slice(0, top).map((r) => rowCells({ ...r, label: `\`${r.label}\`` }, 0, false)),
        [false, true, true, true, true],
      ),
    );
    const rules = Object.entries(a.rules);
    if (rules.length) {
      out.push('', '## Ce que les filtres ont masqué', '');
      out.push(mdTable(['Règle', 'Lignes'], rules.map(([r, n]) => [r, formatTokens(n)]), [false, true]));
    }
  }
  if (a.otherTools.length) {
    out.push('', '## Autres outils (non filtrés)', '');
    out.push(
      mdTable(
        ['Outil', 'Appels', 'Tokens'],
        a.otherTools.map((o) => [o.name, String(o.runs), formatTokens(o.tokens)]),
        [false, true, true],
      ),
    );
  }
  out.push('', `_Estimation : 1 token ≈ ${String(a.charsPerToken).replace('.', ',')} caractères._`, '');
  return out.join('\n');
}

export function renderJson(a: Analysis): string {
  return JSON.stringify(a, null, 2);
}

/** Résumé d'une seule mesure (commandes run / filter / measure). */
export function renderMeasure(label: string, before: number, after: number, dropped: Record<string, number>): string {
  const saved = before - after;
  const ratio = before > 0 ? saved / before : 0;
  const lines = [`[tokenscope] ${label} : ${formatTokens(before)} → ${formatTokens(after)} tokens (${formatGain(ratio)})`];
  const rules = Object.entries(dropped);
  if (rules.length) lines.push(`[tokenscope] masqué : ${rules.map(([r, n]) => `${r} ×${n}`).join(', ')}`);
  return lines.join('\n');
}
