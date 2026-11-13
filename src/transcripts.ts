/**
 * Lecture des sessions Claude Code.
 *
 * Claude Code enregistre chaque session dans un fichier JSONL :
 *   ~/.claude/projects/<chemin-du-projet-encodé>/<id-de-session>.jsonl
 * Chaque ligne est un message. Les appels d'outils apparaissent comme des blocs
 * "tool_use" (côté assistant) et leurs résultats comme des blocs "tool_result"
 * (côté utilisateur), reliés par un identifiant.
 *
 * Ce format est interne à Claude Code et peut évoluer : la lecture est donc
 * tolérante (toute ligne illisible ou inattendue est ignorée).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

/** Outils qui exécutent une commande shell. */
const SHELL_TOOLS = new Set(['Bash', 'PowerShell', 'BashOutput']);

export interface ToolRun {
  sessionId: string;
  timestamp?: string;
  /** Nom de l'outil Claude Code : Bash, Read, Grep… */
  toolName: string;
  /** Commande exécutée, pour les outils shell uniquement. */
  command?: string;
  /** Texte renvoyé au modèle : c'est lui qui consomme des tokens d'entrée. */
  output: string;
  isError: boolean;
}

export function claudeProjectsDir(): string {
  const base = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
  return join(base, 'projects');
}

/** Claude Code nomme le dossier d'un projet d'après son chemin, en remplaçant tout caractère spécial par "-". */
export function encodeProjectPath(projectPath: string): string {
  return resolve(projectPath).replace(/[^a-zA-Z0-9]/g, '-');
}

export interface FindOptions {
  /** Dossier contenant directement des fichiers .jsonl (prioritaire). */
  dir?: string;
  /** Chemin du projet dont on veut les sessions (par défaut : dossier courant). */
  project?: string;
  /** Toutes les sessions de tous les projets. */
  all?: boolean;
  /** Ne garder que les sessions modifiées depuis N jours. */
  sinceDays?: number;
}

function listJsonl(dir: string, recursive: boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (recursive) out.push(...listJsonl(full, true));
    } else if (entry.name.endsWith('.jsonl') && !entry.name.startsWith('.')) {
      out.push(full);
    }
  }
  return out;
}

export function findSessionFiles(options: FindOptions = {}): { files: string[]; searched: string } {
  let searched: string;
  let files: string[];
  if (options.dir) {
    searched = resolve(options.dir);
    files = listJsonl(searched, true);
  } else if (options.all) {
    // Un dossier par projet ; les sous-dossiers (transcriptions de sous-agents) ne sont pas lus.
    searched = claudeProjectsDir();
    files = existsSync(searched)
      ? readdirSync(searched, { withFileTypes: true })
          .filter((e) => e.isDirectory())
          .flatMap((e) => listJsonl(join(searched, e.name), false))
      : [];
  } else {
    searched = join(claudeProjectsDir(), encodeProjectPath(options.project ?? process.cwd()));
    files = listJsonl(searched, false);
  }
  if (options.sinceDays !== undefined) {
    const limit = Date.now() - options.sinceDays * 24 * 60 * 60 * 1000;
    files = files.filter((f) => statSync(f).mtimeMs >= limit);
  }
  return { files: files.sort(), searched };
}

/** Le contenu d'un tool_result est soit une chaîne, soit une liste de blocs ; on n'en garde que le texte. */
function flattenContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((block) => {
      if (typeof block === 'string') return block;
      if (block && typeof block === 'object' && typeof (block as { text?: unknown }).text === 'string') {
        return (block as { text: string }).text;
      }
      return '';
    })
    .filter(Boolean)
    .join('\n');
}

interface Pending {
  toolName: string;
  command?: string;
}

export function parseSession(text: string, sessionId: string): ToolRun[] {
  const pending = new Map<string, Pending>();
  const runs: ToolRun[] = [];

  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let entry: any;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const content = entry?.message?.content;
    if (!Array.isArray(content)) continue;

    for (const block of content) {
      if (!block || typeof block !== 'object') continue;
      if (block.type === 'tool_use' && typeof block.id === 'string' && typeof block.name === 'string') {
        const command = SHELL_TOOLS.has(block.name) && typeof block.input?.command === 'string' ? block.input.command : undefined;
        pending.set(block.id, { toolName: block.name, command });
      } else if (block.type === 'tool_result' && typeof block.tool_use_id === 'string') {
        const call = pending.get(block.tool_use_id);
        if (!call) continue;
        pending.delete(block.tool_use_id);
        runs.push({
          sessionId,
          timestamp: typeof entry.timestamp === 'string' ? entry.timestamp : undefined,
          toolName: call.toolName,
          command: call.command,
          output: flattenContent(block.content),
          isError: block.is_error === true,
        });
      }
    }
  }
  return runs;
}

export function readSessions(files: string[]): ToolRun[] {
  return files.flatMap((file) => parseSession(readFileSync(file, 'utf8'), basename(file, '.jsonl')));
}
