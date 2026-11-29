import { SignJWT, jwtVerify } from "jose";

const TOKEN_ISSUER = "ecomap-api";
const TOKEN_AUDIENCE = "ecomap-client";
export const ACCESS_TOKEN_TTL_SECONDS = 2 * 60 * 60;

function getSigningKey(secret = process.env.JWT_SECRET) {
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32) {
    const error = new Error("JWT_SECRET não configurada ou muito curta.");
    error.code = "JWT_SECRET_NOT_CONFIGURED";
    throw error;
  }

  return new TextEncoder().encode(secret);
}

export async function createAccessToken(user, secret) {
  return new SignJWT({ role: user.tipo })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(String(ACCESS_TOKEN_TTL_SECONDS) + "s")
    .sign(getSigningKey(secret));
}

export async function verifyAccessToken(token, secret) {
  const { payload } = await jwtVerify(token, getSigningKey(secret), {
    algorithms: ["HS256"],
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE
  });

  if (
    typeof payload.sub !== "string"
    || !["COMUM", "ADMIN"].includes(payload.role)
  ) {
    throw new Error("Token inválido.");
  }

  return payload;
}
