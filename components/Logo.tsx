import { Plane } from "lucide-react";

// Logo GP VOYAGE : pastille verte avec un avion, suivie du nom.
export default function Logo({ size = 56, light = false, name = true }: { size?: number; light?: boolean; name?: boolean }) {
  return (
    <span className="logo" style={{ color: light ? "#fff" : "var(--green)" }}>
      <span className="logo-mark" style={{ width: size, height: size, borderRadius: size * 0.3 }} aria-hidden="true">
        <Plane size={Math.round(size * 0.52)} strokeWidth={2} />
      </span>
      {name && (
        <span className="logo-name" style={{ fontSize: Math.round(size * 0.4) }}>
          GP <span>VOYAGE</span>
        </span>
      )}
    </span>
  );
}
