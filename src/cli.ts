#!/usr/bin/env node
/** Interface en ligne de commande de TokenScope. */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { analyze } from './analyze.js';
import { classifyCommand } from './classify.js';
import { filterOutput } from './filters/index.js';
import { renderJson, renderMarkdown, renderMeasure, renderText } from './report.js';
import { DEFAULT_CHARS_PER_TOKEN, estimateTokens } from './tokens.js';
import { findSessionFiles, readSessions } from './transcripts.js';

const VERSION = '0.1.0';

const HELP = `TokenScope ${VERSION} — mesurer et réduire les tokens consommés par les commandes de Claude Code

Utilisation :
  tokenscope analyze [options]          Analyse les sessions Claude Code et produit le rapport avant/après
  tokenscope run [options] -- <cmd>     Lance une commande et n'affiche que sa sortie filtrée
  tokenscope filter --as "<cmd>"        Filtre une sortie reçue sur l'entrée standard
  tokenscope measure <fichier> --as "<cmd>"
                                        Mesure un fichier de sortie brute, avant et après filtrage

Options de "analyze" :
  --project <chemin>     Projet à analyser (par défaut : dossier courant)
  --all                  Toutes les sessions de tous les projets
  --dir <dossier>        Dossier contenant des fichiers de session .jsonl
  --since <jours>        Seulement les sessions modifiées depuis N jours
  --top <n>              Nombre de commandes affichées (par défaut : 10)
  --format <f>           text (défaut), md ou json
  --out <fichier>        Écrit le rapport dans un fichier

Options de "run" :
  --raw                  Affiche la sortie brute (mesure seulement)
  --quiet                N'affiche pas la ligne de mesure

Options communes :
  --as "<cmd>"           Commande d'origine, pour choisir le filtre (filter, measure)
  --chars-per-token <n>  Ratio d'estimation (par défaut : ${DEFAULT_CHARS_PER_TOKEN})
  --no-footer            Pas de ligne "[tokenscope] … lignes masquées" en fin de sortie
  -h, --help             Affiche cette aide
  -v, --version          Affiche la version

Exemples :
  tokenscope analyze --since 7 --format md --out rapport.md
  tokenscope run -- ng build
  ./mvnw test 2>&1 | tokenscope filter --as "mvn test"
`;

function fail(message: string): never {
  process.stderr.write(`tokenscope : ${message}\n`);
  process.exit(2);
}

function parseRatio(value: string | undefined): number {
  if (value === undefined) return DEFAULT_CHARS_PER_TOKEN;
  const n = Number(value.replace(',', '.'));
  if (!(n > 0)) fail('--chars-per-token attend un nombre positif');
  return n;
}

function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    process.stdin.on('data', (c: Buffer) => chunks.push(c));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    process.stdin.on('error', reject);
  });
}

function cmdAnalyze(args: string[]): void {
  const { values } = parseArgs({
    args,
    options: {
      project: { type: 'string' },
      all: { type: 'boolean' },
      dir: { type: 'string' },
      since: { type: 'string' },
      top: { type: 'string' },
      format: { type: 'string' },
      out: { type: 'string' },
      'chars-per-token': { type: 'string' },
    },
  });
  const sinceDays = values.since === undefined ? undefined : Number(values.since);
  if (sinceDays !== undefined && !(sinceDays >= 0)) fail('--since attend un nombre de jours');
  const top = values.top === undefined ? 10 : Number(values.top);
  if (!(top >= 1)) fail('--top attend un entier positif');
  const format = values.format ?? 'text';
  if (!['text', 'md', 'json'].includes(format)) fail('--format attend text, md ou json');

  const { files, searched } = findSessionFiles({ dir: values.dir, project: values.project, all: values.all, sinceDays });
  if (!files.length) {
    fail(
      `aucune session trouvée dans ${searched}\n` +
        '  Lancer la commande depuis le dossier du projet, ou utiliser --project <chemin>, --all ou --dir <dossier>.',
    );
  }

  const result = analyze(readSessions(files), parseRatio(values['chars-per-token']));
  // Le nombre de sessions lues fait foi, même si certaines ne contiennent aucun appel d'outil.
  result.sessions = files.length;
  const report = format === 'json' ? renderJson(result) : format === 'md' ? renderMarkdown(result, top) : renderText(result, top);

  if (values.out) {
    writeFileSync(values.out, report.endsWith('\n') ? report : `${report}\n`);
    process.stderr.write(`tokenscope : rapport écrit dans ${values.out}\n`);
  } else {
    process.stdout.write(`${report}\n`);
  }
}

