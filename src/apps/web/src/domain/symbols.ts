import ts from "typescript";

export type SymbolHit = { workGroupId: string; name: string; relativePath: string; fileHash: string };

export function indexFunctions(workGroupId: string, relativePath: string, source: string, fileHash: string): SymbolHit[] {
  const file = ts.createSourceFile(relativePath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const hits: SymbolHit[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name) {
      hits.push({ workGroupId, name: node.name.text, relativePath, fileHash });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return hits;
}

export function lookup(index: SymbolHit[], workGroupId: string, name: string): SymbolHit[] {
  return index.filter((hit) => hit.workGroupId === workGroupId && hit.name === name);
}
