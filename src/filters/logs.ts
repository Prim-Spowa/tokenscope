/** Filtre pour les fichiers de logs (cat app.log, docker logs, tail -f…). */
import { DropCounter, isImportant } from './common.js';

const TIMESTAMP = /^\[?\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[.,\d]*(Z|[+-]\d{2}:?\d{2})?\]?\s*|^\[?\d{2}:\d{2}:\d{2}[.,\d]*\]?\s*/;
const LOW_LEVEL = /\b(TRACE|DEBUG)\b/;

/**
 * Deux règles :
 *  - les lignes TRACE / DEBUG sont masquées (sauf si elles signalent un problème) ;
 *  - des lignes consécutives identiques à l'horodatage près sont regroupées.
 */
export function logsFilter(lines: string[], counter: DropCounter): string[] {
  const kept: string[] = [];
  for (const line of lines) {
    if (LOW_LEVEL.test(line) && !isImportant(line)) counter.add('logs-debug');
    else kept.push(line);
  }

  const out: string[] = [];
  let i = 0;
  while (i < kept.length) {
    const line = kept[i]!;
    const key = line.replace(TIMESTAMP, '');
    let j = i + 1;
    while (j < kept.length && key.trim() !== '' && kept[j]!.replace(TIMESTAMP, '') === key) j++;
    const n = j - i;
    if (n > 1) {
      out.push(`${line}  (×${n}, à l'horodatage près)`);
      counter.add('logs-répétés', n - 1);
    } else {
      out.push(line);
    }
    i = j;
  }
  return out;
}
