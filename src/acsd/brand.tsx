// ACSD - Votre Site Pro branding shown in place of OpenSEO's on the sign-in,
// onboarding and status screens.
export const BRAND_NAME = "Votre Site Pro";

// The logo artwork is dark green, so it sits on a white pill to stay
// readable in dark mode too.
export function BrandLogo({ className }: { className?: string }) {
  return (
    <img
      src="/acsd-logo.svg"
      alt={BRAND_NAME}
      className={className}
      style={{
        width: "auto",
        height: 48,
        background: "#fff",
        padding: "6px 12px",
        borderRadius: 10,
        boxSizing: "content-box",
      }}
    />
  );
}
