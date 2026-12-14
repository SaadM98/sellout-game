import { describe, expect, it } from "vitest";
import {
  addPlayer,
  applyAction,
  createRoom,
  MAX_PLAYERS,
  reclaimPlayer,
  scoreGuesses,
  PROMPT_MS,
  TIMEUP_GRACE_MS,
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

/** Saad has chosen Alex and written the dare. */
function pricing(): Room {
  const started = begin(lobby("Saad", "Alex", "Sam"));
  return run(started, player("saad"), { type: "prompt", turn: 0, text: "to wear wet socks?", targetId: "alex" });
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
    const set = run(room, host, { type: "settings", packs: ["classic"], laps: 2 });
    const started = run(set, host, { type: "start" });
    expect([...started.queue].sort()).toEqual(["alex", "alex", "saad", "saad", "sam", "sam"]);
  });

  it("gives nobody but the writer a way to set the dare", () => {
    // Saad writes first; the big screen, Alex and Sam must not.
    const started = begin(lobby("Saad", "Alex", "Sam"));
    for (const actor of [host, player("alex"), player("sam")]) {
      expect(() => run(started, actor, { type: "prompt", turn: 0, text: "eat a bug", targetId: "sam" })).toThrow("not your turn");
      // The old "deal a prompt" shortcut no longer exists.
      expect(() => run(started, actor, { type: "deal", turn: 0 } as never)).toThrow("Unknown action");
    }
  });

  it("lets the writer choose anyone but themselves, and tidies the dare", () => {
    const started = begin(lobby("Saad", "Alex", "Sam"));
    expect(started.turn).toMatchObject({ writerId: "saad", targetId: null, choices: ["alex", "sam"] });
    expect(() => run(started, player("saad"), { type: "prompt", turn: 0, text: "hop", targetId: "saad" })).toThrow("Pick who");
    expect(pricing().turn).toMatchObject({ targetId: "alex", prompt: "wear wet socks" });
  });

  it("puts every player on the block exactly once, whatever the writers choose", () => {
    for (const choose of [(ids: string[]) => ids[0], (ids: string[]) => ids.at(-1)!]) {
      let room = begin(lobby("Saad", "Alex", "Sam", "Jo"));
      for (let turn = 0; turn < 4; turn += 1) {
        const { writerId, choices } = room.turn!;
        const targetId = choose(choices);
        expect(targetId).not.toBe(writerId);
        room = run(room, player(writerId), { type: "prompt", turn, text: "eat a bug", targetId });
        room = run(run(room, host, { type: "skip", turn }), host, { type: "skip", turn: -1 });
      }
      expect(room.phase).toBe("final");
      expect([...room.picked!].sort()).toEqual(["alex", "jo", "saad", "sam"]);
    }
  });

  it("reveals and scores once everyone has locked in", () => {
    let room = pricing();
    room = run(room, player("saad"), { type: "price", turn: 0, value: 500 });
    room = run(room, player("alex"), { type: "price", turn: 0, value: 450 });
    expect(room.phase).toBe("pricing");
    room = run(room, player("sam"), { type: "price", turn: 0, value: 9_000 });
    expect(room.phase).toBe("reveal");
    expect(room.players.map((p) => p.score)).toEqual([100, 0, 0]);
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

describe("the final round", () => {
  /** Plays the given turn with a Saad-Alex-Sam room: everyone guesses, the target says 100. */
  const play = (room: Room, turn: number) => {
    const { writerId, choices } = room.turn!;
    const targetId = choices[0];
    let next = run(room, player(writerId), { type: "prompt", turn, text: "eat a bug", targetId });
    for (const id of ["saad", "alex", "sam"]) {
      next = run(next, player(id), { type: "price", turn, value: id === targetId ? 100 : 500 });
    }
    return next;
  };

  it("scores double, and only the final round", () => {
    let room = play(begin(lobby("Saad", "Alex", "Sam")), 0);
    expect(room.history[0].guesses.map((g) => g.points)).toEqual([100, 100]);
    room = run(run(room, host, { type: "next", turn: 0 }), host, { type: "skip", turn: 1 });
    room = play(room, 2);
    expect(room.history.at(-1)!.guesses.map((g) => g.points)).toEqual([200, 200]);
  });
});

describe("dressing up", () => {
  const look = { face: 2, hat: 1, glasses: 3 };

  it("saves a player's look, and ignores made-up pieces", () => {
    const room = run(lobby("Saad", "Alex"), player("alex"), { type: "look", look });
    expect(room.players[1].look).toEqual(look);
    const odd = run(room, player("alex"), { type: "look", look: { face: 99, hat: -1, glasses: 1.5 } });
    expect(odd.players[1].look).toEqual({ face: 0, hat: 0, glasses: 0 });
  });
});

describe("prompt packs", () => {
  const choose = (packs: unknown) =>
    run(lobby("Saad"), host, { type: "settings", packs, laps: 1 } as Action).settings.packs;

  it("never mixes Family with grown-up packs", () => {
    expect(choose(["family", "dark", "bachelorette", "work"])).toEqual(["work", "family"]);
  });

  it("always leaves a pack switched on", () => {
    expect(choose([])).toEqual(["classic"]);
    expect(choose(["nonsense"])).toEqual(["classic"]);
  });
});

describe("heckling", () => {
  const throwAt = (room: Room, id: string, now: number) =>
    applyAction(room, player(id), { type: "throw", kind: "tomato" }, inOrder, now);

  it("allows one throw a second from each phone", () => {
    const once = throwAt(lobby("Saad", "Alex"), "saad", 5_000);
    expect(throwAt(once, "saad", 5_500)).toBe(once);
    expect(throwAt(once, "alex", 5_500).throws).toHaveLength(2);
    expect(throwAt(once, "saad", 6_100).throws!.map((t) => t.n)).toEqual([1, 2]);
  });

  it("keeps only the latest throws, and shows them only to the big screen", () => {
    let room = lobby("Saad", "Alex");
    for (let i = 1; i <= 30; i += 1) room = throwAt(room, "saad", i * 2_000);
    expect(room.throws).toHaveLength(20);
    expect(viewFor(room, host, 0).throws).toHaveLength(20);
    expect(viewFor(room, player("alex"), 0).throws).toEqual([]);
  });
});

describe("the writing timer", () => {
  const at = (room: Room, actor: Actor, action: Action, now: number) => applyAction(room, actor, action, inOrder, now);
  const started = () => at(at(lobby("Saad", "Alex", "Sam"), host, { type: "start" }, 0), host, { type: "begin" }, 0);
  const timeup: Action = { type: "timeup", turn: 0 };

  it("gives the writer a minute, and tells every screen what is left", () => {
    expect(started().turn?.deadline).toBe(PROMPT_MS);
    expect(viewFor(started(), host, 15_000).turn?.msLeft).toBe(45_000);
    expect(viewFor(started(), host, 90_000).turn?.msLeft).toBe(0);
  });

  it("does nothing until the time is really up", () => {
    const room = started();
    expect(at(room, host, timeup, PROMPT_MS)).toBe(room);
  });

  it("then picks a victim and writes the dare itself", () => {
    const room = at(started(), player("sam"), timeup, PROMPT_MS + TIMEUP_GRACE_MS);
    expect(room.phase).toBe("pricing");
    expect(["alex", "sam"]).toContain(room.turn?.targetId);
    expect(room.turn?.prompt?.length).toBeGreaterThan(3);
  });

  it("does not restart when somebody else leaves", () => {
    const room = at(started(), host, { type: "kick", playerId: "sam" }, 30_000);
    expect(room.turn?.deadline).toBe(PROMPT_MS);
  });
});

describe("locked answers", () => {
  it("keeps the first price a player sends", () => {
    const once = run(pricing(), player("saad"), { type: "price", turn: 0, value: 500 });
    expect(run(once, player("saad"), { type: "price", turn: 0, value: 9 })).toBe(once);
  });
});

describe("removing a player", () => {
  it("lets the same writer choose again when the chosen player leaves", () => {
    const room = run(pricing(), host, { type: "kick", playerId: "alex" });
    expect(room.phase).toBe("prompt");
    expect(room.turn).toMatchObject({ writerId: "saad", targetId: null, choices: ["sam"] });
  });

  it("hands the turn on when the writer leaves before writing", () => {
    const room = run(begin(lobby("Saad", "Alex", "Sam")), host, { type: "kick", playerId: "saad" });
    expect(room.turn?.writerId).toBe("alex");
  });

  it("does not skip anyone when the writer leaves after writing", () => {
    let room = run(pricing(), host, { type: "kick", playerId: "saad" });
    room = run(room, host, { type: "skip", turn: 0 });
    expect(room.turn?.writerId).toBe("alex");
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
      expect(SPICY_PROMPTS).not.toContain(pickPrompt(["classic"], []));
    }
  });

  it("does not repeat a used prompt", () => {
    const first = pickPrompt(["classic", "dark"], [], () => 0);
    expect(pickPrompt(["classic", "dark"], [first], () => 0)).not.toBe(first);
  });
});
