"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import type { Calculator } from "@/lib/content-types";
import {
  KDIGO_STAGES,
  ckdEpi2021,
  cockcroftGault,
  creatinineFromMgDl,
  creatinineToMgDl,
  kdigoCategory,
  type CreatinineUnit,
  type Sex,
} from "@/lib/egfr";
import { BAND } from "./CalculatorView";
import { Stepper } from "./Stepper";
import { AiButton } from "./ai/AiTutor";
import { ctx } from "@/lib/ai/context";
import { useMounted } from "./useMounted";

const muted = "text-ink-500 dark:text-night-muted";

function fmt(n: number, d = 0) {
  if (!Number.isFinite(n)) return "–";
  return n.toFixed(d);
}

function getReturnTarget(): { href: string; label: string } | null {
  if (typeof window === "undefined") return null;
  const sp = new URLSearchParams(window.location.search);
  const from = sp.get("from")?.trim() ?? "";
  if (!from || !/^[a-z0-9-]+$/.test(from)) return null;
  const rawName = sp.get("drug")?.trim();
  const label = rawName ? rawName.slice(0, 64) : from.replace(/-/g, " ");
  return { href: `/antimicrobials/${from}`, label };
}

export function EgfrCalculator({ calc }: { calc: Calculator }) {
  const mounted = useMounted();
  const returnTo = useMemo(() => (mounted ? getReturnTarget() : null), [mounted]);

  const [sex, setSex] = useState<Sex>("male");
  const [age, setAge] = useState<number>(60);
  const [unit, setUnit] = useState<CreatinineUnit>("mg/dL");
  const [scr, setScr] = useState<number>(1.2);
  const [showCrCl, setShowCrCl] = useState<boolean>(false);
  const [weight, setWeight] = useState<number>(70);

  const switchUnit = (next: CreatinineUnit) => {
    if (next === unit) return;
    const mgDl = creatinineToMgDl(scr, unit);
    if (Number.isFinite(mgDl)) {
      const converted = creatinineFromMgDl(mgDl, next);
      setScr(next === "umol/L" ? Math.round(converted) : Math.round(converted * 100) / 100);
    }
    setUnit(next);
  };

  const scrMgDl = creatinineToMgDl(scr, unit);
  const egfr = ckdEpi2021({ scrMgDl, age, sex });
  const stage = kdigoCategory(egfr);
  const crcl = showCrCl ? cockcroftGault({ scrMgDl, age, sex, weightKg: weight }) : NaN;

  const crclBand = Number.isFinite(crcl)
    ? crcl < 15
      ? { label: "< 15 mL/min", severity: "critical" as const }
      : crcl < 30
        ? { label: "15–29 mL/min", severity: "severe" as const }
        : crcl < 60
          ? { label: "30–59 mL/min", severity: "moderate" as const }
          : { label: "≥ 60 mL/min", severity: "normal" as const }
    : undefined;

  const aiContextText = () => {
    const lines = [
      `Calculator: ${calc.name}`,
      "Equation: CKD-EPI 2021 creatinine (race-free)",
      `Inputs: Sex = ${sex}, Age = ${age} years, Serum creatinine = ${scr} ${unit === "umol/L" ? "µmol/L" : "mg/dL"} (${fmt(scrMgDl, 2)} mg/dL)`,
      `Result: eGFR = ${fmt(egfr, 0)} mL/min/1.73 m²`,
      stage ? `KDIGO category: ${stage.fullLabel}` : null,
      showCrCl ? `Optional Cockcroft-Gault CrCl (weight ${weight} kg): ${fmt(crcl, 0)} mL/min` : null,
      "ICU caveats: Assumes steady-state creatinine; unreliable in AKI, rapidly fluctuating creatinine, extremes of muscle mass, or RRT/CRRT.",
    ];
    return lines.filter(Boolean).join("\n");
  };

  return (
    <div className="space-y-5">
      {returnTo ? (
        <Link
          href={returnTo.href}
          className="glass-chip inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold text-brand-700 dark:text-glow-teal hover:opacity-90 transition-opacity"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>Back to {returnTo.label}</span>
        </Link>
      ) : null}

      <p className={`text-[14px] ${muted} px-1 leading-relaxed`}>{calc.description}</p>

      <div>
        <p className="text-[13px] font-semibold px-1 mb-1.5">Sex</p>
        <div className="seg grid grid-cols-2 gap-1 p-1 rounded-full" role="radiogroup" aria-label="Sex">
          {(
            [
              ["male", "Male"],
              ["female", "Female"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={sex === v}
              onClick={() => setSex(v)}
              className={`py-2.5 rounded-full text-[13.5px] font-semibold ${sex === v ? "tab-active text-brand-700 dark:text-glow-teal" : muted}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Stepper id="in-age" label="Age" unit="years" value={age} onChange={setAge} step={1} min={18} max={120} />

      <div>
        <div className="flex items-center justify-between gap-2 px-1 mb-1.5">
          <label htmlFor="in-scr" className="text-[13px] font-semibold">
            Serum creatinine
          </label>
          <div className="seg inline-grid grid-cols-2 gap-0.5 p-0.5 rounded-full" role="radiogroup" aria-label="Serum creatinine unit">
            {(
              [
                ["mg/dL", "mg/dL"],
                ["umol/L", "µmol/L"],
              ] as const
            ).map(([u, label]) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                onClick={() => switchUnit(u)}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold ${unit === u ? "tab-active text-brand-700 dark:text-glow-teal" : muted}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <Stepper
          id="in-scr"
          label=""
          unit={unit === "umol/L" ? "µmol/L" : "mg/dL"}
          value={scr}
          onChange={setScr}
          step={unit === "umol/L" ? 5 : 0.1}
          min={unit === "umol/L" ? 10 : 0.1}
          max={unit === "umol/L" ? 2650 : 30}
          hint={unit === "umol/L" ? `≈ ${fmt(scrMgDl, 2)} mg/dL (÷ 88.4)` : `≈ ${fmt(creatinineFromMgDl(scrMgDl, "umol/L"), 0)} µmol/L`}
        />
      </div>

      <motion.div layout className="glass-hero blur-glass rounded-[26px] p-4 flex items-center gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[.12em] text-white/70 font-semibold">eGFR (CKD-EPI 2021)</p>
          <p className="leading-none mt-1">
            <span className="font-mono font-semibold text-[40px] tnum">{fmt(egfr, 0)}</span>
            <span className="text-white/75 text-[14px] font-semibold"> mL/min/1.73 m²</span>
          </p>
        </div>
        {stage ? (
          <div className="flex-1 border-l border-white/20 pl-4 min-w-0">
            <p className="font-mono text-[13px] font-semibold text-white/85">KDIGO {stage.code}</p>
            <p
              className="mt-1.5 inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold leading-snug"
              style={{ background: BAND[stage.severity]?.bg, color: BAND[stage.severity]?.fg }}
            >
              {stage.label}
            </p>
          </div>
        ) : null}
      </motion.div>

      <div className="space-y-3">
        <button
          type="button"
          role="switch"
          aria-checked={showCrCl}
          onClick={() => setShowCrCl((v) => !v)}
          className={`w-full text-left glass rounded-[20px] px-4 py-3.5 flex items-center gap-3 ${showCrCl ? "ring-2 ring-brand-500/60 dark:ring-glow-teal/50" : ""}`}
        >
          <span className="flex-1 min-w-0">
            <span className="block text-[14.5px] font-semibold leading-snug">Also calculate Cockcroft-Gault CrCl</span>
            <span className={`block text-[12.5px] ${muted} mt-0.5`}>Add weight (kg) for antibiotic renal dosing cut-offs (mL/min)</span>
          </span>
          <span className={`w-11 h-7 rounded-full p-0.5 transition-colors shrink-0 ${showCrCl ? "bg-brand-600 dark:bg-glow-teal" : "bg-ink-300/70 dark:bg-white/15"}`}>
            <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${showCrCl ? "translate-x-4" : ""}`} />
          </span>
        </button>

        {showCrCl ? (
          <div className="space-y-3">
            <Stepper
              id="in-weight"
              label="Weight"
              unit="kg"
              value={weight}
              onChange={setWeight}
              step={1}
              min={20}
              max={250}
              hint="Use actual weight if below IBW; consider adjusted body weight in obesity."
            />
            <div className="glass-strong rounded-[22px] p-4 flex items-center gap-4">
              <div>
                <p className={`text-[11px] uppercase tracking-[.1em] font-semibold ${muted}`}>CrCl (Cockcroft-Gault)</p>
                <p className="leading-none mt-1">
                  <span className="font-mono font-semibold text-[30px] tnum text-brand-700 dark:text-glow-teal">{fmt(crcl, 0)}</span>
                  <span className={`text-[14px] font-semibold ${muted}`}> mL/min</span>
                </p>
              </div>
              {crclBand ? (
                <div className="flex-1 border-l border-ink-200/70 dark:border-white/10 pl-4 min-w-0">
                  <span
                    className="inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold leading-snug"
                    style={{ background: BAND[crclBand.severity]?.bg, color: BAND[crclBand.severity]?.fg }}
                  >
                    {crclBand.label}
                  </span>
                  <p className={`text-[12px] ${muted} mt-1 leading-snug`}>Unadjusted for BSA; widely used in drug labels.</p>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex justify-end -mt-1">
        <AiButton getContext={() => ctx("calculator", calc.name, aiContextText())} label="Explain this result" testId="ai-calculator" />
      </div>

      <section className="glass-strong rounded-[22px] overflow-hidden">
        <div className="px-4 py-3 border-b border-ink-200/70 dark:border-white/10">
          <h2 className="display text-[15px] font-semibold">KDIGO GFR categories</h2>
        </div>
        {KDIGO_STAGES.map((s, k) => (
          <div
            key={s.code}
            className={`px-4 py-2.5 flex items-center gap-3 text-[13.5px] ${k ? "border-t border-ink-200/70 dark:border-white/10" : ""} ${stage?.code === s.code ? "bg-brand-50/80 dark:bg-glow-teal/10 font-semibold" : ""}`}
          >
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: BAND[s.severity]?.bg }} />
            <span className="font-mono text-[13px] w-9 shrink-0">{s.code}</span>
            <span className="font-mono text-[13px] w-14 shrink-0 tnum">{s.range}</span>
            <span className="flex-1 min-w-0">{s.label}</span>
          </div>
        ))}
      </section>

      <div className="glass rounded-[22px] p-4 flex gap-3 border-l-4 border-l-warn-bright">
        <TriangleAlert className="w-5 h-5 shrink-0 mt-0.5 text-warn dark:text-warn-bright" aria-hidden="true" />
        <div className="text-[13px] leading-relaxed space-y-1">
          <p className="font-semibold text-[13.5px]">ICU clinical caveats</p>
          <p className={muted}>
            CKD-EPI assumes steady-state serum creatinine. It is unreliable in <strong className="text-ink-900 dark:text-night-text">acute kidney injury (AKI)</strong>, rapidly rising or falling creatinine, extremes of muscle mass (sarcopenia, amputation, cirrhosis), pregnancy, or patients on <strong className="text-ink-900 dark:text-night-text">RRT / CRRT</strong>. For antimicrobial dosing in unstable AKI, correlate with urine output, trend creatinine, and use TDM where available.
          </p>
        </div>
      </div>

      <div className="glass rounded-[20px] px-4 py-3.5 text-[13px] leading-relaxed space-y-1.5">
        <p className={muted}>Formula (CKD-EPI 2021, race-free)</p>
        <p className="font-mono text-[12.5px] break-words">
          142 × min(Scr/κ, 1)^α × max(Scr/κ, 1)^−1.200 × 0.9938^Age {sex === "female" ? "× 1.012" : ""}
        </p>
        <p className={`text-[12px] ${muted}`}>
          Female: κ = 0.7, α = −0.241, × 1.012 · Male: κ = 0.9, α = −0.302
          {showCrCl ? " · Cockcroft-Gault CrCl = (140 − Age) × Weight ÷ (72 × Scr) [× 0.85 if female]" : ""}
        </p>
      </div>
    </div>
  );
}
