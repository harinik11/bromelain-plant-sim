'use client';
import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  P, clock, clamp, ease, win, flocAt, settleAt, ntuAt, influentLevel, reactorLevel, clarLevel,
  clearTankLevel, compostLevel, type Mode,
} from '@/lib/sim';
import { ClarifierParticles, EnzymeDroplets, FlowDots, PineappleFeed, ReactorParticles } from './ParticleSystem';

type V3 = [number, number, number];
const steel = new THREE.MeshStandardMaterial({ color: '#aeb8c1', metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide });
const steelDark = new THREE.MeshStandardMaterial({ color: '#5d6872', metalness: 0.8, roughness: 0.45 });
const safety = new THREE.MeshStandardMaterial({ color: '#f2c200', metalness: 0.3, roughness: 0.6 });
const glass = new THREE.MeshStandardMaterial({ color: '#d6eef8', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
const MILK = new THREE.Color('#f3eee2'), CLEAR = new THREE.Color('#bfe6f5'), ALUMW = new THREE.Color('#cfd3d6');

function Hotspot({ position, n, label, onStep }: { position: V3; n: number; label: string; onStep: (n: number) => void }) {
  return (
    <Html position={position} center zIndexRange={[10, 0]}>
      <button onClick={() => onStep(n)} className="flex items-center gap-2 whitespace-nowrap rounded-full bg-white/85 px-2 py-1 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur transition hover:bg-white">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-600 text-[11px] text-white">{n}</span>{label}
      </button>
    </Html>
  );
}

function GlassTank({ r, h, y0 = 0.4, children }: { r: number; h: number; y0?: number; children?: ReactNode }) {
  const legs = [0, 1, 2, 3].map((k) => { const a = (k * Math.PI) / 2 + Math.PI / 4; return [Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85] as [number, number]; });
  return (
    <group>
      <mesh position-y={y0 + h / 2} material={glass}><cylinderGeometry args={[r, r, h, 48, 1, true]} /></mesh>
      <mesh position-y={y0 - 0.1} material={steel}><cylinderGeometry args={[r + 0.15, r + 0.15, 0.2, 48]} /></mesh>
      <mesh position-y={y0 + h} rotation-x={Math.PI / 2} material={steel}><torusGeometry args={[r, 0.07, 8, 48]} /></mesh>
      {legs.map(([x, z], i) => (
        <mesh key={i} position={[x, (y0 - 0.2) / 2, z]} material={steelDark}><boxGeometry args={[0.18, y0 - 0.2, 0.18]} /></mesh>
      ))}
      {children}
    </group>
  );
}

function Liquid({ r, h, y0 = 0.4, level, update }: { r: number; h: number; y0?: number; level: (t: number) => number; update: (m: THREE.MeshStandardMaterial) => void }) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const m = mesh.current; if (!m) return;
    const l = level(clock.t);
    m.visible = l > 0.004; m.scale.y = Math.max(l, 0.001); m.position.y = y0 + (h * l) / 2;
    if (mat.current) update(mat.current);
  });
  return (
    <mesh ref={mesh} position-y={y0}>
      <cylinderGeometry args={[r * 0.97, r * 0.97, h, 48]} />
      <meshStandardMaterial ref={mat} transparent roughness={0.25} depthWrite={false} />
    </mesh>
  );
}

function Seg({ a, b }: { a: V3; b: V3 }) {
  const { pos, quat, len } = useMemo(() => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    return { pos: A.clone().add(B).multiplyScalar(0.5), len: d.length(), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()) };
  }, [a, b]);
  return <mesh position={pos} quaternion={quat} material={steel}><cylinderGeometry args={[0.13, 0.13, len, 12]} /></mesh>;
}
function Pipe({ pts, active, tint }: { pts: V3[]; active: (t: number) => number; tint: 'fluid' | 'bromelain' | 'sludge' | 'clear' }) {
  return (
    <group>
      {pts.slice(1).map((p, i) => <Seg key={i} a={pts[i]} b={p} />)}
      {pts.map((p, i) => <mesh key={i} position={p} material={steel}><sphereGeometry args={[0.16, 12, 12]} /></mesh>)}
      <FlowDots pts={pts} active={active} tint={tint} />
    </group>
  );
}

