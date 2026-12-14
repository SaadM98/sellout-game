"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PiggySvg } from "@/components/PiggySvg";
import { api } from "@/lib/client/api";
import { saveSession } from "@/lib/client/session";
import { unlockAudio } from "@/lib/client/sfx";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const host = async () => {
    void unlockAudio();
    setBusy(true);
    setError("");
    try {
      const room = await api.host();
      saveSession("host", room.code, { token: room.token });
      router.push(`/host/${room.code}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create a room");
      setBusy(false);
    }
  };

  return (
    <main className="home">
      <div className="bob">
        <PiggySvg size={170} />
      </div>
      <h1>SELLOUT</h1>
      <p>The party game that puts a price on your friends.</p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="card">
        <button type="button" className="btn btn-pink btn-big" disabled={busy} onClick={host}>
          {busy ? "Opening..." : "Host a game"}
        </button>
        <p className="small">Use this on the laptop or TV.</p>
      </div>

      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length === 4) router.push(`/play/${code}`);
        }}
      >
        <label htmlFor="code">Got a room code?</label>
        <input
          id="code"
          className="field field-name"
          value={code}
          maxLength={4}
          autoComplete="off"
          autoCapitalize="characters"
          onChange={(event) => setCode(event.target.value.replace(/[^a-z]/gi, "").toUpperCase())}
        />
        <button type="submit" className="btn btn-green" disabled={code.length !== 4}>
          Join
        </button>
      </form>
    </main>
  );
}
