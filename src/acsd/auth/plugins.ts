// ACSD - sign-in security for the self-hosted (password mode) edition:
// a password sign-in needs an authenticator-app code (two-factor plugin), a
// passkey sign-in (fingerprint, face, device PIN) does not. The two-factor
// plugin only intercepts the password route, so passkeys skip it by design.
import { passkey } from "@better-auth/passkey";
import { twoFactor } from "better-auth/plugins";

export const ACSD_APP_NAME = "OpenSEO Votre Site Pro";

export function acsdAuthPlugins(baseUrl: string) {
  const url = new URL(baseUrl);
  return [
    twoFactor({
      issuer: ACSD_APP_NAME,
      // A trusted device is one more way around the code; keep it short.
      trustDeviceMaxAge: 30 * 24 * 60 * 60,
    }),
    passkey({
      rpID: url.hostname,
      rpName: ACSD_APP_NAME,
      origin: url.origin,
    }),
  ];
}