const PIPES = {
  influent: [[-11.8, 1.2, 0], [-2.15, 1.2, 0]] as V3[],
  dosing: [[-4.6, 1.1, -6], [0, 1.1, -6], [0, 1.1, -2.15]] as V3[],
  transfer: [[2.15, 0.9, 0], [5.8, 0.9, 0]] as V3[],
  siphon: [[14.2, 2.6, 0], [18.2, 2.6, 0]] as V3[],
  sludge: [[13.9, 0.7, -1.5], [13.9, 0.7, -4.5], [18.6, 0.7, -4.5]] as V3[],
};

export function Floor() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[4, 0, -1]}><planeGeometry args={[90, 50]} /><meshStandardMaterial color="#d8dcdf" roughness={0.92} /></mesh>
      <gridHelper args={[90, 45, '#b7bfc5', '#c9d0d5']} position={[4, 0.01, -1]} />
      <mesh rotation-x={-Math.PI / 2} position={[4, 0.02, 7]}><planeGeometry args={[60, 0.3]} /><meshStandardMaterial color="#f2c200" /></mesh>
    </group>
  );
}

export function Catwalk() {
  const posts = Array.from({ length: 9 }, (_, i) => -8 + i * 2);
  return (
    <group position={[5.5, 3.9, -3.6]}>
      <mesh material={steelDark}><boxGeometry args={[17, 0.1, 1.2]} /></mesh>
      {[-0.55, 0.55].map((z) => <mesh key={z} position={[0, 1.0, z]} material={safety}><boxGeometry args={[17, 0.06, 0.06]} /></mesh>)}
      {[-0.55, 0.55].flatMap((z) => posts.map((x) => <mesh key={`${x}${z}`} position={[x, 0.5, z]} material={safety}><boxGeometry args={[0.06, 1.0, 0.06]} /></mesh>))}
      {[-8, 8.5].map((x) => <mesh key={x} position={[x, -1.95, 0]} material={steelDark}><boxGeometry args={[0.25, 3.8, 0.25]} /></mesh>)}
    </group>
  );
}

export function Pipes() {
  return (
    <group>
      <Pipe pts={PIPES.influent} active={(t) => win(t, 0, 40)} tint="fluid" />
      <Pipe pts={PIPES.dosing} active={(t) => (P.mode === 'bromelain' ? win(t, 0, 60) : win(t, 0, 60) * 0.8)} tint="bromelain" />
      <Pipe pts={PIPES.transfer} active={(t) => win(t, 240, 270)} tint="fluid" />
      <Pipe pts={PIPES.siphon} active={(t) => win(t, 380, 930) * clamp(settleAt(t) * 4)} tint="clear" />
      <Pipe pts={PIPES.sludge} active={(t) => win(t, 780, 930)} tint="sludge" />
    </group>
  );
}

export function InfluentTank({ onStep }: { onStep: (n: number) => void }) {
  return (
    <group position={[-14, 0, 0]}>
      <GlassTank r={2.2} h={4.5}>
        <Liquid r={2.2} h={4.5} level={influentLevel} update={(m) => { m.color.copy(MILK); m.opacity = 0.25 + 0.7 * clamp(P.turb / 1000); }} />
      </GlassTank>
      <mesh position-y={5.15} material={steelDark}><boxGeometry args={[1.2, 0.5, 1.2]} /></mesh>
      <Hotspot position={[0, 6.2, 0]} n={1} label="Raw Effluent Tank" onStep={onStep} />
    </group>
  );
}

