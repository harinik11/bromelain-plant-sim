'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FlaskConical, Leaf, Microscope, Pause, Play, X } from 'lucide-react';
import { CYCLE, clock, fmtTime, ntuAt, phaseAt, type Mode } from '@/lib/sim';

interface Props {
  playing: boolean; setPlaying: (v: boolean) => void;
  speed: number; setSpeed: (v: number) => void;
  dose: number; setDose: (v: number) => void;
  turb: number; setTurb: (v: number) => void;
  mode: Mode; setMode: (m: Mode) => void;
  step: number; setStep: (n: number) => void;
  xray: boolean; setXray: (v: boolean) => void;
}

const SPEEDS = [0.5, 1, 2, 5];
const TOUR = [
  { t: 'Plant overview', b: 'Left-to-right pipeline: raw effluent → bromelain dosing → coagulation reactor → gravity clarifier → dual recovery (clean water + compost).' },
  { t: 'Stage 1 · Raw dairy effluent', b: 'Opaque, milky wastewater (turbidity > 850 NTU) carrying suspended casein proteins and fats. Typically 2–6 L of effluent per L of milk processed, with high BOD/COD.' },
  { t: 'Stage 2 · Pineapple waste → crude bromelain', b: 'Discarded peels and cores are crushed in a high-shear pulper and passed through a fine rotary mesh filter. The golden crude bromelain filtrate is dosed into the reactor.' },
  { t: 'Stage 3 · Coagulation & flocculation', b: 'Phase A (1 min rapid mix): 10% v/v crude bromelain binds casein micelles and neutralises surface charge. Phase B (slow mix): particles clump into heavy white protein flocs.' },
  { t: 'Stage 4 · Gravity clarifier', b: 'Over a simulated 10–15 minute window the heavy curds sink to the bottom while the upper water clears from milky white to > 90% clarity. A slow scraper rake gathers the curd.' },
  { t: 'Stage 5 · Dual output recovery', b: 'Top siphon: clear water to a reuse tank with a live turbidity sensor. Bottom valve: protein-rich curd to a composting hopper — no toxic alum sludge.' },
];

function useTele() {
  const [s, set] = useState({ t: 0, ntu: 850 });
  useEffect(() => { const id = setInterval(() => set({ t: clock.t, ntu: ntuAt(clock.t) }), 150); return () => clearInterval(id); }, []);
  return s;
}

const glassCls = 'pointer-events-auto rounded-2xl border border-white/15 bg-slate-900/55 text-slate-100 shadow-xl backdrop-blur-md';

function Xray({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState(0);
  useEffect(() => { const id = setInterval(() => setS((v) => (v + 1) % 3), 3300); return () => clearInterval(id); }, []);
  const caps = [
    'Casein micelles carry a negative surface charge — they repel each other and stay suspended (milky).',
    'Bromelain cleaves the κ-casein surface bonds, removing the electrostatic repulsion barrier.',
    'Destabilised micelles aggregate into heavy protein flocs that settle by gravity.',
  ];
  const gap = s === 2 ? 28 : 100;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} className={`${glassCls} absolute bottom-28 right-4 w-[340px] p-3`}>
      <div className="mb-1 flex items-center justify-between text-xs font-semibold text-amber-300"><span className="flex items-center gap-1.5"><Microscope size={14} /> Micro-view · enzyme action</span><button onClick={onClose} aria-label="Close"><X size={14} /></button></div>
      <svg viewBox="0 0 300 150" className="w-full rounded-lg bg-slate-950/70">
        {[0, 1].map((i) => {
          const cx = 150 + (i ? gap / 2 : -gap / 2);
          return (
            <g key={i}>
              <motion.circle animate={{ cx, r: s === 2 ? 40 : 34 }} cy={75} fill="#f6f1e4" fillOpacity={0.92} transition={{ duration: 1.2 }} />
              {Array.from({ length: 10 }).map((_, k) => {
                const a = (k / 10) * Math.PI * 2;
                return <motion.text key={k} animate={{ x: cx + Math.cos(a) * 44 - 4, opacity: s === 0 ? 1 : 0.1 }} y={75 + Math.sin(a) * 44 + 4} fontSize="12" fill="#f87171" transition={{ duration: 1 }}>−</motion.text>;
              })}
            </g>
          );
        })}
        {s === 1 && [0, 1, 2, 3].map((k) => (
          <motion.g key={k} initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: k * 0.15, duration: 0.8 }}>
            <circle cx={95 + k * 36} cy={k % 2 ? 40 : 110} r={7} fill="#f2b705" />
            <text x={91 + k * 36} y={k % 2 ? 24 : 132} fontSize="12">✂</text>
          </motion.g>
        ))}
        <text x="8" y="14" fontSize="9" fill="#fbbf24">● bromelain</text>
        <text x="8" y="26" fontSize="9" fill="#f87171">− surface charge</text>
      </svg>
      <p className="mt-2 min-h-[48px] text-[12px] leading-snug text-slate-200">{caps[s]}</p>
    </motion.div>
  );
}

