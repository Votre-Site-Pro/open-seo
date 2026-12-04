// ACSD - sign-in page additions for password mode: the passkey button and the
// authenticator-code step a password sign-in leads to.
import { useState } from "react";
import { FingerprintIcon } from "@phosphor-icons/react";
import { Btn } from "@/client/components/optic";
import { Input } from "@/client/components/ui/input";
import { authClient } from "@/lib/auth-client";

function goTo(redirectTo: string) {
  window.location.assign(redirectTo || "/");
}

export function PasskeySignInButton({ redirectTo }: { redirectTo: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <>
      <Btn
        type="button"
        size="lg"
        variant="secondary"
        className="w-full"
        pending={pending}
        onClick={async () => {
          setError(null);
          setPending(true);
          const result = await authClient.signIn.passkey();
          setPending(false);
          if (result?.error) {
            setError(
              "Passkey sign-in didn't work. Use your password, or try again.",
            );
            return;
          }
          goTo(redirectTo);
        }}
      >
        <FingerprintIcon aria-hidden />
        Sign in with fingerprint or passkey
      </Btn>
      {error ? <p className="o-auth-error">{error}</p> : null}
    </>
  );
}

export function TwoFactorSignInStep({ redirectTo }: { redirectTo: string }) {
  const [code, setCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const value = code.trim();
    const result = useBackup
      ? await authClient.twoFactor.verifyBackupCode({
          code: value,
          trustDevice,
        })
      : await authClient.twoFactor.verifyTotp({ code: value, trustDevice });
    setPending(false);
    if (result.error) {
      setError(
        result.error.message ||
          "That code didn't work. Check the code and try again.",
      );
      return;
    }
    goTo(redirectTo);
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <p className="o-auth-helper">
        {useBackup
          ? "Enter one of the backup codes you saved when you set up two-factor."
          : "Enter the 6-digit code from your authenticator app."}
      </p>
      <Input
        aria-label={useBackup ? "Backup code" : "Authentication code"}
        value={code}
        onChange={(event) => setCode(event.target.value)}
        inputMode={useBackup ? "text" : "numeric"}
        autoComplete="one-time-code"
        placeholder={useBackup ? "Backup code" : "123456"}
        autoFocus
        required
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={trustDevice}
          onChange={(event) => setTrustDevice(event.target.checked)}
        />
        Don&rsquo;t ask again on this device for 30 days
      </label>
      {error ? <p className="o-auth-error">{error}</p> : null}
      <Btn type="submit" size="lg" className="w-full" pending={pending}>
        Verify
      </Btn>
      <button
        type="button"
        className="o-auth-link"
        onClick={() => {
          setUseBackup(!useBackup);
          setCode("");
          setError(null);
        }}
      >
        {useBackup ? "Use the authenticator app instead" : "Use a backup code"}
      </button>
    </form>
  );
}
