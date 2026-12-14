"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PiggySvg } from "@/components/PiggySvg";
import { Timer } from "@/components/Timer";
import { EndCard } from "@/components/play/EndCard";
import { HeckleBar } from "@/components/play/HeckleBar";
import { LookPicker } from "@/components/play/LookPicker";
import { PlayerChip, playerColor, Scoreboard } from "@/components/Players";
import { JoinScreen } from "@/components/play/JoinScreen";
import { PricePad } from "@/components/play/PricePad";
import { PromptWriter } from "@/components/play/PromptWriter";
import { api } from "@/lib/client/api";
import { loadSession, saveSession, type Session } from "@/lib/client/session";
import { useAfter, useRoom, useTimeUp } from "@/lib/client/use-room";
import { isFinalRound } from "@/lib/game/engine";
import { formatPrice, question } from "@/lib/game/format";
import type { Action, RoomView } from "@/lib/game/types";
import "../play.css";

/** Slightly longer than the big screen, so phones never spoil the reveal. */
const PHONE_REVEAL_MS = 3_200;

interface GameProps {
  view: RoomView;
  busy: boolean;
  act: (action: Action) => void;
}

function RevealScreen({ view, busy, act }: GameProps) {
  const shown = useAfter(PHONE_REVEAL_MS);
  const result = view.result;
  if (!result) return null;
  if (!shown) return <p className="drumroll">Look at the big screen!</p>;

  const mine = result.guesses.find((g) => g.playerId === view.me?.id);
  const last = view.turnIndex + 1 >= view.totalRounds;
  return (
    <div className="stack center" role="status">
      <p>{result.targetName} said</p>
      <p className="stamp">{formatPrice(result.price)}</p>
      {mine ? (
        <>
          <p>You guessed {formatPrice(mine.guess)}</p>
          <p className="heading">{mine.points > 0 ? `+${mine.points} points!` : "No points. Awkward."}</p>
        </>
      ) : (
        <p className="heading">Now they all know your price.</p>
      )}
      {view.me?.isBoss && (
        <button type="button" className="btn btn-pink btn-big" disabled={busy} onClick={() => act({ type: "next", turn: view.turnIndex })}>
          {last ? "See who won" : "Next victim"}
        </button>
      )}
      <HeckleBar act={act} />
    </div>
  );
}

function LobbyScreen({ view, busy, act }: GameProps) {
  const me = view.players.find((p) => p.id === view.me?.id);
  return (
    <div className="stack center">
      <h2 className="heading">You are in, {me?.name}!</h2>
      {me && <LookPicker look={me.look} color={playerColor(me.color)} onChange={(look) => act({ type: "look", look })} />}
      <div className="chips">
        {view.players.map((player) => (
          <PlayerChip key={player.id} player={player} />
        ))}
      </div>
      {view.me?.isBoss ? (
        <>
          <p>You joined first, so you can start the game.</p>
          <button
            type="button"
            className="btn btn-pink btn-big"
            disabled={busy || view.players.length < 2}
            onClick={() => act({ type: "start" })}
          >
            {view.players.length < 2 ? "Waiting for friends" : "Everyone is in, start"}
          </button>
        </>
      ) : (
        <p>Waiting for the game to start.</p>
      )}
      <HeckleBar act={act} />
    </div>
  );
}

