import { describe, expect, it } from "vitest";
import { act, hostRoom, joinRoom, readRoom } from "../lib/server/rooms";
import { memoryStore } from "../lib/server/store";

describe("rooms", () => {
  it("plays a whole round through the server", async () => {
    const store = memoryStore();
    const { code, token: host } = await hostRoom("test", store);
    const saad = await joinRoom(code, "Saad", store);
    const alex = await joinRoom(code.toLowerCase(), "Alex", store);

    const started = await act(code, host, { type: "start" }, store);
    const writer = [saad, alex].find((p) => p.playerId === started.turn?.writerId)!;
    await act(code, writer.token, { type: "prompt", turn: 0, text: "eat an onion" }, store);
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
    await act(code, host, { type: "deal", turn: 0 }, store);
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
