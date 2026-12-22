/**
 * Lists source files under src that have no matching test file.
 *
 * A source file has a test when a `.test.ts(x)` or `.spec.ts(x)` file with the
 * same base name sits beside it or in a sibling `__tests__` directory.
 * Test files, test helper folders (`__tests__`, `__mocks__`, `test-utils`) and
 * type-only files (`*.d.ts`, `types.ts`, `types/`, `*.types.ts`) are skipped.
 *
 * Usage:
 *   node --experimental-strip-types scripts/check-tested-files.ts [--strict] [--root src]
 *
 * Without `--strict` the script only prints the list and exits 0. With
 * `--strict` it exits 1 when at least one source file has no matching test.
 */

declare const process: {
  argv: string[];
  env: Record<string, string | undefined>;
  stdout: { write(chunk: string): void };
  stderr: { write(chunk: string): void };
  exitCode?: number;
  /** Node 22.3+; used instead of `require`, which is undefined in ESM. */
  getBuiltinModule?: (id: string) => any;
};

export const DEFAULT_ROOT = "src";
export const USAGE = "Usage: check-tested-files.ts [--strict] [--root <dir>]\n";

const SOURCE_FILE_PATTERN = /\.(ts|tsx)$/;
const TEST_FILE_PATTERN = /\.(test|spec)\.(ts|tsx)$/;
const TEST_DIR_PATTERN = /(^|\/)(__tests__|__mocks__|test-utils)(\/|$)/;
const DECLARATION_FILE_PATTERN = /\.d\.tsx?$/;
const TYPE_ONLY_NAME_PATTERN = /^(types|.*\.types)\.(ts|tsx)$/;
const TYPES_DIR_PATTERN = /(^|\/)types(\/|$)/;

export interface CheckTestsOptions {
  root: string;
  strict: boolean;
}

function normalize(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/^\.\//, "");
}

function basename(filePath: string): string {
  const normalized = normalize(filePath);
  const slash = normalized.lastIndexOf("/");
  return slash >= 0 ? normalized.slice(slash + 1) : normalized;
}

export function isTestFile(filePath: string): boolean {
  const normalized = normalize(filePath);
  if (TEST_DIR_PATTERN.test(normalized)) return true;
  return TEST_FILE_PATTERN.test(normalized);
}

export function isTypeOnlyFile(filePath: string): boolean {
  const normalized = normalize(filePath);
  if (TYPES_DIR_PATTERN.test(normalized)) return true;
  const name = basename(normalized);
  return DECLARATION_FILE_PATTERN.test(name) || TYPE_ONLY_NAME_PATTERN.test(name);
}

export function isSourceFile(filePath: string): boolean {
  const normalized = normalize(filePath);
  return (
    SOURCE_FILE_PATTERN.test(normalized) &&
    !isTestFile(normalized) &&
    !isTypeOnlyFile(normalized)
  );
}

export function hasMatchingTest(sourceFile: string, files: readonly string[]): boolean {
  const normalizedSource = normalize(sourceFile);
  const slash = normalizedSource.lastIndexOf("/");
  const dir = slash >= 0 ? normalizedSource.slice(0, slash) : "";
  const base = basename(normalizedSource).replace(/\.(ts|tsx)$/, "");
  const testDirs = dir ? [dir, `${dir}/__tests__`] : ["", "__tests__"];

  return files.some((file) => {
    const normalizedFile = normalize(file);
    if (!isTestFile(normalizedFile)) return false;

    return testDirs.some((testDir) => {
      const prefix = testDir ? `${testDir}/` : "";
      if (!normalizedFile.startsWith(prefix)) return false;
      const name = normalizedFile.slice(prefix.length);
      if (!name || name.includes("/")) return false;
      return (
        name === `${base}.test.ts` ||
        name === `${base}.test.tsx` ||
        name === `${base}.spec.ts` ||
        name === `${base}.spec.tsx` ||
        (name.startsWith(`${base}.`) && TEST_FILE_PATTERN.test(name))
      );
    });
  });
}

export function findUntestedFiles(files: readonly string[]): string[] {
  const normalized = files.map(normalize);
  return normalized
    .filter(isSourceFile)
    .filter((file) => !hasMatchingTest(file, normalized))
    .sort((a, b) => a.localeCompare(b));
}

export function formatReport(untested: readonly string[], strict = false): string {
  if (untested.length === 0) {
    return "All source files have a matching test.\n";
  }

  const lines = [
    "Source files without a matching test:",
    ...untested.map((file) => `  - ${file}`),
    "",
    `${untested.length} source file${untested.length === 1 ? "" : "s"} with no matching test.`,
  ];
  if (strict) lines.push("Strict mode: exit 1 because untested files were found.");
  return `${lines.join("\n")}\n`;
}

export function parseArgs(argv: readonly string[]): CheckTestsOptions {
  let root = DEFAULT_ROOT;
  let strict = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--strict") {
      strict = true;
    } else if (arg === "--root") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) throw new Error("--root requires a directory");
      root = next;
      i += 1;
    } else if (arg.startsWith("--root=")) {
      const next = arg.slice("--root=".length);
      if (!next) throw new Error("--root requires a directory");
      root = next;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { root, strict };
}

function fsModule(): any {
  const getBuiltinModule = process.getBuiltinModule;
  if (!getBuiltinModule) {
    throw new Error("Node 22.3 or newer is required to run scripts/check-tested-files.ts");
  }
  return getBuiltinModule("fs");
}

function walk(dir: string, out: string[]): void {
  const fs = fsModule();
  const entries = fs.readdirSync(dir, { withFileTypes: true }) as {
    name: string;
    isDirectory: () => boolean;
    isFile: () => boolean;
  }[];
  for (const entry of entries) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.isFile() && SOURCE_FILE_PATTERN.test(entry.name)) {
      out.push(normalize(full));
    }
  }
}

export function collectFiles(root: string = DEFAULT_ROOT): string[] {
  const fs = fsModule();
  const normalizedRoot = normalize(root).replace(/\/+$/, "");
  if (!normalizedRoot) throw new Error("Source directory is required");
  if (!fs.existsSync(normalizedRoot) || !fs.statSync(normalizedRoot).isDirectory()) {
    throw new Error(`Source directory not found: ${normalizedRoot}`);
  }
  const files: string[] = [];
  walk(normalizedRoot, files);
  return files.sort((a, b) => a.localeCompare(b));
}

function main(argv: string[]): void {
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(USAGE);
    return;
  }

  let options: CheckTestsOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid arguments";
    process.stderr.write(`${message}\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  let files: string[];
  try {
    files = collectFiles(options.root);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to read source directory";
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
    return;
  }

  const untested = findUntestedFiles(files);
  process.stdout.write(formatReport(untested, options.strict));

  if (options.strict && untested.length > 0) {
    process.stderr.write(`::error::${untested.length} source file(s) have no matching test.\n`);
    process.exitCode = 1;
  }
}

if (String(process.argv[1] ?? "").endsWith("check-tested-files.ts")) {
  main(process.argv.slice(2));
}
