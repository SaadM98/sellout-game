/** Tomatoes and coins thrown in real 3D over the big screen. */
import * as THREE from "three";
import type { ThrowKind } from "../game/types";

const INK = 0x3a0d24;
const R = 54;
/** How long the mess or the bounce lasts after impact. */
const AFTER_MS = 1_200;

export interface ThrowStage {
  /** Throws at a spot given as fractions of the screen. */
  launch(kind: ThrowKind, x: number, y: number): void;
  dispose(): void;
}

interface Bit {
  mesh: THREE.Object3D;
  velocity: THREE.Vector3;
  size: number;
  life: number;
  gravity: number;
}

interface Flight {
  kind: ThrowKind;
  body: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  started: number;
  hit: boolean;
  bits: Bit[];
  bounce: THREE.Vector3;
}

const shiny = (color: number, emissive: number, shininess: number) =>
  new THREE.MeshPhongMaterial({ color, emissive, shininess, specular: 0xffffff });

function coinFace(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#ffc93c";
    context.fillRect(0, 0, 256, 256);
    context.strokeStyle = "#ffe45c";
    context.lineWidth = 20;
    context.beginPath();
    context.arc(128, 128, 92, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#3a0d24";
    context.font = "bold 160px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("$", 128, 138);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A squat, ribbed sphere with a dimple where the stalk sits. */
function tomatoShape(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(R, 48, 32);
  const position = geometry.attributes.position;
  const vertex = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i);
    const around = Math.atan2(vertex.z, vertex.x);
    const rib = 1.1 + 0.06 * Math.cos(around * 5) * (1 - Math.abs(vertex.y) / R);
    const dimple = vertex.y > R * 0.72 ? (vertex.y - R * 0.72) * 0.6 : 0;
    position.setXYZ(i, vertex.x * rib, (vertex.y - dimple) * 0.9, vertex.z * rib);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildKit() {
  const texture = coinFace();
  const disc = new THREE.CylinderGeometry(R, R, 18, 48);
  // Stand the coin up facing the screen, with the dollar sign the right way round.
  disc.rotateY(Math.PI / 2);
  disc.rotateX(Math.PI / 2);

  const geometry = {
    disc,
    rim: new THREE.TorusGeometry(R - 3, 7, 14, 56),
    tomato: tomatoShape(),
    leaf: new THREE.ConeGeometry(10, 42, 8),
    stalk: new THREE.CylinderGeometry(5, 7, 26, 10),
    drop: new THREE.SphereGeometry(1, 14, 10),
    spark: new THREE.OctahedronGeometry(1),
  };
  const material = {
    gold: shiny(0xffc93c, 0x4a3000, 110),
    face: new THREE.MeshPhongMaterial({ map: texture, emissive: 0x2a1c00, shininess: 110, specular: 0xaaaaaa }),
    red: shiny(0xf53b3b, 0x400000, 80),
    green: shiny(0x4fbf4a, 0x0a2a08, 30),
    seed: shiny(0xffe45c, 0x333000, 40),
    spark: new THREE.MeshBasicMaterial({ color: 0xfff3a0 }),
    ink: new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }),
  };
  return { geometry, material, texture };
}

type Kit = ReturnType<typeof buildKit>;

function buildCoin({ geometry, material }: Kit): THREE.Group {
  const coin = new THREE.Group();
  const outline = new THREE.Mesh(geometry.disc, material.ink);
  outline.scale.set(1.08, 1.08, 1.3);
  coin.add(new THREE.Mesh(geometry.disc, [material.gold, material.face, material.face]), outline);
  for (const z of [-9, 9]) {
    const rim = new THREE.Mesh(geometry.rim, material.gold);
    rim.position.z = z;
    coin.add(rim);
  }
  return coin;
}

function buildTomato({ geometry, material }: Kit): THREE.Group {
  const tomato = new THREE.Group();
  const outline = new THREE.Mesh(geometry.tomato, material.ink);
  outline.scale.setScalar(1.07);
  tomato.add(new THREE.Mesh(geometry.tomato, material.red), outline);
  for (let i = 0; i < 6; i += 1) {
    const arm = new THREE.Group();
    const leaf = new THREE.Mesh(geometry.leaf, material.green);
    leaf.position.x = 21;
    leaf.rotation.z = -Math.PI / 2;
    leaf.scale.z = 0.35;
    arm.add(leaf);
    arm.position.y = R * 0.74;
    arm.rotation.y = (i / 6) * Math.PI * 2;
    tomato.add(arm);
  }
  const stalk = new THREE.Mesh(geometry.stalk, material.green);
  stalk.position.y = R * 0.9;
  stalk.rotation.z = 0.25;
  tomato.add(stalk);
  return tomato;
}

const between = (low: number, high: number) => low + Math.random() * (high - low);

