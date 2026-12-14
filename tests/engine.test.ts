import { describe, expect, it } from "vitest";
import {
  addPlayer,
  applyAction,
  createRoom,
  MAX_PLAYERS,
  reclaimPlayer,
  scoreGuesses,
} from "../lib/game/engine";
import { pickPrompt, SPICY_PROMPTS } from "../lib/game/prompts";
import type { Action, Actor, Room } from "../lib/game/types";
import { viewFor } from "../lib/game/view";

const host: Actor = { kind: "host" };
const player = (id: string): Actor => ({ kind: "player", id });
const inOrder = () => 0.999;

function lobby(...names: string[]): Room {
  return names.reduce(
    (room, name) => addPlayer(room, { id: name.toLowerCase(), token: `t-${name}`, name }, 0),
    createRoom("GOAT", "t-host"),
  );
}

const run = (room: Room, actor: Actor, action: Action) => applyAction(room, actor, action, inOrder);

/** Starts the game and skips the how-to-play slides. */
const begin = (room: Room, rng = inOrder) =>
  applyAction(applyAction(room, host, { type: "start" }, rng), host, { type: "begin" }, rng);

/** Saad is on the block and Alex has written the dare. */
function pricing(): Room {
  const started = begin(lobby("Saad", "Alex", "Sam"));
  return run(started, player("alex"), { type: "prompt", turn: 0, text: "to wear wet socks?" });
}

describe("scoreGuesses", () => {
  const guesses = [
    { playerId: "a", name: "A", guess: 100 },
    { playerId: "b", name: "B", guess: 900 },
    { playerId: "c", name: "C", guess: "never" as const },
    { playerId: "d", name: "D", guess: null },
  ];

  it("gives points only to the closest guess", () => {
    expect(scoreGuesses(200, guesses).map((g) => g.points)).toEqual([100, 0, 0, 0]);
  });

  it("adds a bonus for an exact guess", () => {
    expect(scoreGuesses(900, guesses).map((g) => g.points)).toEqual([0, 150, 0, 0]);
  });

  it("rewards every player tied for closest", () => {
    expect(scoreGuesses(500, guesses).map((g) => g.points)).toEqual([100, 100, 0, 0]);
  });

  it("rewards only 'never' when the answer is never", () => {
    expect(scoreGuesses("never", guesses).map((g) => g.points)).toEqual([0, 0, 100, 0]);
  });

  it("scores nobody when no one gave a number", () => {
    expect(scoreGuesses(5, guesses.slice(2)).map((g) => g.points)).toEqual([0, 0]);
  });
});

describe("joining", () => {
  it("rejects a name already taken, ignoring case", () => {
    expect(() => lobby("Saad", "saad")).toThrow("already has that name");
  });

  it("rejects a blank name", () => {
    expect(() => lobby("   ")).toThrow("Type a name");
  });

  it("stops at the player limit", () => {
    const names = Array.from({ length: MAX_PLAYERS + 1 }, (_, i) => `P${i}`);
    expect(() => lobby(...names)).toThrow("full");
  });

  it("only hands a seat back once its owner has gone quiet", () => {
    const room = lobby("Saad");
    expect(() => reclaimPlayer(room, "saad", "new", 1_000)).toThrow("still connected");
    expect(reclaimPlayer(room, "saad", "new", 60_000).players[0].token).toBe("new");
  });
});

