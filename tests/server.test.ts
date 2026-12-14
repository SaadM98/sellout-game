import { describe, expect, it } from "vitest";
import { act, hostRoom, joinRoom, readRoom } from "../lib/server/rooms";
import { keyProblem, memoryStore } from "../lib/server/store";

describe("rooms", () => {
  it("plays a whole round through the server", async () => {
    const store = memoryStore();
    const { code, token: host } = await hostRoom("test", store);
    const saad = await joinRoom(code, "Saad", store);
    const alex = await joinRoom(code.toLowerCase(), "Alex", store);

    await act(code, host, { type: "start" }, store);
    const started = await act(code, host, { type: "begin" }, store);
    const writer = [saad, alex].find((p) => p.playerId === started.turn?.writerId)!;
    await act(code, writer.token, { type: "prompt", turn: 0, text: "eat an onion", targetId: started.turn!.choices[0] }, store);
    await act(code, saad.token, { type: "price", turn: 0, value: 40 }, store);
    const done = await act(code, alex.token, { type: "price", turn: 0, value: 50 }, store);

    expect(done.phase).toBe("reveal");
    expect(done.result?.guesses[0].points).toBe(100);
  });

  it("keeps every answer when phones submit at the same moment", async () => {
    const store = memoryStore();
    const { code, token: host } = await hostRoom("test", store);
    const players = [];
    for (const name of ["A", "B", "C", "D", "E", "F", "G", "H"]) {
      players.push(await joinRoom(code, name, store));
    }
    await act(code, host, { type: "start" }, store);
    const started = await act(code, host, { type: "begin" }, store);
    const writer = players.find((p) => p.playerId === started.turn?.writerId)!;
    await act(code, writer.token, { type: "prompt", turn: 0, text: "eat a raw onion", targetId: started.turn!.choices[0] }, store);
    await Promise.all(players.map((p) => act(code, p.token, { type: "price", turn: 0, value: 1 }, store)));

    const view = await readRoom(code, host, store);
    expect(view.phase).toBe("reveal");
    expect(view.result?.guesses).toHaveLength(7);
  });

  it("refuses strangers and unknown rooms", async () => {
    const store = memoryStore();
    const { code } = await hostRoom("test", store);
    await expect(act(code, "nope", { type: "start" }, store)).rejects.toThrow("not in this room");
    await expect(readRoom("ZZZZ", null, store)).rejects.toThrow("Room not found");
    await expect(readRoom("../x", null, store)).rejects.toThrow("Room not found");
  });

  it("limits how many rooms one visitor can open", async () => {
    const store = memoryStore();
    for (let i = 0; i < 30; i += 1) await hostRoom("spam", store);
    await expect(hostRoom("spam", store)).rejects.toThrow("Too many");
  });
});

describe("database key check", () => {
  const url = "https://abc123.supabase.co";
  // Unsigned, made-up tokens: only the middle part is read.
  const jwt = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x`;

  it("accepts a secret key or a matching service_role key", () => {
    expect(keyProblem(url, "sb_secret_abc-123_XY")).toBeNull();
    expect(keyProblem(url, jwt({ role: "service_role", ref: "abc123" }))).toBeNull();
  });

  it("names each mistake without repeating the key", () => {
    const wrong = {
      "sb_publishable_abc": /publishable key/,
      "sb_secret_abc\u2022\u2022\u2022": /not copied in full/,
      "hunter2": /not a Supabase API key/,
      [jwt({ role: "anon", ref: "abc123" })]: /anon key/,
      [jwt({ role: "service_role", ref: "other" })]: /different Supabase projects/,
    };
    for (const [key, message] of Object.entries(wrong)) {
      expect(keyProblem(url, key)).toMatch(message);
      expect(keyProblem(url, key)).not.toContain(key);
    }
  });
});
