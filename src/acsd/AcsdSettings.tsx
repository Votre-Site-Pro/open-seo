// ACSD - our sections on the Settings page, one line in the core route.
import { SecuritySettings } from "@/acsd/auth/SecuritySettings";
import { CostSettings } from "@/acsd/costs/CostSettings";

export function AcsdSettings() {
  return (
    <>
      <SecuritySettings /> {/* passkeys and 2FA */}
      <CostSettings /> {/* DataForSEO spend per client */}
    </>
  );
}
