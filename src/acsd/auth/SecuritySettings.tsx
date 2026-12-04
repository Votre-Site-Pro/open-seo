// ACSD - Settings > Sign-in security: passkeys (fingerprint, face, device PIN)
// and new backup codes. Password mode only.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FingerprintIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Btn, CopyButton } from "@/client/components/optic";
import { Input } from "@/client/components/ui/input";
import { Row, Section } from "@/client/features/settings/optic/layout";
import { authClient } from "@/lib/auth-client";
import { getClientAuthMode } from "@/lib/auth-mode";

export function SecuritySettings() {
  if (getClientAuthMode() !== "password") return null;
  return (
    <Section
      title="Sign-in security"
      description="Signing in with a password asks for a code from your authenticator app. Signing in with a passkey (fingerprint, face or device PIN) goes straight in."
    >
      <Passkeys />
      <BackupCodes />
    </Section>
  );
}

function Passkeys() {
  const queryClient = useQueryClient();
  const passkeys = useQuery({
    queryKey: ["acsd-passkeys"],
    queryFn: async () => {
      const result = await authClient.passkey.listUserPasskeys();
      if (result.error) throw new Error(result.error.message);
      return result.data ?? [];
    },
  });
  const add = useMutation({
    mutationFn: async () => {
      const result = await authClient.passkey.addPasskey({
        name: deviceName(),
      });
      if (result?.error)
        throw new Error(
          "code" in result.error ? result.error.code : result.error.message,
        );
    },
    onSuccess: () => {
      toast.success("Passkey added. Next time, sign in with your fingerprint.");
      void queryClient.invalidateQueries({ queryKey: ["acsd-passkeys"] });
    },
    onError: (error) =>
      toast.error(
        // Better Auth only adds passkeys within a day of signing in.
        error.message === "SESSION_NOT_FRESH"
          ? "For your security, sign out and sign in again, then add the passkey."
          : "The passkey wasn't added. Try again.",
      ),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const result = await authClient.passkey.deletePasskey({ id });
      if (result.error) throw new Error(result.error.message);
    },
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["acsd-passkeys"] }),
  });

  return (
    <>
      <Row
        label="Passkeys"
        description="Add one on each device you use: laptop, phone. Uses the device's fingerprint, face or PIN."
      >
        <Btn size="sm" pending={add.isPending} onClick={() => add.mutate()}>
          <FingerprintIcon aria-hidden />
          Add passkey
        </Btn>
      </Row>
      {(passkeys.data ?? []).map((item) => (
        <Row
          key={item.id}
          label={item.name || "Passkey"}
          description={
            item.createdAt
              ? `Added ${new Date(item.createdAt).toLocaleDateString()}`
              : undefined
          }
        >
          <Btn
            size="sm"
            variant="quiet"
            pending={remove.isPending && remove.variables === item.id}
            onClick={() => remove.mutate(item.id)}
            aria-label={`Remove ${item.name || "passkey"}`}
          >
            <TrashIcon aria-hidden />
            Remove
          </Btn>
        </Row>
      ))}
    </>
  );
}

function BackupCodes() {
  const [password, setPassword] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const generate = useMutation({
    mutationFn: async () => {
      const result = await authClient.twoFactor.generateBackupCodes({
        password,
      });
      if (result.error || !result.data) throw new Error(result.error?.message);
      return result.data.backupCodes;
    },
    onSuccess: (newCodes) => {
      setPassword("");
      setCodes(newCodes);
    },
    onError: () => toast.error("Wrong password. Try again."),
  });

  return (
    <Row
      label="Backup codes"
      description="New codes replace the old ones. Each code works once if you lose your phone."
    >
      {codes ? (
        <div className="space-y-2">
          <div className="rounded border p-2 font-mono text-sm">
            {codes.map((code) => (
              <div key={code}>{code}</div>
            ))}
          </div>
          <CopyButton
            value={codes.join("\n")}
            label="Copy codes"
            successMessage="Backup codes copied"
          />
        </div>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            generate.mutate();
          }}
        >
          <Input
            type="password"
            aria-label="Password"
            placeholder="Your password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <Btn size="sm" type="submit" pending={generate.isPending}>
            New codes
          </Btn>
        </form>
      )}
    </Row>
  );
}

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua)) return "iPhone / iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "This device";
}