function cmdRun(args: string[]): void {
  const sep = args.indexOf('--');
  const own = sep >= 0 ? args.slice(0, sep) : [];
  const command = sep >= 0 ? args.slice(sep + 1) : args;
  if (!command.length) fail('aucune commande à lancer. Exemple : tokenscope run -- ng build');
  const { values } = parseArgs({
    args: own,
    options: {
      raw: { type: 'boolean' },
      quiet: { type: 'boolean' },
      'no-footer': { type: 'boolean' },
      'chars-per-token': { type: 'string' },
    },
  });
  const ratio = parseRatio(values['chars-per-token']);
  const line = command.join(' ');

  // shell: true pour que "ng", "mvnw.cmd" ou "npm" se résolvent comme dans un terminal (Windows compris).
  const child = spawn(line, { shell: true, stdio: ['inherit', 'pipe', 'pipe'] });
  const chunks: Buffer[] = [];
  child.stdout.on('data', (c: Buffer) => chunks.push(c));
  child.stderr.on('data', (c: Buffer) => chunks.push(c));
  child.on('error', (err) => fail(`impossible de lancer "${line}" : ${err.message}`));
  child.on('close', (code, signal) => {
    const raw = Buffer.concat(chunks).toString('utf8');
    const filtered = filterOutput(raw, classifyCommand(line), { footer: !values['no-footer'] });
    const before = estimateTokens(raw, ratio);
    const after = estimateTokens(filtered.output, ratio);
    const useRaw = values.raw || after >= before;
    const shown = useRaw ? raw : filtered.output;
    process.stdout.write(shown.endsWith('\n') || shown === '' ? shown : `${shown}\n`);
    if (!values.quiet) {
      process.stderr.write(`${renderMeasure(line, before, useRaw && !values.raw ? before : after, useRaw && !values.raw ? {} : filtered.dropped)}\n`);
    }
    // Le code de sortie de la commande d'origine est toujours transmis.
    process.exit(code ?? (signal ? 1 : 0));
  });
}

async function cmdFilter(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    options: {
      as: { type: 'string' },
      quiet: { type: 'boolean' },
      'no-footer': { type: 'boolean' },
      'chars-per-token': { type: 'string' },
    },
  });
  const ratio = parseRatio(values['chars-per-token']);
  const raw = await readStdin();
  const label = values.as ?? '';
  const filtered = filterOutput(raw, classifyCommand(label), { footer: !values['no-footer'] });
  process.stdout.write(filtered.output === '' ? '' : `${filtered.output}\n`);
  if (!values.quiet) {
    process.stderr.write(
      `${renderMeasure(label || 'entrée standard', estimateTokens(raw, ratio), estimateTokens(filtered.output, ratio), filtered.dropped)}\n`,
    );
  }
}

function cmdMeasure(args: string[]): void {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      as: { type: 'string' },
      'chars-per-token': { type: 'string' },
    },
  });
  const file = positionals[0];
  if (!file) fail('fichier manquant. Exemple : tokenscope measure build.log --as "ng build"');
  const ratio = parseRatio(values['chars-per-token']);
  let raw: string;
  try {
    raw = readFileSync(file, 'utf8');
  } catch (err) {
    fail(`lecture impossible : ${(err as Error).message}`);
  }
  const label = values.as ?? '';
  const cls = classifyCommand(label);
  const filtered = filterOutput(raw, cls);
  process.stdout.write(
    [
      `Fichier   : ${file}`,
      `Filtre    : ${label ? `${cls.tool} / ${cls.category}` : 'générique (préciser --as "<commande>" pour un filtre adapté)'}`,
      `Lignes    : ${filtered.linesBefore} → ${filtered.linesAfter}`,
      renderMeasure('tokens', estimateTokens(raw, ratio), estimateTokens(filtered.output, ratio), filtered.dropped),
      '',
    ].join('\n'),
  );
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  try {
    switch (command) {
      case 'analyze':
        return cmdAnalyze(rest);
      case 'run':
        return cmdRun(rest);
      case 'filter':
        return await cmdFilter(rest);
      case 'measure':
        return cmdMeasure(rest);
      case '-v':
      case '--version':
        process.stdout.write(`${VERSION}\n`);
        return;
      case undefined:
      case 'help':
      case '-h':
      case '--help':
        process.stdout.write(HELP);
        return;
      default:
        fail(`commande inconnue "${command}". Voir tokenscope --help.`);
    }
  } catch (err) {
    fail((err as Error).message);
  }
}

void main();
