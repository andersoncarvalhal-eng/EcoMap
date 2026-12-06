import { createHash } from "node:crypto";

function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

export function migrationChecksums(sql) {
  const lf = sql.replaceAll("\r\n", "\n");
  const canonical = sha256(lf);
  // Older runners hashed the checkout as read, including Windows line endings.
  const accepted = new Set([canonical, sha256(sql), sha256(lf.replaceAll("\n", "\r\n"))]);
  return { canonical, accepted };
}
