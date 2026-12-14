export type ContextPiece = { id: string; localOnly: boolean; text: string };

export function selectContext(pieces: ContextPiece[], allowExternal: boolean): { kept: string[]; excluded: { id: string; reason: string }[]; externalTransfers: number } {
  const kept: string[] = [];
  const excluded: { id: string; reason: string }[] = [];
  let externalTransfers = 0;
  for (const piece of pieces) {
    if (piece.localOnly && !allowExternal) {
      excluded.push({ id: piece.id, reason: "local-only" });
      continue;
    }
    kept.push(piece.id);
    if (!piece.localOnly && allowExternal) externalTransfers += 1;
  }
  if (pieces.some((p) => p.localOnly) && !allowExternal) externalTransfers = 0;
  return { kept, excluded, externalTransfers };
}
