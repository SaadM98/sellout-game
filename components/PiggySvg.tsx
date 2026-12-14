import { PLAIN_LOOK } from "@/lib/game/look";
import type { Look } from "@/lib/game/types";

const INK = "#3A0D24";
const PINK = "#FF8FB1";
const TEAR = "#8FE3FF";

const dot = (cx: number, cy: number, r: number) => <circle cx={cx} cy={cy} r={r} fill={INK} />;
const line = (d: string, width = 5) => (
  <path d={d} fill="none" stroke={INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
);

/** Eyes and mouth, in the order of FACES. */
const FACE_ART = [
  <>
    {dot(50, 68, 7)}
    {dot(90, 68, 7)}
    {line("M58 113 Q70 121 82 113")}
  </>,
  <>
    {line("M41 68 H59")}
    {line("M81 68 H99")}
    {dot(52, 72, 4)}
    {dot(92, 72, 4)}
    {line("M60 116 Q76 118 84 108")}
  </>,
  <>
    <circle cx="50" cy="66" r="11" fill="#fff" stroke={INK} strokeWidth="4" />
    <circle cx="90" cy="66" r="11" fill="#fff" stroke={INK} strokeWidth="4" />
    {dot(50, 66, 3.5)}
    {dot(90, 66, 3.5)}
    <ellipse cx="70" cy="116" rx="7" ry="6" fill={INK} />
  </>,
  <>
    {line("M42 66 Q50 74 58 66")}
    {line("M82 66 Q90 74 98 66")}
    <path d="M46 76 q-9 16 0 19 q9 -3 0 -19 M94 76 q-9 16 0 19 q9 -3 0 -19" fill={TEAR} stroke={INK} strokeWidth="3" />
    {line("M60 119 Q70 110 80 119")}
  </>,
];

const HAT_ART = [
  null,
  <>
    <path d="M52 36 L70 -14 L88 36 Z" fill="#FFE45C" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    <circle cx="70" cy="-15" r="7" fill="#8EEA8A" stroke={INK} strokeWidth="4" />
    <circle cx="66" cy="18" r="4" fill="#FF8FB1" />
    <circle cx="77" cy="28" r="4" fill="#FF8FB1" />
  </>,
  <path d="M44 38 L40 4 L56 18 L70 -6 L84 18 L100 4 L96 38 Z" fill="#FFC93C" stroke={INK} strokeWidth="5" strokeLinejoin="round" />,
  <>
    <rect x="48" y="-12" width="44" height="46" rx="4" fill={INK} />
    <rect x="48" y="18" width="44" height="9" fill="#FF5D5D" />
    <rect x="34" y="31" width="72" height="9" rx="4.5" fill={INK} />
  </>,
  <>
    <path d="M42 40 C42 6 98 6 98 40 Z" fill="#7FD8FF" stroke={INK} strokeWidth="5" />
    <path d="M94 34 Q124 32 130 44 L94 42 Z" fill="#7FD8FF" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    {dot(70, 15, 4)}
  </>,
];

const HEART = "c-12 -8 -18 -16 -12 -22 c5 -5 10 -2 12 2 c2 -4 7 -7 12 -2 c6 6 0 14 -12 22 z";

const GLASSES_ART = [
  null,
  <>
    <path d="M34 60 H64 V70 Q62 82 50 82 Q37 82 34 68 Z M76 60 H106 V68 Q103 82 90 82 Q78 82 76 70 Z" fill={INK} />
    {line("M62 63 H78")}
    <path d="M40 65 L48 65 M82 65 L90 65" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
  </>,
  <>
    <circle cx="50" cy="68" r="15" fill="none" stroke={INK} strokeWidth="5" />
    <circle cx="90" cy="68" r="15" fill="none" stroke={INK} strokeWidth="5" />
    {line("M65 66 H75", 4)}
  </>,
  <>
    <path d={`M50 82 ${HEART}`} fill="#FF5D5D" fillOpacity="0.8" stroke={INK} strokeWidth="4" />
    <path d={`M90 82 ${HEART}`} fill="#FF5D5D" fillOpacity="0.8" stroke={INK} strokeWidth="4" />
    {line("M62 64 H78", 4)}
  </>,
  <>
    <circle cx="90" cy="68" r="16" fill="none" stroke="#FFC93C" strokeWidth="6" />
    <circle cx="90" cy="68" r="19" fill="none" stroke={INK} strokeWidth="2" />
    {line("M104 80 Q116 100 108 118", 3)}
  </>,
];

interface Props {
  size?: number;
  color?: string;
  /** Leave out for the mascot, which sweats. */
  look?: Look;
}

/** The mascot as flat art: the sweating logo, or a player's own piggy. */
export function PiggySvg({ size = 140, color = PINK, look }: Props) {
  const { face, hat, glasses } = look ?? PLAIN_LOOK;
  // Dressed piggies need headroom for their hats.
  const box = look ? "-6 -26 152 154" : "0 0 140 140";
  return (
    <svg
      className="piggy"
      width={size}
      height={size}
      viewBox={box}
      role="img"
      aria-label={look ? "Piggy avatar" : "Sweating piggy bank mascot"}
      aria-hidden={size < 60 ? true : undefined}
    >
      <path d="M28 48 L34 16 L58 36 Z M112 48 L106 16 L82 36 Z" fill={color} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <ellipse cx="70" cy="78" rx="52" ry="46" fill={color} stroke={INK} strokeWidth="6" />
      {!hat && <rect x="52" y="38" width="36" height="8" rx="4" fill={INK} />}
      <ellipse cx="70" cy="90" rx="24" ry="17" fill="#FFB7CD" stroke={INK} strokeWidth="5" />
      {dot(62, 90, 4)}
      {dot(78, 90, 4)}
      {look ? FACE_ART[face] : (
        <>
          {dot(50, 68, 7)}
          {dot(90, 68, 7)}
          <path d="M122 46 q12 18 0 22 q-12 -4 0 -22" fill={TEAR} stroke={INK} strokeWidth="4" />
        </>
      )}
      {GLASSES_ART[glasses]}
      {HAT_ART[hat]}
    </svg>
  );
}
