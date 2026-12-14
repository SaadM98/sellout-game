const COLORS = ["#FF8FB1", "#FFE45C", "#8EEA8A", "#FFFFFF", "#FFC93C"];
const PIECES = 70;

/** Falling confetti and coins. Positions come from the index, so renders match. */
export function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => (
        <span
          key={i}
          className={i % 4 === 0 ? "confetti-coin" : "confetti-paper"}
          style={{
            left: `${(i * 37) % 100}%`,
            background: i % 4 === 0 ? undefined : COLORS[i % COLORS.length],
            animationDelay: `${(i % 13) * 0.11}s`,
            animationDuration: `${2.4 + (i % 7) * 0.35}s`,
          }}
        />
      ))}
    </div>
  );
}
