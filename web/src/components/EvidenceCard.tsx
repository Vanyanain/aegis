import { useEffect, useRef } from "react";

/**
 * The four CE 3.0 elements, typed onto the face of a card.
 *
 * The values are ILLUSTRATIVE, not measured -- purchase_ip is the reserved TEST-NET-3
 * documentation range, the fingerprint and email are placeholders. Everything else on this
 * site is the real census, so the caption beneath says so plainly rather than letting a
 * visitor read invented values as findings.
 *
 * The last row is the point: shipping_address is absent, and that single missing field is
 * what decides the dispute months before anyone disputes anything.
 */
const LINES: { k: string; v: string; ok: boolean }[] = [
  { k: "purchase_ip", v: "203.0.113.44", ok: true },
  { k: "device_fingerprint", v: "d41d8cd98f00", ok: true },
  { k: "customer_email", v: "a****@****.com", ok: true },
  { k: "shipping_address", v: "not stored", ok: false },
];

const CPS = 24;
const HOLD = 3.2;

export default function EvidenceCard() {
  const host = useRef<HTMLDivElement | null>(null);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let started = false;

    /* Nothing downloads until the section is near. The model is 166 KB and the Draco
       decoder another 250 KB; neither belongs in the initial page load. */
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting) || started) return;
        started = true;
        io.disconnect();
        void start(el, reduce.matches).then((d) => {
          stop.current = d;
        });
      },
      { rootMargin: "300px" }
    );
    io.observe(el);

    return () => {
      io.disconnect();
      stop.current?.();
      stop.current = null;
    };
  }, []);

  return (
    <div className="evcard" data-reveal="rise">
      <div className="evcard-stage" ref={host} aria-hidden="true" />
      <p className="evcard-cap">
        Illustrative. These are the four elements CE 3.0 scores &mdash; the values are
        placeholders, every other figure on this page is measured.
      </p>
    </div>
  );
}

