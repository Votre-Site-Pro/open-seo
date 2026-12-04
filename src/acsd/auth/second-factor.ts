// ACSD - server-side rule: in password mode an account must have two-factor
// turned on before it can use the app. Until then it can only set it up: the
// /api/auth/two-factor/* routes are Better Auth routes, not server functions,
// so they are not blocked here.
import { env } from "cloudflare:workers";
import { getAuthMode } from "@/lib/auth-mode";
import { AppError } from "@/server/lib/errors";

export function assertSecondFactorReady(user: object) {
  if (getAuthMode(env.AUTH_MODE) !== "password") return;
  // The flag comes from the two-factor plugin, which is only on in this mode.
  if (Reflect.get(user, "twoFactorEnabled") !== true) {
    throw new AppError("FORBIDDEN", "Two-factor setup required");
  }
}
