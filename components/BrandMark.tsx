// Emblème SAMA-GP : sur l'en-tête vert, posé sur une pastille blanche arrondie.
export default function BrandMark({ size = 48 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ display: "inline-grid", placeItems: "center", width: size, height: size, borderRadius: Math.round(size * 0.28), background: "#fff", boxShadow: "0 2px 8px rgba(0,0,0,.18)", overflow: "hidden", flex: "none" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-mark.png" alt="" width={size} height={size} style={{ width: "92%", height: "92%", objectFit: "contain" }} />
    </span>
  );
}
