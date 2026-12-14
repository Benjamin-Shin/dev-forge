import { cookies } from "next/headers";
import { sampleAdminLoginAllowed, type SessionConfig } from "@/domain/identity";
import { canOpenAdmin, visibleWorkGroups, type AccessUser } from "@/domain/access";

export type AppState = {
  user: AccessUser & { displayName: string } | null;
  projects: { id: string; name: string }[];
  messages: { id: string; body: string; role: string }[];
  designBody: string;
  folder: string;
  queueMode: "sequential" | "parallel";
  evolutionMode: "off" | "observe" | "experiment";
};

const seedProjects = [
  { id: "alpha", name: "알파" },
  { id: "beta", name: "베타" },
];

function configFromEnv(): SessionConfig {
  return {
    nodeEnv: process.env.NODE_ENV === "production" ? "production" : "development",
    issuer: process.env.ENJOYID_ISSUER,
    clientId: process.env.ENJOYID_CLIENT_ID,
    clientSecret: process.env.ENJOYID_CLIENT_SECRET,
    allowFakeAuth: process.env.ALLOW_FAKE_AUTH === "1",
  };
}

export async function currentState(): Promise<AppState> {
  const config = configFromEnv();
  const jar = await cookies();
  const fake = jar.get("devforge_fake")?.value;
  const allowFake = sampleAdminLoginAllowed(config) && fake === "user";
  const user = allowFake
    ? { id: "local-user", role: "USER" as const, status: "active" as const, displayName: "로컬 확인" }
    : null;
  if (!user) {
    return { user: null, projects: [], messages: [], designBody: "", folder: "", queueMode: "sequential", evolutionMode: "off" };
  }
  const groups = [{ id: "g", status: "active" as const, version: 1 }];
  const members = [{ groupId: "g", userId: user.id }];
  const grants = seedProjects.map((project) => ({ groupId: "g", workGroupId: project.id }));
  const visible = new Set(visibleWorkGroups(user, groups, members, grants));
  return {
    user,
    projects: seedProjects.filter((project) => visible.has(project.id)),
    messages: [{ id: "m1", role: "user", body: "이 프로젝트의 목록 화면을 검토해 주세요." }],
    designBody: "- 목록 테이블은 페이지네이션을 쓴다",
    folder: "",
    queueMode: "sequential",
    evolutionMode: "off",
  };
}

export function adminAllowed(user: AppState["user"]): boolean {
  return canOpenAdmin(user);
}

export { configFromEnv };
