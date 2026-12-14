export type ServiceRole = "ADMIN" | "USER";
export type ProjectClassification = "company" | "personal";

export type AccessUser = {
  id: string;
  role: ServiceRole;
  status: "active" | "stopped";
  directoryId: string | null;
};

export type OwnedProject = {
  id: string;
  ownerDirectoryId: string | null;
  classification: ProjectClassification;
};

/**
 * 문자열을 회사·개인 구분으로 확인한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 프로젝트 구분 값만 허용
 */
export function isProjectClassification(value: string): value is ProjectClassification {
  return value === "company" || value === "personal";
}

/**
 * 이 계정이 소유한 프로젝트만 고른다.
 *
 * @history
 * 2026-12-14 | 계정 소유로 범위를 계산 | 그룹 합집합 권한을 제거
 */
export function visibleProjectIds(accountId: string, projects: OwnedProject[]): string[] {
  if (!accountId) return [];
  return projects.filter((project) => project.ownerDirectoryId === accountId).map((project) => project.id).sort();
}

/**
 * 회사·개인 구분을 바꿔도 승인을 만료하지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 구분은 권한 철회가 아님
 */
export function classificationExpiresApprovals(): boolean {
  return false;
}
