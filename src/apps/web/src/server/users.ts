import { isProjectClassification, type ProjectClassification } from "@/domain/access";
import { firstLoginProfile, matchServiceUser, type LookupResult, type MatchClaim, type StoredUser } from "@/domain/sso";
import { Prisma, PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export type AccessLoad =
  | {
      kind: "ready";
      user: StoredUser;
      projects: { id: string; name: string; classification: ProjectClassification }[];
      designBody: string;
      folder: string;
      queueMode: "sequential" | "parallel";
      evolutionMode: "off" | "observe" | "experiment";
    }
  | { kind: "stopped"; user: StoredUser }
  | { kind: "unregistered" | "conflict" | "store" };

const globalForPrisma = globalThis as { devforgePrisma?: PrismaClient };

/**
 * 기존 사용자와 프로젝트 권한을 읽는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | account.id로 기존 사용자를 찾고 역할은 유지
 * 2026-12-14 | 소유 프로젝트만 반환 | 그룹 소속 대신 account.id로 범위를 계산
 * 2026-12-14 | 첫 성공 로그인에 프로필 생성 | 사전 등록 없이 account.id만 매핑
 */
export async function loadAccess(claim: MatchClaim): Promise<AccessLoad> {
  try {
    const rows = await db().devForgeUser.findMany({
      where: {
        OR: [
          { directoryId: claim.accountId },
          { issuer: claim.issuer, subject: claim.subject },
        ],
      },
    });
    const stored = rows.map((row: Parameters<typeof asStored>[0]): StoredUser | null => asStored(row));
    if (stored.some((row) => row === null)) return { kind: "conflict" };
    const known = stored.filter((row): row is StoredUser => row !== null);
    const match = matchServiceUser(known, claim);
    if (match.kind === "unregistered") return createFirstProfile(claim);
    if (match.kind !== "matched") return { kind: match.kind === "store" ? "store" : match.kind };
    if (profileChanged(match.user, match.next)) {
      try {
        await db().devForgeUser.update({
          where: { id: match.user.id },
          data: {
            subject: match.next.subject,
            directoryId: match.next.directoryId,
            displayName: match.next.displayName,
          },
        });
      } catch (error) {
        if (isUniqueConflict(error)) return { kind: "conflict" };
        throw error;
      }
    }
    if (match.next.status !== "active") return { kind: "stopped", user: match.next };
    const projects = await visibleProjects(match.next);
    return { kind: "ready", user: match.next, ...projects };
  } catch {
    return { kind: "store" };
  }
}

/**
 * 화면 판정에 쓰는 조회 결과로 바꾼다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 저장소 결과를 세션 판정에 연결
 */
export function lookupFromAccess(access: AccessLoad): LookupResult {
  if (access.kind === "ready" || access.kind === "stopped") return { kind: "matched", user: access.user, next: access.user };
  return { kind: access.kind };
}

/**
 * 중앙 account.id로 업무 프로필을 한 번 만든다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 관리자 역할은 저장하지 않음
 */
async function createFirstProfile(claim: MatchClaim): Promise<AccessLoad> {
  const draft = firstLoginProfile(claim);
  try {
    const created = await db().devForgeUser.create({ data: draft });
    const stored = asStored(created);
    if (!stored) return { kind: "conflict" };
    const projects = await visibleProjects(stored);
    return { kind: "ready", user: stored, ...projects };
  } catch (error) {
    if (!isUniqueConflict(error)) return { kind: "store" };
    const again = await db().devForgeUser.findFirst({ where: { directoryId: claim.accountId, issuer: claim.issuer } });
    const stored = again ? asStored(again) : null;
    if (!stored) return { kind: "conflict" };
    if (stored.status !== "active") return { kind: "stopped", user: stored };
    const projects = await visibleProjects(stored);
    return { kind: "ready", user: stored, ...projects };
  }
}

function db(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("database-url-missing");
  if (!globalForPrisma.devforgePrisma) {
    globalForPrisma.devforgePrisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }
  return globalForPrisma.devforgePrisma;
}

function asStored(row: {
  id: string;
  issuer: string;
  subject: string;
  directoryId: string | null;
  displayName: string;
  role: string;
  status: string;
  accessVersion: number;
}): StoredUser | null {
  if ((row.role !== "ADMIN" && row.role !== "USER") || (row.status !== "active" && row.status !== "stopped")) return null;
  return {
    id: row.id,
    issuer: row.issuer,
    subject: row.subject,
    directoryId: row.directoryId,
    displayName: row.displayName,
    role: row.role,
    status: row.status,
    accessVersion: row.accessVersion,
  };
}

function profileChanged(user: StoredUser, next: StoredUser): boolean {
  return user.subject !== next.subject || user.directoryId !== next.directoryId || user.displayName !== next.displayName;
}

function isUniqueConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * 이 계정의 프로젝트 구분만 저장한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 구분 변경은 승인을 만료하지 않음
 */
export async function saveProjectClassification(
  directoryId: string | null,
  workGroupId: string,
  classification: ProjectClassification,
): Promise<boolean> {
  if (!directoryId) return false;
  const updated = await db().workGroup.updateMany({
    where: { id: workGroupId, ownerDirectoryId: directoryId },
    data: { classification },
  });
  return updated.count === 1;
}

async function visibleProjects(user: StoredUser): Promise<Omit<Extract<AccessLoad, { kind: "ready" }>, "kind" | "user">> {
  const empty = { projects: [], designBody: "", folder: "", queueMode: "sequential" as const, evolutionMode: "off" as const };
  if (!user.directoryId) return empty;
  const workGroups = await db().workGroup.findMany({
    where: { ownerDirectoryId: user.directoryId },
    orderBy: { id: "asc" },
  });
  const projects = workGroups.map((group) => ({
    id: group.id,
    name: group.name,
    classification: isProjectClassification(group.classification) ? group.classification : "personal" as const,
  }));
  const first = workGroups[0];
  return {
    projects,
    designBody: first?.designBody ?? "",
    folder: first?.workspaceRoot ?? "",
    queueMode: first?.queueMode === "parallel" ? "parallel" : "sequential",
    evolutionMode: first?.evolutionMode === "observe" || first?.evolutionMode === "experiment" ? first.evolutionMode : "off",
  };
}
