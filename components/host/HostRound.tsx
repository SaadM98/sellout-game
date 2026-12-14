"use client";

import { question } from "@/lib/game/format";
import type { Action, RoomView } from "@/lib/game/types";
import Piggy3D from "../Piggy3D";
import { PlayerChip } from "../Players";

interface Props {
  view: RoomView;
  busy: boolean;
  act: (action: Action) => void;
}

/** The writing and pricing phases of one round. */
export function HostRound({ view, busy, act }: Props) {
  const turn = view.turn;
  if (!turn) return null;
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? "Someone";
  const target = nameOf(turn.targetId);
  const writing = view.phase === "prompt";

  return (
    <div className="round">
      <h2 className="on-the-block">{target} is on the block</h2>

      {writing ? (
        <p className="card prompt-card" aria-live="polite">
          {nameOf(turn.writerId)} is cooking up something awful...
        </p>
      ) : (
        <p className="card prompt-card" aria-live="polite">
          {question(target, turn.prompt ?? "")}
        </p>
      )}

      <div className="round-stage">
        <Piggy3D mood="sweat" />
      </div>

      {!writing && (
        <div className="chips" aria-live="polite">
          {view.players.map((player) => (
            <PlayerChip key={player.id} player={player} note={player.answered ? "locked in" : "thinking..."} />
          ))}
        </div>
      )}

      <div className="controls">
        {writing ? (
          <button type="button" className="btn btn-yellow" disabled={busy} onClick={() => act({ type: "deal", turn: view.turnIndex })}>
            Deal a prompt for them
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-yellow"
            disabled={busy || !turn.targetAnswered}
            onClick={() => act({ type: "reveal", turn: view.turnIndex })}
          >
            {turn.targetAnswered ? "Reveal now" : `Waiting for ${target}`}
          </button>
        )}
        <button type="button" className="btn btn-plain" disabled={busy} onClick={() => act({ type: "skip", turn: view.turnIndex })}>
          Skip round
        </button>
      </div>
    </div>
  );
}
