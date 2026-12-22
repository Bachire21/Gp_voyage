// Logo GP VOYAGE : trait en arc et avion, en blanc sur le fond vert de l'en-tête.
export default function BrandMark({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={Math.round(size * 0.9)} viewBox="0 0 64 58" fill="none" aria-hidden="true">
      <path d="M8 50C2 34 12 14 34 8" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M14 52C8 38 18 22 34 16" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".75" />
      <path d="M22 54C18 44 24 32 36 26" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".5" />
      <path d="M36 22l22-12c2-1 4 1 3 3l-9 21c-.6 1.4-2.4 1.8-3.4.7L44 30l-7 6-1-7-6-3 5-3z" fill="#fff" transform="translate(-2 -2)" />
    </svg>
  );
}
