export function principlesBeforeEdit(body: string, proposal: string): { pass: boolean; violated: string | null } {
  const lines = body.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("- "));
  if (lines.length === 0) return { pass: true, violated: null };
  for (const line of lines) {
    if (line.includes("페이지네이션") && proposal.includes("전체 목록")) {
      return { pass: false, violated: line.replace(/^- /, "") };
    }
  }
  return { pass: true, violated: null };
}

export function coreMayOverwriteDesign(): boolean {
  return false;
}
