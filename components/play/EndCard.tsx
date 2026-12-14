"use client";

import { useEffect, useRef, useState } from "react";
import { cheapestDeal, drawCard } from "@/lib/client/end-card";
import type { PlayerView, RoundResult } from "@/lib/game/types";
import { PiggySvg } from "../PiggySvg";
import { playerColor } from "../Players";

interface Card {
  url: string;
  file: File;
}

export function EndCard({ player, history }: { player: PlayerView; history: RoundResult[] }) {
  const piggy = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<Card | null>(null);
  const [failed, setFailed] = useState(false);
  const deal = cheapestDeal(player.id, history);
  // Polling hands us new objects every second; only redraw when the card would change.
  const contents = JSON.stringify([player.name, player.score, player.color, player.look, deal]);

  useEffect(() => {
    const svg = piggy.current?.querySelector("svg");
    if (!svg) return;
    let cancelled = false;
    let url = "";
    drawCard({ player, deal, site: window.location.host }, svg)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setCard({ url, file: new File([blob], "sellout-card.png", { type: "image/png" }) });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [contents]);

  const canShare = card !== null && navigator.canShare?.({ files: [card.file] });

  return (
    <div className="stack center">
      <div ref={piggy} hidden>
        <PiggySvg color={playerColor(player.color)} look={player.look} />
      </div>
      {failed && <p>Screenshot the big screen instead. Your card would not draw.</p>}
      {card && (
        <>
          {/* A local picture made just now, so there is nothing for next/image to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="end-card" src={card.url} alt={`${player.name}'s end card`} width={1080} height={1350} />
          {canShare ? (
            <button type="button" className="btn btn-green btn-big" onClick={() => void navigator.share({ files: [card.file] }).catch(() => {})}>
              Share my card
            </button>
          ) : (
            <a className="btn btn-green btn-big" href={card.url} download={card.file.name}>
              Save my card
            </a>
          )}
        </>
      )}
    </div>
  );
}