export function Extractor({ onStep, mode }: { onStep: (n: number) => void; mode: Mode }) {
  const drum = useRef<THREE.Mesh>(null);
  const rotor = useRef<THREE.Mesh>(null);
  useFrame((_, d) => {
    const k = clock.speedEff * Math.min(d, 0.05);
    if (drum.current) drum.current.rotation.y += k * 3;
    if (rotor.current) rotor.current.rotation.x += k * 18;
  });
  return (
    <group position={[-8, 0, -6]}>
      <mesh position-y={4.0} material={steel}><cylinderGeometry args={[1.5, 0.55, 1.6, 24, 1, true]} /></mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <mesh key={i} position={[x * 1.05, 3.3, z * 1.05]} rotation={[z * 0.15, 0, -x * 0.15]} material={steelDark}><boxGeometry args={[0.12, 3.2, 0.12]} /></mesh>)}
      <mesh position-y={2.85} material={steel}><cylinderGeometry args={[0.55, 0.55, 0.7, 24]} /></mesh>
      <mesh position-y={1.7} material={steel}><boxGeometry args={[2.2, 1.6, 1.8]} /></mesh>
      <mesh ref={rotor} position={[1.6, 1.7, 0]} rotation-z={Math.PI / 2} material={steelDark}><cylinderGeometry args={[0.4, 0.4, 0.9, 20]} /></mesh>
      <group position={[2.7, 1.1, 0]} rotation-z={Math.PI / 2}>
        <mesh ref={drum}><cylinderGeometry args={[0.7, 0.7, 1.6, 24, 6, true]} /><meshStandardMaterial color="#7b8794" wireframe /></mesh>
        <mesh><cylinderGeometry args={[0.45, 0.45, 1.5, 16]} /><meshStandardMaterial color="#e7b400" roughness={0.3} /></mesh>
      </group>
      <mesh position={[2.7, 0.4, 0]} material={steelDark}><boxGeometry args={[1.8, 0.2, 1.4]} /></mesh>
      <mesh position={[2.7, 0.55, 0]}><boxGeometry args={[1.6, 0.1, 1.2]} /><meshStandardMaterial color="#f2b705" emissive="#7a5600" emissiveIntensity={0.3} /></mesh>
      <PineappleFeed />
      <Html position={[0, 0.3, 2.2]} center zIndexRange={[5, 0]}>
        <div className="whitespace-nowrap rounded bg-slate-900/70 px-2 py-0.5 text-[11px] text-amber-200 backdrop-blur">
          {mode === 'bromelain' ? 'Pulper → rotary mesh filter → crude bromelain' : 'Bromelain unit on standby · alum dosing line active'}
        </div>
      </Html>
      <Hotspot position={[0, 6.0, 0]} n={2} label="Bromelain Extraction" onStep={onStep} />
    </group>
  );
}

export function Reactor({ onStep }: { onStep: (n: number) => void }) {
  const agit = useRef<THREE.Group>(null);
  useFrame(() => { if (agit.current) agit.current.rotation.y = clock.swirl * 0.9; });
  return (
    <group>
      <GlassTank r={2.2} h={4.5}>
        <Liquid r={2.2} h={4.5} level={reactorLevel} update={(m) => {
          m.color.copy(P.mode === 'alum' ? ALUMW : MILK);
          m.opacity = (0.2 + 0.7 * clamp(P.turb / 1000)) * (1 - 0.35 * flocAt(clock.t));
        }} />
        <ReactorParticles />
        <EnzymeDroplets />
      </GlassTank>
      <mesh position={[0, 5.0, 0]} material={steelDark}><boxGeometry args={[5, 0.16, 0.3]} /></mesh>
      <mesh position={[0, 5.5, 0]} material={steel}><boxGeometry args={[0.9, 0.8, 0.9]} /></mesh>
      <group ref={agit}>
        <mesh position-y={3.0} material={steel}><cylinderGeometry args={[0.07, 0.07, 4.2, 12]} /></mesh>
        {[1.0, 2.2].map((y) => (
          <group key={y} position-y={y}>
            <mesh material={steel}><boxGeometry args={[3.0, 0.08, 0.3]} /></mesh>
            <mesh rotation-y={Math.PI / 2} material={steel}><boxGeometry args={[2.2, 0.08, 0.3]} /></mesh>
          </group>
        ))}
      </group>
      <Hotspot position={[0, 7.0, 0]} n={3} label="Coagulation Reactor" onStep={onStep} />
    </group>
  );
}