export default function ControlHUD(p: Props) {
  const { t, ntu } = useTele();
  const clarity = Math.max(0, Math.min(100, (1 - ntu / Math.max(p.turb, 1)) * 100));
  const seg = [{ n: 'Rapid', w: 60, c: 'bg-amber-400' }, { n: 'Floc', w: 180, c: 'bg-orange-300' }, { n: '', w: 30, c: 'bg-slate-400' }, { n: 'Sedimentation', w: 630, c: 'bg-sky-400' }, { n: 'Out', w: 60, c: 'bg-emerald-400' }];
  const alum = p.mode === 'alum';
  const card = TOUR[p.step];

  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      {/* Brand */}
      <div className={`${glassCls} absolute left-4 top-4 max-w-[320px] px-4 py-3`}>
        <div className="flex items-center gap-2 text-sm font-semibold"><Leaf size={16} className="text-emerald-400" /> Bromelain Bioremediation Plant</div>
        <div className="text-[11px] text-slate-300">Dairy wastewater · pineapple crude bromelain · interactive simulation</div>
      </div>

      {/* Sandbox */}
      <div className={`${glassCls} absolute left-4 top-24 hidden w-[280px] space-y-3 p-4 md:block`}>
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-300">Plant sandbox</div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1 text-xs font-medium">
          <button onClick={() => p.setMode('bromelain')} className={`flex items-center justify-center gap-1 rounded-lg py-1.5 ${!alum ? 'bg-emerald-600 text-white' : 'text-slate-300'}`}><Leaf size={12} /> Green Bromelain</button>
          <button onClick={() => p.setMode('alum')} className={`flex items-center justify-center gap-1 rounded-lg py-1.5 ${alum ? 'bg-red-700 text-white' : 'text-slate-300'}`}><FlaskConical size={12} /> Chemical Alum</button>
        </div>
        <label className="block text-xs">
          <div className="mb-1 flex justify-between"><span>Bromelain dosage</span><span className="font-mono text-amber-300">{alum ? 'n/a (alum)' : `${p.dose.toFixed(1)}% v/v`}</span></div>
          <input type="range" min={0} max={15} step={0.5} value={p.dose} disabled={alum} onChange={(e) => p.setDose(+e.target.value)} className="w-full disabled:opacity-40" />
          <div className="relative h-3 text-[10px] text-emerald-300"><span className="absolute -translate-x-1/2" style={{ left: '66.7%' }}>▲ optimal 10%</span></div>
        </label>
        <label className="block text-xs">
          <div className="mb-1 flex justify-between"><span>Influent turbidity</span><span className="font-mono text-amber-300">{p.turb} NTU</span></div>
          <input type="range" min={200} max={1200} step={25} value={p.turb} onChange={(e) => p.setTurb(+e.target.value)} className="w-full" />
          <div className="flex justify-between text-[10px] text-slate-400"><span>light load</span><span>heavy load</span></div>
        </label>
      </div>

      {/* Telemetry + comparison */}
      <div className={`${glassCls} absolute right-4 top-4 hidden w-[290px] p-4 md:block`}>
        <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-300"><span>Live telemetry</span><span className="font-mono text-slate-100">T+ {fmtTime(t)}</span></div>
        <div className="mb-2 text-xs text-amber-200">{phaseAt(t)}</div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-black/30 p-2"><div className="text-slate-400">Influent</div><div className="font-mono text-lg">{p.turb}<span className="text-[10px]"> NTU</span></div></div>
          <div className="rounded-lg bg-black/30 p-2"><div className="text-slate-400">Treated</div><div className="font-mono text-lg text-emerald-300">{ntu.toFixed(0)}<span className="text-[10px]"> NTU</span></div></div>
        </div>
        <div className="mt-2 text-xs"><div className="mb-1 flex justify-between"><span>Turbidity removed</span><span className="font-mono">{clarity.toFixed(0)}%</span></div><div className="h-1.5 rounded bg-white/15"><div className="h-full rounded bg-emerald-400 transition-[width]" style={{ width: `${clarity}%` }} /></div></div>
        <table className="mt-3 w-full text-[11px]">
          <thead><tr className="text-slate-400"><th className="text-left font-medium"></th><th className={`px-1 text-left ${!alum ? 'text-emerald-300' : ''}`}>Bromelain</th><th className={`px-1 text-left ${alum ? 'text-red-300' : ''}`}>Alum</th></tr></thead>
          <tbody className="align-top">
            <tr><td className="py-1 text-slate-400">Sludge</td><td className="px-1">Organic compost, zero toxic residue</td><td className="px-1">Toxic aluminium sludge</td></tr>
            <tr><td className="py-1 text-slate-400">Disposal</td><td className="px-1">Reused as compost</td><td className="px-1">High disposal cost</td></tr>
            <tr><td className="py-1 text-slate-400">Model</td><td className="px-1">Circular bioeconomy</td><td className="px-1">Linear chemical</td></tr>
          </tbody>
        </table>
      </div>

      {/* Guided tour card */}
      <AnimatePresence mode="wait">
        <motion.div key={p.step} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className={`${glassCls} absolute bottom-28 left-4 w-[min(360px,calc(100vw-2rem))] p-4`}>
          <div className="text-sm font-semibold text-emerald-300">{card.t}</div>
          <p className="mt-1 text-[12.5px] leading-snug text-slate-200">{card.b}</p>
          {p.step === 3 && (
            <button onClick={() => p.setXray(!p.xray)} className="mt-3 flex items-center gap-1.5 rounded-lg bg-amber-500/90 px-3 py-1.5 text-xs font-semibold text-slate-900"><Microscope size={14} /> {p.xray ? 'Close' : 'Open'} micro-view X-ray</button>
          )}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>{p.xray && <Xray onClose={() => p.setXray(false)} />}</AnimatePresence>

      {/* Bottom bar */}
      <div className={`${glassCls} absolute bottom-4 left-1/2 w-[min(860px,calc(100vw-2rem))] -translate-x-1/2 p-3`}>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => p.setPlaying(!p.playing)} className="grid h-9 w-9 place-items-center rounded-full bg-emerald-600 text-white" aria-label={p.playing ? 'Pause' : 'Play'}>{p.playing ? <Pause size={16} /> : <Play size={16} />}</button>
          <div className="flex gap-1">
            {SPEEDS.map((s) => <button key={s} onClick={() => p.setSpeed(s)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${p.speed === s ? 'bg-white text-slate-900' : 'bg-white/10 text-slate-200'}`}>{s}x{s === 5 ? ' ⏩' : ''}</button>)}
          </div>
          <div className="ml-auto flex flex-wrap gap-1">
            <button onClick={() => p.setStep(0)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${p.step === 0 ? 'bg-emerald-500 text-white' : 'bg-white/10'}`}>Overview</button>
            {[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => p.setStep(n)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${p.step === n ? 'bg-emerald-500 text-white' : 'bg-white/10'}`}>Step {n}</button>)}
          </div>
        </div>
        <div className="relative mt-3 cursor-pointer" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); clock.t = ((e.clientX - r.left) / r.width) * CYCLE; }}>
          <div className="flex h-2 overflow-hidden rounded-full">{seg.map((s, i) => <div key={i} className={s.c} style={{ width: `${(s.w / CYCLE) * 100}%`, opacity: 0.7 }} />)}</div>
          <div className="absolute -top-1 h-4 w-1 rounded bg-white shadow" style={{ left: `${(t / CYCLE) * 100}%` }} />
          <div className="mt-1 flex text-[10px] text-slate-400">{seg.map((s, i) => <div key={i} style={{ width: `${(s.w / CYCLE) * 100}%` }} className="truncate">{s.n}</div>)}</div>
        </div>
      </div>
    </div>
  );
}