/** The pieces that fly off on impact: pulp and seeds, or sparks. */
function burst(kit: Kit, kind: ThrowKind, at: THREE.Vector3): Bit[] {
  const tomato = kind === "tomato";
  return Array.from({ length: tomato ? 26 : 12 }, (_, i) => {
    const seed = tomato && i % 4 === 0;
    const mesh = new THREE.Mesh(
      tomato ? kit.geometry.drop : kit.geometry.spark,
      !tomato ? kit.material.spark : seed ? kit.material.seed : kit.material.red,
    );
    mesh.position.copy(at);
    const angle = Math.random() * Math.PI * 2;
    const speed = between(180, 680);
    return {
      mesh,
      velocity: new THREE.Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed + (tomato ? 160 : 0), between(60, 420)),
      size: seed ? 6 : tomato ? between(9, 24) : between(10, 20),
      life: tomato ? between(0.7, 1.1) : between(0.3, 0.55),
      gravity: tomato ? -1_700 : -300,
    };
  });
}

/** Returns null where WebGL is not available, so the caller can draw flat art. */
export function createThrowStage(host: HTMLElement, flightMs: number): ThrowStage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const kit = buildKit();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 10_000);
  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(-0.5, 0.8, 1);
  scene.add(sun);

  let width = 1;
  let height = 1;
  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // At this distance one unit on the far plane is one pixel on screen.
    camera.position.z = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize);
  resize();

  let flights: Flight[] = [];
  let last = 0;

  const remove = (flight: Flight) => {
    scene.remove(flight.body, ...flight.bits.map((bit) => bit.mesh));
  };

  const fly = (flight: Flight, now: number, step: number) => {
    const age = now - flight.started;
    const { body, from, to } = flight;
    if (age < flightMs) {
      const p = Math.max(0, age / flightMs);
      body.position.lerpVectors(from, to, p);
      body.position.y += Math.sin(p * Math.PI) * height * 0.18;
      if (flight.kind === "coin") body.rotation.set(p * 9, p * 14, p * 3);
      else body.rotation.set(0.5 + p * 7, p * 4, p * 6);
      return;
    }

    if (!flight.hit) {
      flight.hit = true;
      body.position.copy(to);
      flight.bits = burst(kit, flight.kind, to);
      scene.add(...flight.bits.map((bit) => bit.mesh));
    }
    const after = (age - flightMs) / 1_000;

    if (flight.kind === "tomato") {
      // Squashes flat against the glass, then only the pulp is left.
      body.rotation.set(0, 0, 0);
      body.scale.set(1.9, 1.7, 0.2);
      body.visible = after < 0.12;
    } else {
      // Clinks off the glass and drops away, still spinning.
      flight.bounce.y -= 1_900 * step;
      body.position.addScaledVector(flight.bounce, step);
      body.rotation.x += 16 * step;
      body.rotation.y += 11 * step;
    }

    for (const bit of flight.bits) {
      const left = Math.max(0, 1 - (after / bit.life) ** 2);
      bit.velocity.y += bit.gravity * step;
      bit.mesh.position.addScaledVector(bit.velocity, step);
      bit.mesh.scale.setScalar(bit.size * left);
      bit.mesh.rotation.x += 8 * step;
      bit.mesh.visible = left > 0;
    }
  };

  const draw = () => {
    const now = performance.now();
    const step = Math.min(0.05, (now - last) / 1_000);
    last = now;
    flights = flights.filter((flight) => {
      if (now - flight.started < flightMs + AFTER_MS) return true;
      remove(flight);
      return false;
    });
    for (const flight of flights) fly(flight, now, step);
    renderer.render(scene, camera);
    // Nothing in the air: stop drawing until the next throw.
    if (flights.length === 0) renderer.setAnimationLoop(null);
  };

  return {
    launch(kind, x, y) {
      const now = performance.now();
      const to = new THREE.Vector3((x - 0.5) * width, (0.5 - y) * height, 0);
      // Starts low and close to the viewer, so it shrinks as it flies at the screen.
      const from = new THREE.Vector3(to.x * 0.3 + between(-0.25, 0.25) * width, -height * 0.55, camera.position.z * 0.55);
      const body = kind === "coin" ? buildCoin(kit) : buildTomato(kit);
      body.position.copy(from);
      scene.add(body);
      const bounce = new THREE.Vector3(between(-260, 260), 480, 360);
      if (flights.length === 0) {
        last = now;
        renderer.setAnimationLoop(draw);
      }
      flights = [...flights, { kind, body, from, to, started: now, hit: false, bits: [], bounce }];
    },
    dispose() {
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize", resize);
      Object.values(kit.geometry).forEach((geometry) => geometry.dispose());
      Object.values(kit.material).forEach((material) => material.dispose());
      kit.texture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