export function Clarifier({ onStep }: { onStep: (n: number) => void }) {
  const rake = useRef<THREE.Group>(null);
  useFrame(() => { if (rake.current) rake.current.rotation.y = clock.rake * 6.28; });
  return (
    <group position={[10, 0, 0]}>
      <GlassTank r={4.2} h={3.0}>
        <Liquid r={4.2} h={3.0} level={clarLevel} update={(m) => {
          const ntu = ntuAt(clock.t), f = clamp(ntu / Math.max(P.turb, 1));
          m.color.copy(CLEAR).lerp(P.mode === 'alum' ? ALUMW : MILK, f);
          m.opacity = 0.12 + 0.78 * f;
        }} />
        <ClarifierParticles />
      </GlassTank>
      <mesh position-y={1.9} material={steel}><cylinderGeometry args={[0.18, 0.18, 3.0, 12]} /></mesh>
      <group ref={rake} position-y={0.55}>
        <mesh material={steel}><boxGeometry args={[7.6, 0.08, 0.18]} /></mesh>
        {[-3, -1.8, -0.6, 0.6, 1.8, 3].map((x) => <mesh key={x} position={[x, 0.1, 0]} material={steelDark}><boxGeometry args={[0.1, 0.22, 0.28]} /></mesh>)}
      </group>
      <mesh position-y={3.55} rotation-x={Math.PI / 2} material={steelDark}><torusGeometry args={[4.2, 0.12, 8, 64]} /></mesh>
      <Hotspot position={[0, 4.6, 0]} n={4} label="Gravity Clarifier" onStep={onStep} />
    </group>
  );
}

function NtuSensor() {
  const el = useRef<HTMLSpanElement>(null);
  const acc = useRef(0);
  useFrame((_, d) => {
    acc.current += d;
    if (acc.current > 0.15) { acc.current = 0; if (el.current) el.current.textContent = ntuAt(clock.t).toFixed(0); }
  });
  return (
    <Html position={[0, 3.9, 0]} center zIndexRange={[5, 0]}>
      <div className="whitespace-nowrap rounded-md border border-emerald-400/40 bg-slate-900/90 px-3 py-1.5 font-mono text-sm text-emerald-300 shadow-lg">
        TURBIDITY <span ref={el}>0</span> NTU
      </div>
    </Html>
  );
}

export function Outputs({ onStep, mode }: { onStep: (n: number) => void; mode: Mode }) {
  const pile = useRef<THREE.Mesh>(null);
  const pileMat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const l = compostLevel(clock.t);
    if (pile.current) { pile.current.scale.set(1.5, Math.max(0.0001, 0.55 * l), 1.5); pile.current.visible = l > 0.01; }
    pileMat.current?.color.set(P.mode === 'alum' ? '#40444c' : '#5a4630');
  });
  return (
    <group>
      <group position={[20, 0, 0]}>
        <GlassTank r={1.8} h={2.8}>
          <Liquid r={1.8} h={2.8} level={clearTankLevel} update={(m) => { m.color.copy(CLEAR); m.opacity = 0.35; }} />
        </GlassTank>
        <NtuSensor />
      </group>
      <group position={[20, 0, -4.5]}>
        <mesh position-y={1.2} material={steel}><cylinderGeometry args={[2.0, 1.3, 1.6, 32, 1, true]} /></mesh>
        <mesh position-y={0.45} material={steelDark}><cylinderGeometry args={[1.3, 1.3, 0.1, 32]} /></mesh>
        <mesh ref={pile} position-y={1.4}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial ref={pileMat} color="#5a4630" roughness={1} /></mesh>
        <Html position={[0, 3.1, 0]} center zIndexRange={[5, 0]}>
          <div className={`max-w-[190px] whitespace-normal rounded-md px-2.5 py-1.5 text-center text-[11px] font-semibold leading-tight shadow-lg ${mode === 'bromelain' ? 'bg-emerald-600 text-white' : 'bg-red-700 text-white'}`}>
            {mode === 'bromelain' ? '100% Safe Organic Agricultural Compost' : 'Toxic aluminium sludge — hazardous disposal'}
          </div>
        </Html>
      </group>
      <Hotspot position={[20, 5.4, -2]} n={5} label="Dual Output Recovery" onStep={onStep} />
    </group>
  );
}