function GameScreen({ view, busy, act }: GameProps) {
  const myId = view.me?.id;
  const turn = view.turn;
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? "Someone";
  const boss = view.me?.isBoss;

  if (view.phase === "lobby") return <LobbyScreen view={view} busy={busy} act={act} />;
  if (view.phase === "tutorial") {
    return (
      <div className="stack center">
        <PiggySvg size={120} />
        <h2 className="heading">Watch the big screen</h2>
        <p>It is showing how to play.</p>
        {boss && (
          <button type="button" className="btn btn-plain" disabled={busy} onClick={() => act({ type: "begin" })}>
            Skip the tutorial
          </button>
        )}
        <HeckleBar act={act} />
      </div>
    );
  }
  if (view.phase === "reveal") return <RevealScreen key={view.turnIndex} view={view} busy={busy} act={act} />;

  if (view.phase === "final") {
    const me = view.players.find((p) => p.id === myId);
    return (
      <div className="stack center">
        <h2 className="heading">Final scores</h2>
        <Scoreboard players={view.players} />
        {me && <EndCard player={me} history={view.history} />}
        <HeckleBar act={act} />
        {boss && (
          <button type="button" className="btn btn-pink btn-big" disabled={busy} onClick={() => act({ type: "again" })}>
            Play again
          </button>
        )}
      </div>
    );
  }

  if (!turn) return null;
  const target = turn.targetId ? nameOf(turn.targetId) : "";
  const mine = turn.targetId === myId;
  const bossTools = boss && (
    <div className="boss-tools">
      {view.phase === "pricing" && turn.targetAnswered && (
        <button type="button" className="btn btn-plain btn-small" disabled={busy} onClick={() => act({ type: "reveal", turn: view.turnIndex })}>
          Reveal now
        </button>
      )}
      <button type="button" className="btn btn-plain btn-small" disabled={busy} onClick={() => act({ type: "skip", turn: view.turnIndex })}>
        Skip round
      </button>
    </div>
  );

  return (
    <>
      {isFinalRound(view.turnIndex, view.totalRounds) && <p className="final-badge">Final round: double points</p>}
      {view.phase === "prompt" &&
        (turn.writerId === myId ? (
          <PromptWriter
            key={view.turnIndex}
            others={view.players.filter((p) => p.id !== myId)}
            choices={turn.choices}
            msLeft={turn.msLeft}
            packs={view.settings.packs}
            used={view.usedPrompts}
            busy={busy}
            onSend={(text, targetId) => act({ type: "prompt", turn: view.turnIndex, text, targetId })}
          />
        ) : (
          <div className="stack center">
            <PiggySvg size={120} />
            <Timer msLeft={turn.msLeft} />
            <h2 className="heading">{nameOf(turn.writerId)} is choosing a victim</h2>
            <p>Look innocent.</p>
            <HeckleBar act={act} />
          </div>
        ))}

      {view.phase === "pricing" && (
        <div className="stack">
          <p className="card">{question(mine ? "you" : target, turn.prompt ?? "")}</p>
          <PricePad
            key={view.turnIndex}
            title={mine ? "What is YOUR lowest price?" : `What would ${target} take?`}
            locked={turn.myAnswer}
            busy={busy}
            onLock={(value) => act({ type: "price", turn: view.turnIndex, value })}
          />
          {turn.myAnswer !== null && <HeckleBar act={act} />}
        </div>
      )}
      {bossTools}
    </>
  );
}

export default function PlayPage() {
  const code = String(useParams<{ code: string }>().code).toUpperCase();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");
  const { view, missing, error, busy, act } = useRoom(code, token);

  useEffect(() => {
    setToken(loadSession("player", code)?.token ?? null);
  }, [code]);

  const enter = async (request: () => Promise<Session>) => {
    setJoining(true);
    setJoinError("");
    try {
      const session = await request();
      saveSession("player", code, { token: session.token, playerId: session.playerId });
      setToken(session.token);
    } catch (caught) {
      setJoinError(caught instanceof Error ? caught.message : "Could not join");
    } finally {
      setJoining(false);
    }
  };

  const message = joinError || error;
  return (
    <main className="play">
      <header className="play-bar">
        <span className="logo">Sellout</span>
        <span>Room {code}</span>
      </header>

      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}

      {missing ? (
        <div className="stack center">
          <h1 className="heading">No room called {code}</h1>
          <Link className="btn btn-pink" href="/">
            Try another code
          </Link>
        </div>
      ) : !view ? (
        <p className="drumroll">Loading...</p>
      ) : view.me ? (
        <GameScreen view={view} busy={busy} act={act} />
      ) : (
        <JoinScreen
          view={view}
          busy={joining}
          onJoin={(name) => enter(() => api.join(code, name))}
          onRejoin={(playerId) => enter(() => api.rejoin(code, playerId))}
        />
      )}
    </main>
  );
}
