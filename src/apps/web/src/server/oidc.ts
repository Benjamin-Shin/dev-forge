import {
  authorizationParameters,
  registeredCallbackUrl,
  type OidcTxn,
  type SsoConfig,
} from "@/domain/sso";
import * as oidc from "openid-client";

let cached: Promise<oidc.Configuration> | null = null;
let cachedKey = "";

/**
 * Discovery로 OIDC 설정을 읽고 Client Secret Basic을 쓴다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 등록된 issuer의 토큰 인증 방식 사용
 */
export async function oidcConfiguration(config: SsoConfig): Promise<oidc.Configuration> {
  const key = `${config.issuer}|${config.clientId}`;
  if (!cached || cachedKey !== key) {
    cachedKey = key;
    cached = oidc
      .discovery(
        new URL(config.issuer),
        config.clientId,
        { client_secret: config.clientSecret },
        oidc.ClientSecretBasic(config.clientSecret),
        { timeout: 15 },
      )
      .catch((error: unknown) => {
        cached = null;
        throw error;
      });
  }
  return cached;
}

/**
 * 등록된 콜백으로 인가 요청을 시작한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | state, nonce, PKCE를 요청마다 생성
 */
export async function createLoginRedirect(config: SsoConfig, reauthenticate: boolean): Promise<{ url: URL; txn: OidcTxn }> {
  const verifier = oidc.randomPKCECodeVerifier();
  const challenge = await oidc.calculatePKCECodeChallenge(verifier);
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const configuration = await oidcConfiguration(config);
  const url = oidc.buildAuthorizationUrl(
    configuration,
    authorizationParameters({
      redirectUri: config.redirectUri,
      challenge,
      state,
      nonce,
      reauthenticate,
    }),
  );
  return { url, txn: { v: 1, state, nonce, verifier, redirectUri: config.redirectUri } };
}

export type ExchangedLogin = {
  accessToken: string;
  refreshToken: string | null;
  idToken: string | null;
  accessExpiresAt: number;
  claims: { iss?: string; sub?: string; aud?: string | string[]; exp?: number; azp?: string };
};

/**
 * 인가 코드와 PKCE를 검증하고 토큰으로 교환한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | state, nonce, PKCE, ID 토큰 검증
 */
export async function exchangeCode(config: SsoConfig, requestUrl: string, txn: OidcTxn): Promise<ExchangedLogin | null> {
  const configuration = await oidcConfiguration(config);
  const tokens = await oidc.authorizationCodeGrant(configuration, registeredCallbackUrl(requestUrl), {
    pkceCodeVerifier: txn.verifier,
    expectedState: txn.state,
    expectedNonce: txn.nonce,
    idTokenExpected: true,
  });
  const claims = tokens.claims();
  const expiresIn = tokens.expiresIn();
  if (!tokens.access_token || !expiresIn || !claims) return null;
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    idToken: tokens.id_token ?? null,
    accessExpiresAt: Date.now() + expiresIn * 1000,
    claims: {
      iss: claims.iss,
      sub: claims.sub,
      aud: claims.aud,
      exp: claims.exp,
      azp: typeof claims.azp === "string" ? claims.azp : undefined,
    },
  };
}

/**
 * 아직 끝나지 않은 세션의 access token만 갱신한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | refresh token으로 access token 재발급
 */
export async function refreshAccessToken(config: SsoConfig, refreshToken: string): Promise<{ accessToken: string; refreshToken: string | null; accessExpiresAt: number } | null> {
  const configuration = await oidcConfiguration(config);
  const tokens = await oidc.refreshTokenGrant(configuration, refreshToken);
  const expiresIn = tokens.expiresIn();
  if (!tokens.access_token || !expiresIn) return null;
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    accessExpiresAt: Date.now() + expiresIn * 1000,
  };
}

/**
 * Discovery에 로그아웃 주소가 있을 때만 반환한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | end_session_endpoint 확인
 */
export async function endSessionEndpoint(config: SsoConfig): Promise<string | null> {
  try {
    const configuration = await oidcConfiguration(config);
    return configuration.serverMetadata().end_session_endpoint ?? null;
  } catch {
    return null;
  }
}
