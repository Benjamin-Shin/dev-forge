export type GroupStatus = "active" | "stopped";
export type ServiceRole = "ADMIN" | "USER";

export type AccessUser = {
  id: string;
  role: ServiceRole;
  status: "active" | "stopped";
};

export type AccessGroup = { id: string; status: GroupStatus; version: number };
export type Membership = { groupId: string; userId: string };
export type Grant = { groupId: string; workGroupId: string };

export function visibleWorkGroups(
  user: AccessUser,
  groups: AccessGroup[],
  members: Membership[],
  grants: Grant[],
): string[] {
  if (user.status !== "active") return [];
  const mine = new Set(members.filter((m) => m.userId === user.id).map((m) => m.groupId));
  const active = new Set(groups.filter((g) => g.status === "active" && mine.has(g.id)).map((g) => g.id));
  const ids = new Set<string>();
  for (const grant of grants) {
    if (active.has(grant.groupId)) ids.add(grant.workGroupId);
  }
  return [...ids].sort();
}

export function canOpenAdmin(user: AccessUser | null): boolean {
  return user?.role === "ADMIN" && user.status === "active";
}

export function lastAdminRemovalBlocked(activeAdminCount: number, removingSelf: boolean): boolean {
  return activeAdminCount <= 1 || removingSelf;
}
