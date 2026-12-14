"use client";

import { useEffect, useState } from "react";
import type { Action } from "@/lib/game/types";
import { PiggySvg } from "../PiggySvg";
import { playerColor } from "../Players";

const SLIDE_MS = 6_000;

const SLIDES = [
  {
    title: "Pick your victim",
    text: "One of you chooses who goes on the block. Everybody ends up there.",
    art: <PiggySvg size={170} />,
  },
  {
    title: "Write them a dare",
    text: "Make one up, or tap Make one for me.",
    art: <p className="card tutorial-dare">How much would Alex need to wear wet socks for a week?</p>,
  },
  {
    title: "Everyone puts a price on it",
    text: "On the block? Name your lowest price. Everyone else, guess what they will say.",
    art: <p className="stamp">$500</p>,
  },
  {
    title: "Closest guess scores",
    text: "Closest gets 100 points, exactly right gets 150. The last round counts double.",
    art: (
      <ul className="scoreboard tutorial-scores">
        <li style={{ background: playerColor(0) }}>
          <span>Spot on</span>
          <span>+150</span>
        </li>
        <li style={{ background: playerColor(1) }}>
          <span>Closest</span>
          <span>+100</span>
        </li>
      </ul>
    ),
  },
];

interface Props {
  busy: boolean;
  act: (action: Action) => void;
}

/** How to play, shown before the first round. Plays by itself and can be skipped. */
export function HostTutorial({ busy, act }: Props) {
  const [step, setStep] = useState(0);
  const last = step === SLIDES.length - 1;
  const slide = SLIDES[step];

  useEffect(() => {
    const timer = setTimeout(() => {
      if (last) act({ type: "begin" });
      else setStep(step + 1);
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [step, last, act]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === "Escape") {
        act({ type: "begin" });
        return;
      }
      // A focused button already handles Enter and Space itself.
      if (event.target instanceof HTMLButtonElement) return;
      if (event.key === "ArrowLeft") setStep((current) => Math.max(0, current - 1));
      if (["ArrowRight", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        if (last) act({ type: "begin" });
        else setStep(step + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, last, act]);

  return (
    <section className="tutorial" aria-label="How to play">
      <div key={step} className="tutorial-slide" aria-live="polite">
        <h2 className="on-the-block">{slide.title}</h2>
        <div className="tutorial-art">{slide.art}</div>
        <p className="tutorial-text">{slide.text}</p>
      </div>

      <div className="tutorial-dots" role="img" aria-label={`Step ${step + 1} of ${SLIDES.length}`}>
        {SLIDES.map((item, i) => (
          <span key={item.title} className={i === step ? "on" : undefined} />
        ))}
      </div>

      <div className="controls">
        <button type="button" className="btn btn-plain" disabled={busy} onClick={() => act({ type: "begin" })}>
          Skip (Esc)
        </button>
        <button
          type="button"
          className="btn btn-pink"
          disabled={busy}
          onClick={() => (last ? act({ type: "begin" }) : setStep(step + 1))}
        >
          {last ? "Start round one" : "Next"}
        </button>
      </div>
    </section>
  );
}
