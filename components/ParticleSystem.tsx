'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P, clock, clamp, ease, flocAt, settleAt, reactorLevel, clarLevel, efficiency } from '@/lib/sim';

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const dummy = new THREE.Object3D();
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const MILKW = new THREE.Color('#fffaf0');
const ALUMF = new THREE.Color('#7d8187');
const GOLD = new THREE.Color('#f2b705');
const ALUMD = new THREE.Color('#9aa3ab');

/** Seeds: r, a0, yf, size, k, ox, oy, oz */
function useSeeds(n: number, seed: number) {
  return useMemo(() => {
    const r = rng(seed);
    const d = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) {
      d[i * 8] = Math.sqrt(r()); d[i * 8 + 1] = r() * Math.PI * 2; d[i * 8 + 2] = r();
      d[i * 8 + 3] = 0.045 + r() * 0.05; d[i * 8 + 4] = r(); d[i * 8 + 5] = r() - 0.5; d[i * 8 + 6] = r() - 0.5; d[i * 8 + 7] = r() - 0.5;
    }
    return d;
  }, [n, seed]);
}

const CL = 14;
const clusters = (() => { const r = rng(77); return Array.from({ length: CL }, () => [r() * 6.28, 0.15 + r() * 0.85, r()]); })();

/** Casein micelles → flocs inside the reactor (local coords around tank centre). */
export function ReactorParticles({ N = 1100, R = 2.0, Y0 = 0.4, H = 4.5 }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const d = useSeeds(N, 11);
  useFrame(() => {
    const m = ref.current; if (!m) return;
    const t = clock.t, fl = flocAt(t), lv = reactorLevel(t), vis = lv > 0.03 ? 1 : 0, w = fl * 0.9;
    for (let i = 0; i < N; i++) {
      const o = i * 8, r = d[o], ang = d[o + 1] + clock.swirl * (0.5 + 0.9 * (1 - r));
      let x = r * R * Math.cos(ang), z = r * R * Math.sin(ang), y = Y0 + 0.15 + d[o + 2] * (H - 0.4) * lv;
      const c = clusters[Math.floor(d[o + 4] * CL)], ca = c[0] + clock.swirl * 0.12;
      const cx = c[1] * R * 0.6 * Math.cos(ca) + d[o + 5] * 0.7, cz = c[1] * R * 0.6 * Math.sin(ca) + d[o + 7] * 0.7;
      const cy = Y0 + 0.5 + c[2] * (H - 1.2) * lv + d[o + 6] * 0.5;
      x = lerp(x, cx, w); y = lerp(y, cy, w); z = lerp(z, cz, w);
      dummy.position.set(x, y, z); dummy.scale.setScalar(d[o + 3] * (1 + fl * 1.7) * vis); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    (m.material as THREE.MeshStandardMaterial).color.copy(P.mode === 'alum' ? ALUMF : MILKW);
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial color="#fffaf0" roughness={0.6} />
    </instancedMesh>
  );
}

/** Bromelain (or alum) droplets injected during Phase A. */
export function EnzymeDroplets({ N = 260, R = 2.0, Y0 = 0.4, H = 4.5 }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const d = useSeeds(N, 23);
  useFrame(() => {
    const m = ref.current; if (!m) return;
    const t = clock.t, lv = reactorLevel(t), p = ease(t / 20);
    const sc = clamp(t / 10) * (1 - clamp((t - 50) / 190)) * (lv > 0.03 ? 1 : 0);
    for (let i = 0; i < N; i++) {
      const o = i * 8, r = d[o], ang = d[o + 1] + clock.swirl * (0.7 + 0.8 * (1 - r));
      const fx = r * R * Math.cos(ang), fz = r * R * Math.sin(ang), fy = Y0 + 0.2 + d[o + 2] * (H - 0.5) * lv;
      dummy.position.set(lerp(0, fx, p), lerp(1.0, fy, p), lerp(-R, fz, p));
      dummy.scale.setScalar(d[o + 3] * 0.8 * sc); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    (m.material as THREE.MeshStandardMaterial).color.copy(P.mode === 'alum' ? ALUMD : GOLD);
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshStandardMaterial color="#f2b705" emissive="#7a5600" emissiveIntensity={0.5} roughness={0.35} />
    </instancedMesh>
  );
}

/** Flocs sinking in the gravity clarifier; un-captured fraction stays suspended. */
export function ClarifierParticles({ N = 1100, R = 4.0, Y0 = 0.4, H = 3.0 }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const d = useSeeds(N, 41);
  useFrame(() => {
    const m = ref.current; if (!m) return;
    const t = clock.t, s = settleAt(t), lv = clarLevel(t), E = efficiency();
    const vis = clamp(lv * 6) * clamp((t - 240) / 30 + (t > 270 ? 1 : 0));
    for (let i = 0; i < N; i++) {
      const o = i * 8, settles = d[o + 4] < E;
      const pp = settles ? ease(clamp(s * 1.6 - (d[o + 5] + 0.5) * 0.6)) : 0;
      const ang = d[o + 1] + clock.rake * 0.8, rr = d[o] * R * (1 - 0.15 * pp);
      const yTop = Y0 + 0.2 + d[o + 2] * (H - 0.4) * lv, yBot = Y0 + 0.12 + (d[o + 6] + 0.5) * 0.28;
      dummy.position.set(rr * Math.cos(ang), lerp(yTop, yBot, pp), rr * Math.sin(ang));
      dummy.scale.setScalar(d[o + 3] * (settles ? 1.3 + 0.6 * pp : 0.6) * vis); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    (m.material as THREE.MeshStandardMaterial).color.copy(P.mode === 'alum' ? ALUMF : MILKW);
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial color="#fffaf0" roughness={0.65} />
    </instancedMesh>
  );
}

/** Pineapple peels/cores dropping into the hopper (local coords). */
export function PineappleFeed({ N = 40 }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const d = useSeeds(N, 5);
  useFrame(() => {
    const m = ref.current; if (!m) return;
    const on = P.mode === 'bromelain' ? 1 : 0;
    for (let i = 0; i < N; i++) {
      const o = i * 8, u = (clock.flow * 0.6 + d[o + 2]) % 1;
      dummy.position.set(d[o + 5] * 1.2, 6.0 - u * 2.4, d[o + 7] * 1.2);
      dummy.rotation.set(u * 6 + d[o], u * 4, d[o + 1]);
      dummy.scale.setScalar((0.12 + d[o + 3]) * on * (u < 0.97 ? 1 : 0)); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#d6b92b" roughness={0.8} />
    </instancedMesh>
  );
}

/** Animated flow indicators travelling along a polyline pipe. */
export function FlowDots({ pts, active, tint = 'bromelain', n = 14 }: {
  pts: [number, number, number][]; active: (t: number) => number; tint?: 'fluid' | 'bromelain' | 'sludge' | 'clear'; n?: number;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { v, lens, total } = useMemo(() => {
    const v = pts.map((p) => new THREE.Vector3(...p));
    const lens = v.slice(1).map((p, i) => p.distanceTo(v[i]));
    return { v, lens, total: lens.reduce((a, b) => a + b, 0) };
  }, [pts]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useLayoutEffect(() => { ref.current?.setColorAt(0, new THREE.Color('#fff')); }, []);
  useFrame(() => {
    const m = ref.current; if (!m) return;
    const a = active(clock.t);
    for (let i = 0; i < n; i++) {
      let dist = ((clock.flow + i / n) % 1) * total, s = 0;
      while (s < lens.length - 1 && dist > lens[s]) { dist -= lens[s]; s++; }
      tmp.copy(v[s]).lerp(v[s + 1], clamp(dist / lens[s]));
      dummy.position.copy(tmp); dummy.scale.setScalar(0.1 * a + 0.0001); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    const alum = P.mode === 'alum';
    mat.color.set(tint === 'bromelain' ? (alum ? '#9aa3ab' : '#f2b705') : tint === 'clear' ? '#8fd3f4' : tint === 'sludge' ? (alum ? '#555a63' : '#7a5c3a') : '#f4efe2');
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshStandardMaterial roughness={0.3} emissiveIntensity={0.4} />
    </instancedMesh>
  );
}
