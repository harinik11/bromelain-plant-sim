'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import ControlHUD from '@/components/ControlHUD';
import { P, type Mode } from '@/lib/sim';

const Scene = dynamic(() => import('@/components/Scene'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center text-slate-700 text-sm">Loading plant…</div>
  ),
});

export default function Page() {
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [dose, setDose] = useState(10);
  const [turb, setTurb] = useState(850);
  const [mode, setMode] = useState<Mode>('bromelain');
  const [step, setStep] = useState(0);
  const [xray, setXray] = useState(false);

  useEffect(() => { Object.assign(P, { playing, speed, dose, turb, mode, step, xray }); }, [playing, speed, dose, turb, mode, step, xray]);
  const onStep = useCallback((n: number) => setStep(n), []);

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <Scene step={step} mode={mode} onStep={onStep} />
      <ControlHUD
        playing={playing} setPlaying={setPlaying} speed={speed} setSpeed={setSpeed}
        dose={dose} setDose={setDose} turb={turb} setTurb={setTurb}
        mode={mode} setMode={setMode} step={step} setStep={setStep} xray={xray} setXray={setXray}
      />
    </main>
  );
}
