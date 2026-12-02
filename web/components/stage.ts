// The travelling "I". One WebGL canvas fixed over the page renders a single yellow I that flies
// to whichever slot ([data-i]) the reader has reached: lifted above the WICKET wordmark in the hero,
// seated in each section's heading, riding the how-it-works rail, and finally dropping back into
// the wordmark. Empty slots show a ghost outline, so the page always reads "one I, one seat".

import {
  NeutralToneMapping,
  BoxGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  Shape,
  SRGBColorSpace,
  WebGLRenderer,
  DirectionalLight,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

type Pose = { x: number; y: number; h: number; rz: number; ry: number; lift: number };

const YELLOW = new Color("#f0b90b");
const MUTED = new Color("#5e6673");
const INK = new Color("#0b0e11");
const FOV = 18;

function slotGeometry() {
  // Height 1, width and depth matching the .islot proportions (0.2em x 0.72em).
  const w = 0.2 / 0.72;
  const r = 0.035;
  const s = new Shape();
  const x0 = -w / 2;
  const y0 = -0.5;
  s.moveTo(x0 + r, y0);
  s.lineTo(x0 + w - r, y0);
  s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  s.lineTo(x0 + w, y0 + 1 - r);
  s.quadraticCurveTo(x0 + w, y0 + 1, x0 + w - r, y0 + 1);
  s.lineTo(x0 + r, y0 + 1);
  s.quadraticCurveTo(x0, y0 + 1, x0, y0 + 1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  const depth = w * 0.9;
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 4, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}

export function startStage(): () => void {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return () => undefined; // no WebGL: the CSS slots stay solid yellow
  }
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", zIndex: "40", pointerEvents: "none" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  document.body.appendChild(canvas);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new DirectionalLight(0xffffff, 1.1);
  key.position.set(-2, 3, 4);
  scene.add(key);

  const camera = new PerspectiveCamera(FOV, 1, 1, 20000);
  const body = new MeshPhysicalMaterial({ color: YELLOW.clone(), metalness: 0.1, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  const I = new Mesh(slotGeometry(), body);
  const strikeMat = new MeshStandardMaterial({ color: new Color("#eaecef"), roughness: 0.4, transparent: true, opacity: 0 });
  const strike = new Mesh(new BoxGeometry(0.06, 1.35, 0.3), strikeMat);
  strike.rotation.z = -0.62;
  const rig = new Group();
  rig.add(I, strike);
  scene.add(rig);

  let vw = 0;
  let vh = 0;
  function resize() {
    vw = innerWidth;
    vh = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, vw < 700 ? 1.6 : 2));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    // 1 world unit = 1 CSS pixel on the z = 0 plane.
    camera.position.set(0, 0, vh / 2 / Math.tan(((FOV / 2) * Math.PI) / 180));
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener("resize", resize);

  // Pointer parallax.
  let px = 0;
  let py = 0;
  const onMove = (e: PointerEvent) => {
    px = e.clientX / vw - 0.5;
    py = e.clientY / vh - 0.5;
  };
  addEventListener("pointermove", onMove, { passive: true });

  document.documentElement.classList.add("i3d");

  let anchors: HTMLElement[] = [];
  let frame = 0;
  const pose: Pose = { x: 0, y: 0, h: 0, rz: 0, ry: 0, lift: 0 };
  let placed = false;
  let spin = 0;
  let intro = 0; // 0 → 1: the I lifts out of the hero wordmark after load
  const introStart = performance.now() + 900;
  let raf = 0;
  let last = performance.now();
  let visible = 0;

  // The active slot is the one closest to a focus line a little above the middle of the screen,
  // with some hysteresis so the I doesn't flicker between two slots at the same distance.
  let current: HTMLElement | null = null;
  function pick(): HTMLElement | null {
    const focus = vh * 0.45;
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    let curD = Infinity;
    for (const a of anchors) {
      const r = a.getBoundingClientRect();
      if (r.height === 0) continue;
      const d = Math.abs(r.top + r.height / 2 - focus);
      if (a === current) curD = d;
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    if (current && curD !== Infinity && best !== current && bestD > curD - 60) return current;
    current = best;
    return best;
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (frame++ % 30 === 0) {
      anchors = Array.from(document.querySelectorAll<HTMLElement>("[data-i]"));
      // The strike is cut from the page colour, so it reads as a gap in either theme.
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
      if (bg) strikeMat.color.set(bg);
    }

    const a = pick();
    if (!a) {
      visible += (0 - visible) * Math.min(1, dt * 10);
      canvas.style.opacity = visible.toFixed(3);
      if (visible < 0.01) return;
    } else {
      visible += (1 - visible) * Math.min(1, dt * 6);
      canvas.style.opacity = visible.toFixed(3);
    }

    const t = now / 1000;
    if (a) {
      const r = a.getBoundingClientRect();
      const kind = a.dataset.i ?? "";
      const state = a.dataset.iState ?? "";
      intro = reduce ? 1 : Math.min(1, Math.max(0, (now - introStart) / 1300));
      const ease = 1 - Math.pow(1 - intro, 3);
      const lifted = kind === "hero" ? ease : 0;

      const target: Pose = {
        x: r.left + r.width / 2 - vw / 2,
        y: -(r.top + r.height / 2 - vh / 2),
        h: r.height,
        rz: kind === "hero" ? -0.2 * lifted : 0,
        ry: 0,
        lift: lifted,
      };
      if (!placed) {
        Object.assign(pose, target);
        placed = true;
      }
      // Critically damped follow: quick but never overshooting into the text.
      const k = 1 - Math.exp(-dt * (reduce ? 40 : 9));
      pose.x += (target.x - pose.x) * k;
      pose.y += (target.y - pose.y) * k;
      pose.h += (target.h - pose.h) * k;
      pose.rz += (target.rz - pose.rz) * k;
      pose.lift += (target.lift - pose.lift) * k;

      // Colour and strike by state.
      const flooded = document.documentElement.dataset.flood === "1";
      const want = flooded && kind === "finale" ? INK : state === "muted" ? MUTED : YELLOW;
      body.color.lerp(want, Math.min(1, dt * 6));
      const strikeOn = state === "muted" ? 1 : 0;
      strikeMat.opacity += (strikeOn - strikeMat.opacity) * Math.min(1, dt * 8);
      strike.visible = strikeMat.opacity > 0.01;

      const spinning = state === "agent" && !reduce;
      spin += dt * (spinning ? 7 : 0);
      if (!spinning) spin += (Math.round(spin / (Math.PI * 2)) * Math.PI * 2 - spin) * Math.min(1, dt * 4);
    }

    const idle = reduce ? 0 : 1;
    const float = Math.sin(t * 1.4) * 0.04 * pose.lift * idle;
    rig.position.set(pose.x, pose.y + pose.h * (0.42 * pose.lift + float), 0);
    rig.scale.setScalar(Math.max(1, pose.h));
    rig.rotation.set(
      (py * 0.25 + Math.sin(t * 0.9) * 0.05 * pose.lift) * idle,
      spin + (Math.sin(t * 0.7) * 0.45 * pose.lift + px * 0.5) * idle,
      pose.rz,
    );
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("pointermove", onMove);
    document.documentElement.classList.remove("i3d");
    canvas.remove();
    renderer.dispose();
    pmrem.dispose();
  };
}
