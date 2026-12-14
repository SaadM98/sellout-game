/** Draws a player's end-of-game card to a PNG, entirely in the browser. */
import { formatPrice } from "../game/format";
import type { PlayerView, RoundResult } from "../game/types";

const WIDTH = 1080;
const HEIGHT = 1350;
const INK = "#3A0D24";

export interface CardData {
  player: PlayerView;
  /** The cheapest thing they agreed to, if they were ever on the block. */
  deal: RoundResult | null;
  site: string;
}

export function cheapestDeal(playerId: string, history: RoundResult[]): RoundResult | null {
  const worth = (r: RoundResult) => (r.price === "never" ? Number.POSITIVE_INFINITY : r.price);
  return history.filter((r) => r.targetId === playerId).sort((a, b) => worth(a) - worth(b))[0] ?? null;
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  lines.push(line);
  if (lines.length <= maxLines) return lines;
  return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1]}...`];
}

/** The piggy already on screen, turned into an image the canvas can draw. */
function loadSvg(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", "600");
  copy.setAttribute("height", "600");
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not draw the piggy"));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  });
}

export async function drawCard(data: CardData, piggy: SVGSVGElement): Promise<Blob> {
  const style = getComputedStyle(document.body);
  const display = style.getPropertyValue("--font-display").trim() || "cursive";
  const body = style.getPropertyValue("--font-body").trim() || "sans-serif";
  await Promise.all([document.fonts.load(`80px ${display}`), document.fonts.load(`40px ${body}`)]);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw the card");

  context.fillStyle = "#A8E8FF";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = "rgba(255,255,255,0.55)";
  for (let x = 40; x < WIDTH; x += 72) {
    for (let y = 40; y < HEIGHT; y += 72) {
      context.beginPath();
      context.arc(x, y, 7, 0, Math.PI * 2);
      context.fill();
    }
  }

  const text = (value: string, y: number, size: number, font = display) => {
    context.font = `${size}px ${font}`;
    context.fillStyle = INK;
    context.textAlign = "center";
    context.fillText(value, WIDTH / 2, y, WIDTH - 120);
  };

  text("SELLOUT", 130, 100);
  context.drawImage(await loadSvg(piggy), WIDTH / 2 - 250, 165, 500, 500);

  const { player, deal } = data;
  text(player.name, 755, 96);
  const never = deal?.price === "never";
  text(!deal ? "was never asked" : never ? "cannot be bought" : "sells out for", 830, 52, body);

  context.fillStyle = "#FFE45C";
  context.strokeStyle = INK;
  context.lineWidth = 12;
  context.beginPath();
  context.roundRect(190, 865, WIDTH - 380, 180, 36);
  context.fill();
  context.stroke();
  text(!deal ? "PRICELESS" : never ? "NEVER" : formatPrice(deal.price), 995, 110);

  if (deal) {
    context.font = `44px ${body}`;
    wrap(context, `to ${deal.prompt}`, WIDTH - 160, 3).forEach((line, i) => text(line, 1120 + i * 54, 44, body));
  }
  text(`${player.score} points  |  ${data.site}`, HEIGHT - 45, 34, body);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not save the card"))), "image/png"),
  );
}
