'use client';
import { useEffect, useRef, type ElementRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr, CameraControls, Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { P, TIMESCALE, CYCLE, clock, mixAt, type Mode } from '@/lib/sim';
import { Catwalk, Clarifier, Extractor, Floor, InfluentTank, Outputs, Pipes, Reactor } from './IndustrialTanks';

type V3 = [number, number, number];
export const CAMERA_STEPS: { pos: V3; tgt: V3 }[] = [
  { pos: [6, 13, 34], tgt: [3, 2, 0] },
  { pos: [-21, 6, 11], tgt: [-14, 2.5, 0] },
  { pos: [-9, 7, 7], tgt: [-8, 2.5, -6] },
  { pos: [0, 6.5, 12], tgt: [0, 2.6, 0] },
  { pos: [10, 8.5, 14], tgt: [10, 1.5, 0] },
  { pos: [24, 6, 10], tgt: [19, 1.5, -1.5] },
];

/** Delta-time simulation clock: clamped delta + smoothed speed so speed changes/pauses never jump. */
function SimClock() {
  useFrame((_, delta) => {
    const d = Math.min(delta, 0.05);
    clock.speedEff += ((P.playing ? P.speed : 0) - clock.speedEff) * Math.min(1, d * 8);
    const dt = d * clock.speedEff * TIMESCALE;
    clock.t = (clock.t + dt) % CYCLE;
    clock.swirl += dt * mixAt(clock.t) * 0.5;
    clock.rake += dt * 0.01;
    clock.flow += d * clock.speedEff * 0.35;
  });
  return null;
}

function Rig({ step }: { step: number }) {
  const ref = useRef<ElementRef<typeof CameraControls>>(null);
  useEffect(() => {
    const s = CAMERA_STEPS[step] ?? CAMERA_STEPS[0];
    ref.current?.setLookAt(...s.pos, ...s.tgt, true);
  }, [step]);
  return <CameraControls ref={ref} makeDefault smoothTime={0.9} minDistance={4} maxDistance={70} maxPolarAngle={Math.PI / 2.05} />;
}

function Perf() {
  const regress = useThree((s) => s.performance.regress);
  return <PerformanceMonitor onDecline={regress} onChange={() => regress()} />;
}

export default function Scene({ step, mode, onStep }: { step: number; mode: Mode; onStep: (n: number) => void }) {
  return (
    <Canvas className="!absolute inset-0" dpr={[1, 2]} performance={{ min: 0.5 }} camera={{ position: CAMERA_STEPS[0].pos, fov: 40, near: 0.1, far: 300 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
      <color attach="background" args={['#cfe0ea']} />
      <fog attach="fog" args={['#cfe0ea', 60, 140]} />
      <hemisphereLight args={['#ffffff', '#9aa7b0', 0.9]} />
      <directionalLight position={[15, 25, 12]} intensity={1.6} color="#fff6e5" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 12, 12]} scale={[40, 10, 1]} />
        <Lightformer form="rect" intensity={2} position={[-14, 8, -10]} scale={[24, 6, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[16, 5, -12]} scale={[20, 5, 1]} />
      </Environment>
      <SimClock />
      <Rig step={step} />
      <Perf />
      <AdaptiveDpr pixelated={false} />
      <Floor />
      <Catwalk />
      <Pipes />
      <InfluentTank onStep={onStep} />
      <Extractor onStep={onStep} mode={mode} />
      <Reactor onStep={onStep} />
      <Clarifier onStep={onStep} />
      <Outputs onStep={onStep} mode={mode} />
    </Canvas>
  );
}
