"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { PiggySvg } from "./PiggySvg";

export type Mood = "idle" | "sweat" | "party";

const INK = 0x3a0d24;
const PINK = 0xff8fb1;
const SNOUT = 0xffb7cd;
const GOLD = 0xffc93c;
const DROP = 0x8fe3ff;
const COIN_COUNT = 14;

function toon(color: number): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color });
}

/** Adds a mesh with a cartoon ink outline (a slightly larger inside-out copy). */
function inked(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, toon(color));
  const outline = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));
  outline.scale.setScalar(1.06);
  mesh.add(outline);
  parent.add(mesh);
  return mesh;
}

function buildPig() {
  const pig = new THREE.Group();

  const body = inked(pig, new THREE.SphereGeometry(1.25, 40, 32), PINK);
  body.scale.set(1.12, 0.98, 1);

  const snout = inked(pig, new THREE.CylinderGeometry(0.46, 0.5, 0.34, 32), SNOUT);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.14, 1.28);

  for (const x of [-0.16, 0.16]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), toon(INK));
    nostril.scale.set(0.8, 1.2, 0.5);
    nostril.position.set(x, -0.14, 1.46);
    pig.add(nostril);
  }

  const eyes: THREE.Object3D[] = [];
  for (const x of [-0.45, 0.45]) {
    const eye = new THREE.Group();
    inked(eye, new THREE.SphereGeometry(0.23, 24, 18), 0xffffff);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), toon(INK));
    pupil.position.set(0, 0, 0.19);
    eye.add(pupil);
    eye.position.set(x, 0.4, 1.08);
    pig.add(eye);
    eyes.push(eye);
  }

  for (const side of [-1, 1]) {
    const ear = inked(pig, new THREE.ConeGeometry(0.36, 0.7, 24), PINK);
    ear.position.set(side * 0.78, 1.12, 0.25);
    ear.rotation.z = -side * 0.5;

    for (const z of [-0.55, 0.55]) {
      const leg = inked(pig, new THREE.CylinderGeometry(0.24, 0.2, 0.5, 20), PINK);
      leg.position.set(side * 0.68, -1.18, z);
    }
  }

  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.18), toon(INK));
  slot.position.set(0, 1.23, -0.1);
  pig.add(slot);

  const sweat = inked(pig, new THREE.SphereGeometry(0.17, 20, 16), DROP);
  sweat.scale.set(1, 1.5, 1);
  sweat.position.set(1.2, 0.75, 0.75);

  return { pig, eyes, sweat };
}

function buildCoins(): THREE.Mesh[] {
  const geometry = new THREE.CylinderGeometry(0.22, 0.22, 0.07, 28);
  return Array.from({ length: COIN_COUNT }, () => inked(new THREE.Group(), geometry, GOLD));
}

function disposeAll(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    (object.material as THREE.Material).dispose();
  });
}

export default function Piggy3D({ mood = "idle" }: { mood?: Mood }) {
  const mount = useRef<HTMLDivElement>(null);
  const moodRef = useRef(mood);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    const host = mount.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
    camera.position.set(0, 0.4, 7.4);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(-3, 5, 4);
    scene.add(sun);

    const { pig, eyes, sweat } = buildPig();
    const coins = buildCoins();
    scene.add(pig, ...coins);

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = host;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = performance.now();

    const draw = (now: number) => {
      const t = still ? 0 : (now - started) / 1000;
      const current = moodRef.current;
      const excited = current === "party";

      pig.position.y = excited ? Math.abs(Math.sin(t * 5)) * 0.4 - 0.15 : Math.sin(t * 1.8) * 0.1;
      pig.rotation.y = excited ? Math.sin(t * 3) * 0.7 : Math.sin(t * 0.7) * 0.45;
      pig.rotation.z = current === "sweat" ? Math.sin(t * 22) * 0.035 : 0;
      const blink = t % 3.4 > 3.25 ? 0.15 : 1;
      for (const eye of eyes) eye.scale.y = blink;

      sweat.visible = current === "sweat";
      sweat.position.y = 0.95 - ((t * 0.7) % 1) * 0.55;

      coins.forEach((coin, i) => {
        const offset = (i / COIN_COUNT) * Math.PI * 2;
        if (excited) {
          const fall = (t * 0.55 + i / COIN_COUNT) % 1;
          coin.position.set(Math.sin(offset * 3.1) * 3, 3 - fall * 6, Math.cos(offset * 2.3) * 1.5);
        } else {
          const angle = offset + t * 0.6;
          coin.position.set(Math.cos(angle) * 2.45, Math.sin(angle * 2) * 0.55, Math.sin(angle) * 1.6);
        }
        coin.rotation.set(Math.PI / 2 + t * 2 + i, t * 3 + i, 0);
      });

      renderer.render(scene, camera);
    };
    renderer.setAnimationLoop(draw);

    return () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      disposeAll(scene);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  if (failed) {
    return (
      <div className="pig3d">
        <PiggySvg size={240} />
      </div>
    );
  }
  return <div ref={mount} className="pig3d" role="img" aria-label="Animated piggy bank mascot" />;
}