async function start(host: HTMLDivElement, reduced: boolean): Promise<() => void> {
  const THREE = await import("three");
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const { DRACOLoader } = await import("three/examples/jsm/loaders/DRACOLoader.js");
  const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, host.clientWidth / host.clientHeight, 0.1, 100);
  camera.position.set(0, 0.06, 4.3);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(2.4, 2.8, 3.4);
  scene.add(key);
  const edge = new THREE.DirectionalLight(0xffd9e2, 0.9);
  edge.position.set(-3, -1.2, 1.6);
  scene.add(edge);
  /* A head-on fill: the key alone leaves a gradient across the face, and the typed rows on
     the dark side of it fall below readable contrast. */
  const fill = new THREE.DirectionalLight(0xfff4f6, 0.85);
  fill.position.set(0, 0, 5);
  scene.add(fill);

  const draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  let card: any = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let tex: any = null;
  let cv: HTMLCanvasElement | null = null;

  const gltf = await loader.loadAsync("/card.glb").catch(() => null);
  if (gltf) {
    const s = gltf.scene;

    /* Tint the existing material rather than replacing it. Swapping in a fresh
       MeshStandardMaterial discards the model's own maps and the card reads as flat
       plastic; cloning and recolouring keeps the chip, the bevel and the roughness map. */
    s.traverse((o: any) => {
      if (!o.isMesh || !o.material) return;
      const m = o.material.clone();
      m.color = new THREE.Color(0xd8a7ab);
      m.metalness = 1.0;
      m.roughness = 0.26;
      if (m.emissive) m.emissive = new THREE.Color(0x2a0d16);
      o.material = m;
    });

    const box = new THREE.Box3().setFromObject(s);
    const size = box.getSize(new THREE.Vector3());
    const k = 2.9 / Math.max(size.x, size.y, size.z);
    s.scale.setScalar(k);
    s.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(k));

    /* The typed face must be parented to the card MESH, using that mesh's own geometry
       box. Neither the wrapping group nor the glTF root is the card's frame -- the model
       carries its roll on a descendant, so a plane parented any higher stays axis-aligned
       while the card tilts beneath it, and the text visibly refuses to lie on the card. */
    let face: any = null;
    let bestVol = 0;
    s.traverse((o: any) => {
      if (!o.isMesh || !o.geometry) return;
      o.geometry.computeBoundingBox();
      const d = o.geometry.boundingBox.getSize(new THREE.Vector3());
      const vol = d.x * d.y * d.z;
      if (vol > bestVol) {
        bestVol = vol;
        face = o;
      }
    });

    if (face) {
      const b = face.geometry.boundingBox;
      const ls = b.getSize(new THREE.Vector3());
      const lc = b.getCenter(new THREE.Vector3());
      const thin = ls.x < ls.y ? (ls.x < ls.z ? "x" : "z") : ls.y < ls.z ? "y" : "z";
      const dims: [number, number] = { x: [ls.z, ls.y], y: [ls.x, ls.z], z: [ls.x, ls.y] }[
        thin
      ] as [number, number];

      cv = document.createElement("canvas");
      cv.width = 1024;
      cv.height = Math.max(64, Math.round((1024 * dims[1]) / dims[0]));
      ctx = cv.getContext("2d");
      tex = new THREE.CanvasTexture(cv);
      /* Without this the canvas is treated as linear data and every dark ink is lifted:
         the dark green (28,70,42) displays as pale sage and the values stop reading. */
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;

      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(dims[0] * 0.84, dims[1] * 0.84),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      const off = (ls as any)[thin] / 2 + (ls as any)[thin] * 0.08;
      plane.position.copy(lc);
      if (thin === "x") {
        plane.position.x += off;
        plane.rotation.y = Math.PI / 2;
      } else if (thin === "y") {
        plane.position.y += off;
        plane.rotation.x = -Math.PI / 2;
      } else {
        plane.position.z += off;
      }
      face.add(plane);
    }

    card = new THREE.Group();
    card.add(s);
    /* Gold.glb is modelled with a roll of its own; countering it here levels the card so
       the typed face can actually be read. */
    card.rotation.z = -0.42;
    scene.add(card);
  }

  const total = LINES.reduce((a, l) => a + l.k.length + l.v.length, 0);
  const cycle = total / CPS + HOLD;

  function draw(at: number) {
    if (!ctx || !cv) return;
    const W = cv.width;
    const H = cv.height;
    const mono = (px: number, w = "") =>
      `${w} ${Math.round(H * px)}px ui-monospace, SFMono-Regular, Menlo, monospace`.trim();
    const meas = (str: string) => {
      ctx!.font = mono(0.062);
      return ctx!.measureText(str).width;
    };

    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = "top";
    ctx.font = mono(0.055, "600");
    ctx.fillStyle = "rgba(48,12,22,0.78)";
    ctx.fillText("CAPTURED AT AUTHORISATION", W * 0.08, H * 0.12);

    let used = 0;
    LINES.forEach((l, i) => {
      const y = H * 0.3 + i * H * 0.145;
      const kN = Math.max(0, Math.min(l.k.length, at - used));
      used += l.k.length;
      const vN = Math.max(0, Math.min(l.v.length, at - used));
      used += l.v.length;

      ctx!.font = mono(0.062);
      ctx!.fillStyle = "rgba(42,10,20,0.86)";
      const kStr = l.k.slice(0, Math.floor(kN));
      ctx!.fillText(kStr, W * 0.08, y);

      /* Values are right-aligned to the card edge so the longest key cannot collide with
         them however long it gets. */
      let vEnd = W * 0.92;
      if (vN > 0) {
        const vStr = l.v.slice(0, Math.floor(vN));
        ctx!.fillStyle = l.ok ? "rgba(28,70,42,0.95)" : "rgba(150,22,48,0.96)";
        const full = meas(l.v);
        ctx!.fillText(vStr, W * 0.92 - full, y);
        vEnd = W * 0.92 - full + meas(vStr);
      }
      if (!reduced) {
        const cur =
          kN > 0 && kN < l.k.length
            ? W * 0.08 + meas(kStr)
            : vN > 0 && vN < l.v.length
              ? vEnd
              : null;
        if (cur !== null && ((performance.now() / 420) | 0) % 2 === 0) {
          ctx!.fillStyle = "rgba(42,10,20,0.75)";
          ctx!.fillRect(cur + 2, y, Math.round(H * 0.034), Math.round(H * 0.066));
        }
      }
    });
    if (tex) tex.needsUpdate = true;
  }

  const onResize = () => {
    if (!host.clientWidth) return;
    renderer.setSize(host.clientWidth, host.clientHeight);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", onResize);

  if (card) {
    card.rotation.y = -0.2;
    card.rotation.x = 0.07;
  }

  /* Reduced motion gets the finished card: the information, none of the movement. */
  if (reduced) {
    draw(total);
    if (card) {
      card.rotation.y = -0.2;
      card.rotation.x = 0.07;
    }
    renderer.render(scene, camera);
    return () => {
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      renderer.forceContextLoss();
      host.replaceChildren();
    };
  }

  let live = true;
  let raf = 0;
  const vis = new IntersectionObserver((es) => {
    live = es.some((e) => e.isIntersecting);
  });
  vis.observe(host);

  const t0 = performance.now();
  const tick = () => {
    raf = requestAnimationFrame(tick);
    /* Off-screen or backgrounded, there is nobody to see it and no reason to spend a GPU
       frame on it. */
    if (!live || document.hidden) return;
    const t = (performance.now() - t0) / 1000;
    /* The card is held still. It used to drift on two sine waves, but the only thing worth
       watching here is the type arriving on its face, and a face that moves while text is
       being written on it fights the reading. The pose is the midpoint the drift used to
       swing around, so the card sits where it spent most of its time anyway. */
    draw((t % cycle) * CPS);
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    vis.disconnect();
    window.removeEventListener("resize", onResize);
    scene.traverse((o: any) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        o.material?.map?.dispose?.();
        o.material?.dispose?.();
      }
    });
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    host.replaceChildren();
  };
}
