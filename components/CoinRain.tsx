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
