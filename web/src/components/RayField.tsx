import { useEffect, useRef } from "react";
import { Renderer, Program, Triangle, Mesh } from "ogl";

/* RayField -- the credit-card reference's god-rays shader, unchanged.
 *
 * The GLSL is copied verbatim from LightRays.jsx. The only substantive difference is the
 * ray colour, gold to rose, and that it is mounted behind a section rather than a hero.
 *
 * It initialises lazily. A WebGL context, its program and a full-screen draw loop are not
 * worth paying for while the section is three screens below the fold, so nothing is created
 * until it scrolls into view and the loop stops whenever it leaves or the page is hidden --
 * the same rule the walk's clock follows.
 */

const VERT = `attribute vec2 position;
void main(){ gl_Position = vec4(position, 0.0, 1.0); }`;

export default function RayField({
  color = [1.0, 0.34, 0.52] as [number, number, number],
  opacity = 0.55,
}: {
  color?: [number, number, number];
  opacity?: number;
}) {
  const host = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let renderer: Renderer | null = null;
    let raf = 0;
    let live = false;
    let started = false;
    let disposed = false;
    let onResize: (() => void) | null = null;
    let onMove: ((e: MouseEvent) => void) | null = null;

    const start = () => {
      if (started || disposed) return;
      started = true;

      renderer = new Renderer({ dpr: Math.min(window.devicePixelRatio || 1, 2), alpha: true });
      const gl = renderer.gl;
      gl.canvas.style.width = "100%";
      gl.canvas.style.height = "100%";
      gl.canvas.style.display = "block";
      gl.clearColor(0, 0, 0, 0);
      el.appendChild(gl.canvas);

      const uniforms = {
        iTime: { value: 0 },
        iResolution: { value: [1, 1] },
        rayPos: { value: [0, 0] },
        rayDir: { value: [0, 1] },
        raysColor: { value: color },
        raysSpeed: { value: 1.1 },
        lightSpread: { value: 0.9 },
        rayLength: { value: 1.3 },
        pulsating: { value: 0 },
        fadeDistance: { value: 1.1 },
        saturation: { value: 1.0 },
        mousePos: { value: [0.5, 0.5] },
        mouseInfluence: { value: 0.1 },
        noiseAmount: { value: 0.1 },
        distortion: { value: 0.05 },
      };

      const program = new Program(gl, { vertex: VERT, fragment: FRAG, uniforms });
      const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });

      const size = () => {
        const w = el.clientWidth || 1;
        const h = el.clientHeight || 1;
        renderer!.setSize(w, h);
        const dpr = renderer!.dpr;
        uniforms.iResolution.value = [w * dpr, h * dpr];
        uniforms.rayPos.value = [w * dpr * 0.5, -h * dpr * 0.12];
        uniforms.rayDir.value = [0, 1];
      };
      size();
      onResize = size;
      window.addEventListener("resize", onResize);

      onMove = (e: MouseEvent) => {
        const r = el.getBoundingClientRect();
        uniforms.mousePos.value = [
          (e.clientX - r.left) / Math.max(1, r.width),
          (e.clientY - r.top) / Math.max(1, r.height),
        ];
      };
      window.addEventListener("mousemove", onMove);

      const t0 = performance.now();
      const loop = (now: number) => {
        if (live && !document.hidden) {
          uniforms.iTime.value = (now - t0) / 1000;
          renderer!.render({ scene: mesh });
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        live = e.isIntersecting;
        if (live) start();
      },
      { threshold: 0, rootMargin: "200px" },
    );
    io.observe(el);

    return () => {
      disposed = true;
      io.disconnect();
      cancelAnimationFrame(raf);
      if (onResize) window.removeEventListener("resize", onResize);
      if (onMove) window.removeEventListener("mousemove", onMove);
      const gl = renderer?.gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      if (gl?.canvas.parentNode) gl.canvas.parentNode.removeChild(gl.canvas);
    };
  }, []);

  return <div className="rayfield" ref={host} aria-hidden="true" style={{ opacity }} />;
}

const FRAG = `precision highp float;

uniform float iTime;
uniform vec2  iResolution;

uniform vec2  rayPos;
uniform vec2  rayDir;
uniform vec3  raysColor;
uniform float raysSpeed;
uniform float lightSpread;
uniform float rayLength;
uniform float pulsating;
uniform float fadeDistance;
uniform float saturation;
uniform vec2  mousePos;
uniform float mouseInfluence;
uniform float noiseAmount;
uniform float distortion;

varying vec2 vUv;

float noise(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
}

float rayStrength(vec2 raySource, vec2 rayRefDirection, vec2 coord,
                  float seedA, float seedB, float speed) {
  vec2 sourceToCoord = coord - raySource;
  vec2 dirNorm = normalize(sourceToCoord);
  float cosAngle = dot(dirNorm, rayRefDirection);

  float distortedAngle = cosAngle + distortion * sin(iTime * 2.0 + length(sourceToCoord) * 0.01) * 0.2;
  
  float spreadFactor = pow(max(distortedAngle, 0.0), 1.0 / max(lightSpread, 0.001));

  float distance = length(sourceToCoord);
  float maxDistance = iResolution.x * rayLength;
  float lengthFalloff = clamp((maxDistance - distance) / maxDistance, 0.0, 1.0);
  
  float fadeFalloff = clamp((iResolution.x * fadeDistance - distance) / (iResolution.x * fadeDistance), 0.5, 1.0);
  float pulse = pulsating > 0.5 ? (0.8 + 0.2 * sin(iTime * speed * 3.0)) : 1.0;

  float baseStrength = clamp(
    (0.45 + 0.15 * sin(distortedAngle * seedA + iTime * speed)) +
    (0.3 + 0.2 * cos(-distortedAngle * seedB + iTime * speed)),
    0.0, 1.0
  );

  return baseStrength * lengthFalloff * fadeFalloff * spreadFactor * pulse;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 coord = vec2(fragCoord.x, iResolution.y - fragCoord.y);
  
  vec2 finalRayDir = rayDir;
  if (mouseInfluence > 0.0) {
    vec2 mouseScreenPos = mousePos * iResolution.xy;
    vec2 mouseDirection = normalize(mouseScreenPos - rayPos);
    finalRayDir = normalize(mix(rayDir, mouseDirection, mouseInfluence));
  }

  vec4 rays1 = vec4(1.0) *
               rayStrength(rayPos, finalRayDir, coord, 36.2214, 21.11349,
                           1.5 * raysSpeed);
  vec4 rays2 = vec4(1.0) *
               rayStrength(rayPos, finalRayDir, coord, 22.3991, 18.0234,
                           1.1 * raysSpeed);

  fragColor = rays1 * 0.5 + rays2 * 0.4;

  if (noiseAmount > 0.0) {
    float n = noise(coord * 0.01 + iTime * 0.1);
    fragColor.rgb *= (1.0 - noiseAmount + noiseAmount * n);
  }

  float brightness = 1.0 - (coord.y / iResolution.y);
  fragColor.x *= 0.1 + brightness * 0.8;
  fragColor.y *= 0.3 + brightness * 0.6;
  fragColor.z *= 0.5 + brightness * 0.5;

  if (saturation != 1.0) {
    float gray = dot(fragColor.rgb, vec3(0.299, 0.587, 0.114));
    fragColor.rgb = mix(vec3(gray), fragColor.rgb, saturation);
  }

  fragColor.rgb *= raysColor;
}

void main() {
  vec4 color;
  mainImage(color, gl_FragCoord.xy);
  gl_FragColor  = color;
}`;
