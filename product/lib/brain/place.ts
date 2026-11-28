// Where the Brain reads from: the repository's folder brain/, and the product's own code beside it. Server only.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

/** /brain is served on a developer's machine and on the test site; a production build serves it only when the
 *  setting BRAIN_ROUTE is 1 (the test site sets it; the live site does not). */
export const brainOn = (): boolean => process.env.BRAIN_ROUTE === "1" || process.env.NODE_ENV !== "production";

/** The repository's root: BRAIN_REPO_DIR, else the folder above the product. */
// (the files the Brain reads are named for the build in next.config.ts, outputFileTracingIncludes: not the whole project)
export const repoDir = (): string => resolve(/* turbopackIgnore: true */ process.env.BRAIN_REPO_DIR || join(/* turbopackIgnore: true */ process.cwd(), ".."));
export const productDir = (): string => join(repoDir(), "product");
export const brainDir = (): string => join(repoDir(), "brain");
/** The Brain's bundle (brain-ui/, vendored at the root) and the pages' data that brain generate wrote. */
export const bundleDir = (): string => join(repoDir(), "brain-ui");
export const dataDir = (): string => join(productDir(), ".brain", "data");

/** A path under `root`, or null when `rel` would leave it. */
export function inside(root: string, rel: string): string | null {
  const full = resolve(root, rel);
  const back = relative(root, full);
  if (back.startsWith("..") || isAbsolute(back)) return null;
  return full;
}

/** A path as the repository names it: forward slashes, from the root. */
export const repoPath = (full: string): string => relative(repoDir(), full).split(sep).join("/");

export function readText(full: string): string | null {
  try {
    return readFileSync(full, "utf8");
  } catch {
    return null;
  }
}

export function readJson<T>(full: string): T | null {
  const text = readText(full);
  if (text === null) return null;
  return JSON.parse(text) as T;
}

/** The files of a folder (not below it) whose names match, sorted by name. */
export function filesIn(dir: string, match: RegExp): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => match.test(n) && statSync(join(dir, n)).isFile())
    .sort()
    .map((n) => join(dir, n));
}

const SKIP = new Set(["node_modules", ".next", ".git", "test-results", "playwright-report", ".data", "film"]);

/** Every file under a folder whose name matches, skipping what is built or installed. */
export function walk(dir: string, match: RegExp, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, match, out);
    else if (match.test(entry.name)) out.push(full);
  }
  return out.sort();
}

/** The office's settings for this product (brain/office.json): its repository, its test branch, its test site. */
export type OfficeSettings = { repo: string; testBranch: string; testSite: string };
export function officeSettings(): OfficeSettings {
  const read = readJson<Partial<OfficeSettings>>(join(brainDir(), "office.json")) ?? {};
  return { repo: read.repo ?? "", testBranch: read.testBranch ?? "test", testSite: read.testSite ?? "" };
}
