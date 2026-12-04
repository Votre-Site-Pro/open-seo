// ACSD - the sign-in rule end to end on the real migrations: a password
// sign-in with two-factor on needs a code; the code completes it.
import { createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/libsql";
import { sort } from "remeda";
import { describe, expect, it } from "vitest";
import * as d1Schema from "@/db/d1/schema";
import { acsdD1AuthSchema } from "@/db/acsd-auth.schema";
import { acsdAuthPlugins } from "@/acsd/auth/plugins";

const BASE_URL = "http://localhost:3000";

const resetLinks: string[] = [];

async function createAuth() {
  const client = createClient({ url: "file::memory:" });
  const files = sort(
    readdirSync("drizzle/sqlite").filter((file) => file.endsWith(".sql")),
    (a, b) => a.localeCompare(b),
  );
  for (const file of files)
    await client.executeMultiple(
      readFileSync(`drizzle/sqlite/${file}`, "utf8").replaceAll(
        "--> statement-breakpoint",
        "",
      ),
    );
  return betterAuth({
    baseURL: BASE_URL,
    secret: "test-secret-test-secret-test-secret-123",
    database: drizzleAdapter(drizzle(client), {
      provider: "sqlite",
      schema: { ...d1Schema, ...acsdD1AuthSchema },
    }),
    emailAndPassword: {
      enabled: true,
      sendResetPassword: async ({ url }) => {
        resetLinks.push(url);
      },
    },
    plugins: acsdAuthPlugins(BASE_URL),
  });
}

function base32Decode(input: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of input.replace(/=+$/, "").toUpperCase())
    bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8)
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

function totp(secret: string) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hmac = createHmac("sha1", base32Decode(secret))
    .update(counter)
    .digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return value.toString().padStart(6, "0");
}

function cookiesFrom(headers: Headers) {
  return headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

describe("ACSD sign-in security", () => {
  it("asks a password sign-in for the authenticator code once two-factor is on", async () => {
    const auth = await createAuth();
    const credentials = {
      email: "client@example.com",
      password: "Pass-1234-word",
    };
    await auth.api.signUpEmail({ body: { ...credentials, name: "Client" } });

    const first = await auth.api.signInEmail({
      body: credentials,
      returnHeaders: true,
    });
    const session = { cookie: cookiesFrom(first.headers) };
    const enrollment = await auth.api.enableTwoFactor({
      headers: new Headers(session),
      body: { password: credentials.password },
    });
    const secret = new URL(enrollment.totpURI).searchParams.get("secret") ?? "";
    await auth.api.verifyTOTP({
      headers: new Headers(session),
      body: { code: totp(secret) },
    });

    const second = await auth.api.signInEmail({
      body: credentials,
      returnHeaders: true,
    });
    expect(second.response).toMatchObject({ twoFactorRedirect: true });

    const verified = await auth.api.verifyTOTP({
      headers: new Headers({ cookie: cookiesFrom(second.headers) }),
      body: { code: totp(secret) },
    });
    expect(verified.token).toBeTruthy();
  });

  it("keeps the authenticator code after a password reset by email", async () => {
    const auth = await createAuth();
    const email = "reset@example.com";
    await auth.api.signUpEmail({
      body: { email, password: "Old-Pass-1234", name: "Reset" },
    });
    const first = await auth.api.signInEmail({
      body: { email, password: "Old-Pass-1234" },
      returnHeaders: true,
    });
    const session = { cookie: cookiesFrom(first.headers) };
    const enrollment = await auth.api.enableTwoFactor({
      headers: new Headers(session),
      body: { password: "Old-Pass-1234" },
    });
    const secret = new URL(enrollment.totpURI).searchParams.get("secret") ?? "";
    await auth.api.verifyTOTP({
      headers: new Headers(session),
      body: { code: totp(secret) },
    });

    await auth.api.requestPasswordReset({
      body: { email, redirectTo: `${BASE_URL}/reset-password` },
    });
    const token = new URL(resetLinks.at(-1) ?? "").pathname.split("/").pop();
    await auth.api.resetPassword({
      body: { newPassword: "New-Pass-5678", token },
    });

    const after = await auth.api.signInEmail({
      body: { email, password: "New-Pass-5678" },
    });
    expect(after).toMatchObject({ twoFactorRedirect: true });
  });
});
