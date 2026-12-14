const COINS = 36;
/** Golden-ratio steps spread the coins evenly without any randomness. */
const SPREAD = 0.618;

/**
 * Gold coins raining over the whole screen, behind the cards and text.
 * The negative delays start them mid-fall, so the screen is full right away.
 */
export function CoinRain() {
  return (
    <div className="coin-rain" aria-hidden="true">
      {Array.from({ length: COINS }, (_, i) => {
        const size = 18 + (i % 5) * 5;
        const seconds = 5 + (i % 7) * 0.8;
        return (
          <span
            key={i}
            style={{
              left: `${((i * SPREAD) % 1) * 100}%`,
              width: size,
              height: size,
              animationDuration: `${seconds}s`,
              animationDelay: `-${((i * 0.37) % 1) * seconds}s`,
            }}
          />
        );
      })}
    </div>
  );
}

const BURST = 34;

/** A one-off explosion of coins from the middle of the screen. */
export function CoinBurst() {
  return (
    <div className="coin-burst" aria-hidden="true">
      {Array.from({ length: BURST }, (_, i) => {
        const angle = (i / BURST) * Math.PI * 2;
        const reach = 26 + (i % 5) * 9;
        const size = 22 + (i % 4) * 8;
        return (
          <span
            key={i}
            style={
              {
                width: size,
                height: size,
                animationDelay: `${(i % 3) * 0.05}s`,
                "--x": `${Math.cos(angle) * reach}vw`,
                "--y": `${Math.sin(angle) * reach}vh`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
