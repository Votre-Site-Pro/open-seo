// ACSD - in password mode, nobody uses the app until two-factor is on. The
// server refuses their requests anyway (./second-factor.ts); this shows the
// setup instead of a broken app.
import type { ReactNode } from "react";
import { AuthPageCard, AuthPageShell } from "@/client/features/auth/AuthPage";
import { PageLoading } from "@/client/components/Spinner";
import { authClient, signOutAndRedirect, useSession } from "@/lib/auth-client";
import { getClientAuthMode } from "@/lib/auth-mode";
import { TwoFactorSetup } from "./TwoFactorSetup";

export function SecurityGate({ children }: { children: ReactNode }) {
  const passwordMode = getClientAuthMode() === "password";
  const session = useSession();
  if (!passwordMode) return children;
  if (session.isPending) return <PageLoading />;
  const user = session.data?.user as
    | { twoFactorEnabled?: boolean | null }
    | undefined;
  // Signed out: the app layout sends them to sign in.
  if (!user || user.twoFactorEnabled === true) return children;

  return (
    <AuthPageShell>
      <AuthPageCard
        title="Secure your account"
        helperText="Signing in with a password now needs a second step: a code from an authenticator app on your phone. Set it up once to continue. After that you can also add fingerprint sign-in in Settings, which skips the code."
        footer={
          <button
            type="button"
            className="o-auth-link"
            onClick={signOutAndRedirect}
          >
            Sign out
          </button>
        }
      >
        <TwoFactorSetup
          onDone={() => {
            // A fresh read of the session picks up twoFactorEnabled.
            void authClient
              .getSession({ query: { disableCookieCache: true } })
              .then(() => window.location.reload());
          }}
        />
      </AuthPageCard>
    </AuthPageShell>
  );
}
