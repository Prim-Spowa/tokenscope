/**
 * Classement d'une commande shell : à quelle famille appartient-elle
 * (build, tests, logs…) et quel outil la produit (Angular, Maven…).
 * Ce classement sert à regrouper la consommation et à choisir le bon filtre.
 */
export type Category = 'build' | 'test' | 'lint' | 'install' | 'logs' | 'git' | 'search' | 'read' | 'other';

export type Tool =
  | 'angular'
  | 'maven'
  | 'gradle'
  | 'npm'
  | 'jest'
  | 'cypress'
  | 'git'
  | 'docker'
  | 'shell';

export interface Classification {
  category: Category;
  tool: Tool;
  /** Forme courte et stable de la commande, utilisée pour les regroupements (ex. "mvn test"). */
  label: string;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  build: 'Build',
  test: 'Tests',
  lint: 'Lint / format',
  install: 'Installation',
  logs: 'Logs',
  git: 'Git',
  search: 'Recherche',
  read: 'Lecture de fichiers',
  other: 'Autres',
};

const OTHER: Classification = { category: 'other', tool: 'shell', label: 'autre' };

/** Découpe "cd front && ng build | tee x" en segments simples. */
export function splitSegments(command: string): string[] {
  return command
    .split(/&&|\|\||;|\||\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function words(segment: string): string[] {
  const out = segment.split(/\s+/).filter(Boolean);
  // Variables d'environnement en préfixe (CI=true ng test) et lanceurs (npx, sudo, time).
  while (out.length) {
    const w = out[0]!;
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || ['npx', 'sudo', 'time', 'call', 'exec'].includes(w)) out.shift();
    else break;
  }
  if (out.length) {
    // ./mvnw, .\gradlew.bat, node_modules/.bin/ng → mvnw, gradlew, ng
    out[0] = out[0]!
      .replace(/^.*[\\/]/, '')
      .replace(/\.(cmd|bat|exe|sh)$/i, '')
      .toLowerCase();
  }
  return out;
}

function firstArg(ws: string[], from = 1): string | undefined {
  return ws.slice(from).find((w) => !w.startsWith('-'));
}

function classifyNpmScript(script: string | undefined, runner: string): Classification {
  const s = script ?? '';
  const label = `${runner} run ${s}`.trim();
  if (/(^|[:\-_])(test|tests|e2e|cy|cypress|spec|coverage)([:\-_]|$)/.test(s)) return { category: 'test', tool: 'npm', label };
  if (/(^|[:\-_])(lint|format|prettier|eslint)([:\-_]|$)/.test(s)) return { category: 'lint', tool: 'npm', label };
  if (/(^|[:\-_])(build|compile|start|serve|dev|watch|bundle)([:\-_]|$)/.test(s)) return { category: 'build', tool: 'npm', label };
  return { category: 'other', tool: 'npm', label };
}

function classifySegment(segment: string): Classification {
  const ws = words(segment);
  const cmd = ws[0];
  if (!cmd) return OTHER;
  const sub = firstArg(ws);

  switch (cmd) {
    case 'ng': {
      const label = `ng ${sub ?? ''}`.trim();
      if (sub === 'test' || sub === 'e2e') return { category: 'test', tool: 'angular', label };
      if (sub === 'lint') return { category: 'lint', tool: 'angular', label };
      if (sub === 'build' || sub === 'serve' || sub === 'extract-i18n') return { category: 'build', tool: 'angular', label };
      return { category: 'other', tool: 'angular', label };
    }
    case 'mvn':
    case 'mvnw':
    case 'mvnd': {
      const goals = ws.slice(1).filter((w) => !w.startsWith('-'));
      const label = `mvn ${goals.join(' ')}`.trim();
      if (goals.some((g) => /^dependency:/.test(g))) return { category: 'install', tool: 'maven', label };
      if (goals.some((g) => /^(test|verify|integration-test|surefire:test|failsafe:.*)$/.test(g)))
        return { category: 'test', tool: 'maven', label };
      return { category: 'build', tool: 'maven', label };
    }
    case 'gradle':
    case 'gradlew': {
      const tasks = ws.slice(1).filter((w) => !w.startsWith('-'));
      const label = `gradle ${tasks.join(' ')}`.trim();
      if (tasks.some((t) => /(^|:)dependencies$/.test(t))) return { category: 'install', tool: 'gradle', label };
      if (tasks.some((t) => /(^|:)(test|check|integrationTest)$/.test(t))) return { category: 'test', tool: 'gradle', label };
      return { category: 'build', tool: 'gradle', label };
    }
    case 'npm':
    case 'pnpm':
    case 'yarn': {
      if (sub === undefined && cmd === 'yarn') return { category: 'install', tool: 'npm', label: 'yarn install' };
      if (['install', 'i', 'ci', 'add', 'update', 'up'].includes(sub ?? ''))
        return { category: 'install', tool: 'npm', label: `${cmd} install` };
      if (['test', 't'].includes(sub ?? '')) return { category: 'test', tool: 'npm', label: `${cmd} test` };
      if (['run', 'run-script'].includes(sub ?? '')) return classifyNpmScript(firstArg(ws, ws.indexOf(sub!) + 1), cmd);
      if (cmd !== 'npm' && sub) return classifyNpmScript(sub, cmd);
      return { category: 'other', tool: 'npm', label: `${cmd} ${sub ?? ''}`.trim() };
    }
    case 'jest':
    case 'vitest':
    case 'karma':
    case 'playwright':
      return { category: 'test', tool: 'jest', label: cmd };
    case 'cypress':
      return { category: 'test', tool: 'cypress', label: `cypress ${sub ?? ''}`.trim() };
    case 'tsc':
      return { category: 'build', tool: 'npm', label: 'tsc' };
    case 'eslint':
    case 'prettier':
      return { category: 'lint', tool: 'npm', label: cmd };
    case 'git':
      return { category: 'git', tool: 'git', label: `git ${sub ?? ''}`.trim() };
    case 'docker':
    case 'docker-compose':
    case 'kubectl': {
      const rest = ws.slice(1);
      if (rest.includes('logs')) return { category: 'logs', tool: 'docker', label: `${cmd} logs` };
      if (rest.includes('build')) return { category: 'build', tool: 'docker', label: `${cmd} build` };
      return { category: 'other', tool: 'docker', label: `${cmd} ${sub ?? ''}`.trim() };
    }
    case 'journalctl':
      return { category: 'logs', tool: 'shell', label: cmd };
    case 'tail':
      return { category: 'logs', tool: 'shell', label: 'tail' };
    case 'cat':
    case 'head':
    case 'less':
    case 'more':
    case 'type':
    case 'get-content':
      if (ws.slice(1).some((w) => /\.(log|out)\b/i.test(w) || /[\\/]logs?[\\/]/i.test(w)))
        return { category: 'logs', tool: 'shell', label: `${cmd} *.log` };
      return { category: 'read', tool: 'shell', label: cmd };
    case 'grep':
    case 'rg':
    case 'find':
    case 'fd':
    case 'ls':
    case 'dir':
    case 'tree':
    case 'select-string':
    case 'get-childitem':
      return { category: 'search', tool: 'shell', label: cmd };
    default:
      return { category: 'other', tool: 'shell', label: cmd };
  }
}

/**
 * Classe une commande complète. Pour une commande composée
 * ("cd api && ./mvnw test | tail -50"), on retient le premier segment
 * qui correspond à un build, des tests, un lint ou une installation ;
 * à défaut, le premier segment reconnu.
 */
export function classifyCommand(command: string): Classification {
  const all = splitSegments(command)
    .map(classifySegment)
    .filter((c) => !(c.tool === 'shell' && ['cd', 'pushd', 'popd', 'export', 'set', 'echo'].includes(c.label)));
  if (!all.length) return OTHER;
  const strong = all.find((c) => ['build', 'test', 'lint', 'install'].includes(c.category));
  if (strong) return strong;
  return all.find((c) => c.category !== 'other') ?? all[0]!;
}
