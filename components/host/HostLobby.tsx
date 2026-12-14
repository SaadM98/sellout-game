"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { MAX_LAPS, MIN_PLAYERS } from "@/lib/game/engine";
import { GROWN_UP_PACKS, PACKS } from "@/lib/game/prompts";
import type { Action, PackId, RoomView } from "@/lib/game/types";
import { CoinRain } from "../CoinRain";
import Piggy3D from "../Piggy3D";
import { PlayerChip } from "../Players";

interface Props {
  view: RoomView;
  busy: boolean;
  act: (action: Action) => void;
}

function useJoinLink(code: string) {
  const [link, setLink] = useState({ url: "", qr: "" });
  useEffect(() => {
    let cancelled = false;
    const url = `${window.location.origin}/play/${code}`;
    QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: "#3A0D24", light: "#FFFFFF" } })
      .then((qr) => !cancelled && setLink({ url, qr }))
      .catch(() => !cancelled && setLink({ url, qr: "" }));
    return () => {
      cancelled = true;
    };
  }, [code]);
  return link;
}

export function HostLobby({ view, busy, act }: Props) {
  const { url, qr } = useJoinLink(view.code);
  const { packs, laps } = view.settings;
  const toggle = (id: PackId) => {
    let next = packs.includes(id) ? packs.filter((p) => p !== id) : [...packs, id];
    // Whichever was tapped last wins: Family and grown-up packs never mix.
    if (id === "family") next = next.filter((p) => !GROWN_UP_PACKS.includes(p));
    else if (GROWN_UP_PACKS.includes(id)) next = next.filter((p) => p !== "family");
    act({ type: "settings", packs: next, laps });
  };
  const short = view.players.length < MIN_PLAYERS;

  return (
    <div className="lobby">
      {!short && <CoinRain />}
      <section className="card join-card" aria-label="How to join">
        <p className="join-hint">Scan with your phone camera</p>
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="qr" src={qr} alt={`QR code to join room ${view.code}`} width={260} height={260} />
        ) : (
          <div className="qr" />
        )}
        <p className="join-url">{url.replace(/^https?:\/\//, "")}</p>
        <p className="room-code">{view.code}</p>
      </section>

      <section className="lobby-middle">
        <Piggy3D mood={view.players.length >= MIN_PLAYERS ? "party" : "idle"} />
        <div className="chips" aria-live="polite">
          {view.players.length === 0 && <p>Nobody here yet. The piggy is lonely.</p>}
          {view.players.map((player) => (
            <PlayerChip
              key={player.id}
              player={player}
              onRemove={(p) => act({ type: "kick", playerId: p.id })}
            />
          ))}
        </div>
      </section>

      <section className="card settings" aria-label="Game settings">
        <fieldset>
          <legend>Prompt packs</legend>
          <div className="packs">
            {PACKS.map((pack) => (
              <button key={pack.id} type="button" aria-pressed={packs.includes(pack.id)} onClick={() => toggle(pack.id)}>
                {pack.name}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Turns each</legend>
          <div className="segmented">
            {Array.from({ length: MAX_LAPS }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" aria-pressed={laps === n} onClick={() => act({ type: "settings", packs, laps: n })}>
                {n}
              </button>
            ))}
          </div>
        </fieldset>
        <button type="button" className="btn btn-pink btn-big" disabled={busy || short} onClick={() => act({ type: "start" })}>
          Start the game
        </button>
        <p className="small">{short ? `Waiting for at least ${MIN_PLAYERS} players` : "Everyone in? Hit start."}</p>
      </section>
    </div>
  );
}
