export const FIXTURE_TOOLS = {
  complete: "normal",
  fail_then_succeed: "normal",
  pay: "payment",
  remove: "delete",
} as const;

export function callAllowed(allow: string[], tool: string): boolean {
  return allow.includes(tool);
}

export function mcpLinksUnchanged(before: string[], afterModelSwitch: string[]): boolean {
  return before.join("|") === afterModelSwitch.join("|");
}
