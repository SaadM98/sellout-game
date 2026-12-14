/** The mascot as flat art, used on phones and when 3D is unavailable. */
export function PiggySvg({ size = 140 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label="Sweating piggy bank mascot">
      <path
        d="M28 48 L34 16 L58 36 Z M112 48 L106 16 L82 36 Z"
        fill="#FF8FB1"
        stroke="#3A0D24"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <ellipse cx="70" cy="78" rx="52" ry="46" fill="#FF8FB1" stroke="#3A0D24" strokeWidth="6" />
      <rect x="52" y="38" width="36" height="8" rx="4" fill="#3A0D24" />
      <circle cx="50" cy="68" r="7" fill="#3A0D24" />
      <circle cx="90" cy="68" r="7" fill="#3A0D24" />
      <ellipse cx="70" cy="90" rx="24" ry="17" fill="#FFB7CD" stroke="#3A0D24" strokeWidth="5" />
      <circle cx="62" cy="90" r="4" fill="#3A0D24" />
      <circle cx="78" cy="90" r="4" fill="#3A0D24" />
      <path d="M122 46 q12 18 0 22 q-12 -4 0 -22" fill="#8FE3FF" stroke="#3A0D24" strokeWidth="4" />
    </svg>
  );
}
