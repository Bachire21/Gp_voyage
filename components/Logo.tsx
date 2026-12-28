import BrandMark from "@/components/BrandMark";

// Logo SAMA-GP : emblème sur pastille blanche, suivi du nom.
export default function Logo({ size = 56, light = false, name = true }: { size?: number; light?: boolean; name?: boolean }) {
  return (
    <span className="logo" style={{ color: light ? "#fff" : "var(--green)" }}>
      <BrandMark size={size} />
      {name && (
        <span className="logo-name" style={{ fontSize: Math.round(size * 0.42) }}>
          SAMA<span>-GP</span>
        </span>
      )}
    </span>
  );
}