describe("a round", () => {
  it("needs two players to start", () => {
    expect(() => run(lobby("Saad"), host, { type: "start" })).toThrow("at least 2");
  });

  it("gives every player one turn per lap", () => {
    const room = lobby("Saad", "Alex", "Sam");
    const set = run(room, host, { type: "settings", spicy: false, laps: 2 });
    const started = run(set, host, { type: "start" });
    expect([...started.queue].sort()).toEqual(["alex", "alex", "saad", "saad", "sam", "sam"]);
  });

  it("gives nobody but the writer a way to set the dare", () => {
    // Alex writes this round; the big screen, Saad (first to join) and Sam must not.
    const started = begin(lobby("Saad", "Alex", "Sam"));
    const others = [host, player("saad"), player("sam")];
    for (const actor of others) {
      expect(() => run(started, actor, { type: "prompt", turn: 0, text: "eat a bug" })).toThrow("not your turn");
      // The old "deal a prompt" shortcut no longer exists.
      expect(() => run(started, actor, { type: "deal", turn: 0 } as never)).toThrow("Unknown action");
    }
  });

  it("lets only the chosen writer write, and tidies the dare", () => {
    const started = begin(lobby("Saad", "Alex", "Sam"));
    expect(started.turn).toMatchObject({ targetId: "saad", writerId: "alex" });
    expect(() => run(started, player("sam"), { type: "prompt", turn: 0, text: "hop" })).toThrow();
    expect(pricing().turn?.prompt).toBe("wear wet socks");
  });

  it("reveals and scores once everyone has locked in", () => {
    let room = pricing();
    room = run(room, player("saad"), { type: "price", turn: 0, value: 500 });
    room = run(room, player("alex"), { type: "price", turn: 0, value: 450 });
    expect(room.phase).toBe("pricing");
    room = run(room, player("sam"), { type: "price", turn: 0, value: 9_000 });
    expect(room.phase).toBe("reveal");
    expect(room.players.map((p) => p.score)).toEqual([0, 100, 0]);
  });

  it("will not reveal before the chosen player has named a price", () => {
    expect(() => run(pricing(), host, { type: "reveal", turn: 0 })).toThrow("has not named a price");
  });

  it("ignores a second tap aimed at an earlier round", () => {
    const skipped = run(pricing(), host, { type: "skip", turn: 0 });
    expect(run(skipped, host, { type: "skip", turn: 0 })).toBe(skipped);
  });

  it("stops other players from running the game", () => {
    expect(() => run(pricing(), player("sam"), { type: "skip", turn: 0 })).toThrow("Only the host");
  });

  it("rejects impossible prices", () => {
    expect(() => run(pricing(), player("sam"), { type: "price", turn: 0, value: -4 })).toThrow("not a price");
  });

  it("finishes after the last turn and can be replayed", () => {
    let room = begin(lobby("Saad", "Alex"));
    for (let turn = 0; turn < 2; turn += 1) room = run(room, host, { type: "skip", turn });
    expect(room.phase).toBe("final");
    const again = run(room, host, { type: "again" });
    expect(again).toMatchObject({ phase: "lobby", queue: [], history: [] });
  });
});

describe("how to play", () => {
  const starting = () => run(lobby("Saad", "Alex", "Sam"), host, { type: "start" });

  it("shows before the first round", () => {
    expect(starting()).toMatchObject({ phase: "tutorial", turn: null });
  });

  it("can be skipped by the big screen or the first player, and nobody else", () => {
    expect(run(starting(), host, { type: "begin" }).phase).toBe("prompt");
    expect(run(starting(), player("saad"), { type: "begin" }).phase).toBe("prompt");
    expect(() => run(starting(), player("sam"), { type: "begin" })).toThrow("Only the host");
  });

  it("does not restart a round when skipped twice", () => {
    const room = run(starting(), host, { type: "begin" });
    expect(run(room, host, { type: "begin" })).toBe(room);
  });

  it("is not replayed on play again", () => {
    let room = begin(lobby("Saad", "Alex"));
    for (let turn = 0; turn < 2; turn += 1) room = run(room, host, { type: "skip", turn });
    room = run(run(room, host, { type: "again" }), host, { type: "start" });
    expect(room.phase).toBe("prompt");
  });

  it("goes back to the lobby if too few players remain", () => {
    const two = run(lobby("Saad", "Alex"), host, { type: "start" });
    expect(run(two, host, { type: "kick", playerId: "alex" })).toMatchObject({ phase: "lobby", queue: [] });
  });
});

describe("removing a player", () => {
  it("moves on when the chosen player leaves", () => {
    const room = run(pricing(), host, { type: "kick", playerId: "saad" });
    expect(room.turn?.targetId).toBe("alex");
    expect(room.phase).toBe("prompt");
  });

  it("reveals if the leaver was the last one being waited on", () => {
    let room = pricing();
    room = run(room, player("saad"), { type: "price", turn: 0, value: 500 });
    room = run(room, player("alex"), { type: "price", turn: 0, value: 450 });
    room = run(room, host, { type: "kick", playerId: "sam" });
    expect(room.phase).toBe("reveal");
  });

  it("ends the game when one player is left", () => {
    const started = begin(lobby("Saad", "Alex"));
    expect(run(started, host, { type: "kick", playerId: "alex" }).phase).toBe("final");
  });
});

describe("what each device sees", () => {
  it("hides other people's numbers and every token before the reveal", () => {
    const room = run(pricing(), player("saad"), { type: "price", turn: 0, value: 424_242 });
    const seen = JSON.stringify(viewFor(room, player("sam"), 0));
    expect(seen).not.toContain("424242");
    expect(seen).not.toContain("t-");
    expect(viewFor(room, player("saad"), 0).turn?.myAnswer).toBe(424_242);
  });
});

describe("prompt deck", () => {
  it("keeps the 18+ lines out of a clean game", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(SPICY_PROMPTS).not.toContain(pickPrompt(false, []));
    }
  });

  it("does not repeat a used prompt", () => {
    const first = pickPrompt(true, [], () => 0);
    expect(pickPrompt(true, [first], () => 0)).not.toBe(first);
  });
});
