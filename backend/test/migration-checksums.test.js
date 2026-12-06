import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { migrationChecksums } from "../src/db/migration-checksums.js";

test("checksum de migração aceita os finais de linha históricos, mas não alterações no SQL", () => {
  const lf = "SELECT 1;\nSELECT 2;\n";
  const crlf = "SELECT 1;\r\nSELECT 2;\r\n";
  const historicalHash = (source) => createHash("sha256").update(source).digest("hex");
  for (const checkout of [lf, crlf]) {
    const { canonical, accepted } = migrationChecksums(checkout);
    assert.equal(canonical, historicalHash(lf));
    assert.ok(accepted.has(historicalHash(lf)));
    assert.ok(accepted.has(historicalHash(crlf)));
    assert.ok(!accepted.has(historicalHash(checkout.replace("SELECT 2", "SELECT 3"))));
    assert.ok(!accepted.has(historicalHash(checkout.trimEnd())));
  }
});
