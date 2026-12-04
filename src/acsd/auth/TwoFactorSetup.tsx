// ACSD - turn on two-factor: confirm the password, scan the QR code with an
// authenticator app, keep the backup codes, confirm one code.
import { useMemo, useState } from "react";
import { renderSVG } from "uqr";
import { Btn, CopyButton } from "@/client/components/optic";
import { Input } from "@/client/components/ui/input";
import { authClient } from "@/lib/auth-client";

type Enrollment = { totpURI: string; backupCodes: string[] };

function secretFrom(uri: string) {
  try {
    return new URL(uri).searchParams.get("secret") ?? "";
  } catch {
    return "";
  }
}

export function TwoFactorSetup({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const qrSvg = useMemo(
    () => (enrollment ? renderSVG(enrollment.totpURI, { border: 2 }) : ""),
    [enrollment],
  );

  async function start(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await authClient.twoFactor.enable({ password });
    setPending(false);
    if (result.error || !result.data) {
      setError(result.error?.message || "Wrong password. Try again.");
      return;
    }
    setPassword("");
    setEnrollment(result.data);
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await authClient.twoFactor.verifyTotp({ code: code.trim() });
    setPending(false);
    if (result.error) {
      setError(result.error.message || "That code didn't work. Try again.");
      return;
    }
    onDone();
  }

  if (!enrollment) {
    return (
      <form className="space-y-4" onSubmit={start}>
        <p className="o-auth-helper">
          Install an authenticator app on your phone (Google Authenticator,
          Microsoft Authenticator, 1Password, Authy…). Then confirm your
          password to get your QR code.
        </p>
        <Input
          type="password"
          aria-label="Password"
          placeholder="Your password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {error ? <p className="o-auth-error">{error}</p> : null}
        <Btn
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          pending={pending}
        >
          Continue
        </Btn>
      </form>
    );
  }

  const secret = secretFrom(enrollment.totpURI);
  return (
    <form className="space-y-4" onSubmit={confirm}>
      <p className="o-auth-helper">
        1. Scan this code with your authenticator app.
      </p>
      <div
        className="mx-auto w-48 rounded bg-white p-1"
        // uqr returns a self-contained SVG string.
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />
      {secret ? (
        <p className="o-auth-helper break-all">
          Can&rsquo;t scan? Enter this key: <code>{secret}</code>{" "}
          <CopyButton
            value={secret}
            label="Copy key"
            successMessage="Key copied"
          />
        </p>
      ) : null}
      <p className="o-auth-helper">
        2. Save these backup codes somewhere safe. Each one works once if you
        lose your phone.
      </p>
      <div className="rounded border p-3 font-mono text-sm">
        {enrollment.backupCodes.map((backupCode) => (
          <div key={backupCode}>{backupCode}</div>
        ))}
      </div>
      <CopyButton
        value={enrollment.backupCodes.join("\n")}
        label="Copy backup codes"
        successMessage="Backup codes copied"
      />
      <p className="o-auth-helper">3. Enter the 6-digit code the app shows.</p>
      <Input
        aria-label="Authentication code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="123456"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        required
      />
      {error ? <p className="o-auth-error">{error}</p> : null}
      <Btn
        type="submit"
        variant="primary"
        size="lg"
        className="w-full"
        pending={pending}
      >
        Turn on two-factor
      </Btn>
    </form>
  );
}
