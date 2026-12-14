import path from "node:path";

const SECRET = /(^|\/)\.env($|\.)|(^|\/)credentials\.json$|(^|\/)\.git(\/|$)/;

export function resolveInside(root: string, relativePath: string): { ok: true; full: string } | { ok: false; reason: string } {
  if (path.isAbsolute(relativePath) || relativePath.includes("\0")) return { ok: false, reason: "absolute" };
  const normalized = path.normalize(relativePath);
  if (normalized.startsWith("..") || normalized.includes(`..${path.sep}`)) return { ok: false, reason: "escape" };
  if (SECRET.test(normalized.replaceAll("\\", "/"))) return { ok: false, reason: "protected" };
  const full = path.resolve(root, normalized);
  const rootResolved = path.resolve(root);
  if (full !== rootResolved && !full.startsWith(rootResolved + path.sep)) return { ok: false, reason: "escape" };
  return { ok: true, full };
}

export function folderChangeExpiresApprovals(previousRoot: string, nextRoot: string): boolean {
  return path.resolve(previousRoot) !== path.resolve(nextRoot);
}
