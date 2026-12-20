export type Sex = "male" | "female";
export type CreatinineUnit = "mg/dL" | "umol/L";
export type KdigoSeverity = "normal" | "mild" | "moderate" | "severe" | "critical";

export const UMOL_PER_MG_DL = 88.4;

export interface KdigoStage {
  code: "G1" | "G2" | "G3a" | "G3b" | "G4" | "G5";
  range: string;
  label: string;
  fullLabel: string;
  severity: KdigoSeverity;
  min?: number;
  max?: number;
}

export const KDIGO_STAGES: readonly KdigoStage[] = [
  { code: "G1", range: "≥ 90", label: "Normal or high", fullLabel: "G1 · Normal or high (≥ 90)", severity: "normal", min: 90 },
  { code: "G2", range: "60–89", label: "Mildly decreased", fullLabel: "G2 · Mildly decreased (60–89)", severity: "mild", min: 60, max: 90 },
  { code: "G3a", range: "45–59", label: "Mildly to moderately decreased", fullLabel: "G3a · Mildly to moderately decreased (45–59)", severity: "moderate", min: 45, max: 60 },
  { code: "G3b", range: "30–44", label: "Moderately to severely decreased", fullLabel: "G3b · Moderately to severely decreased (30–44)", severity: "moderate", min: 30, max: 45 },
  { code: "G4", range: "15–29", label: "Severely decreased", fullLabel: "G4 · Severely decreased (15–29)", severity: "severe", min: 15, max: 30 },
  { code: "G5", range: "< 15", label: "Kidney failure", fullLabel: "G5 · Kidney failure (< 15)", severity: "critical", max: 15 },
];

export function creatinineToMgDl(value: number, unit: CreatinineUnit): number {
  if (!Number.isFinite(value) || value <= 0) return NaN;
  return unit === "umol/L" ? value / UMOL_PER_MG_DL : value;
}

export function creatinineFromMgDl(mgDl: number, unit: CreatinineUnit): number {
  if (!Number.isFinite(mgDl) || mgDl <= 0) return NaN;
  return unit === "umol/L" ? mgDl * UMOL_PER_MG_DL : mgDl;
}

/**
 * CKD-EPI 2021 creatinine equation (race-free), in mL/min/1.73 m².
 * Female: κ = 0.7, α = -0.241, multiplier = 1.012
 * Male:   κ = 0.9, α = -0.302, multiplier = 1.0
 */
export function ckdEpi2021({ scrMgDl, age, sex }: { scrMgDl: number; age: number; sex: Sex }): number {
  if (!Number.isFinite(scrMgDl) || !Number.isFinite(age) || scrMgDl <= 0 || age <= 0) return NaN;
  const kappa = sex === "female" ? 0.7 : 0.9;
  const alpha = sex === "female" ? -0.241 : -0.302;
  const mult = sex === "female" ? 1.012 : 1.0;
  const ratio = scrMgDl / kappa;
  return 142 * Math.pow(Math.min(ratio, 1), alpha) * Math.pow(Math.max(ratio, 1), -1.2) * Math.pow(0.9938, age) * mult;
}

/**
 * Cockcroft-Gault creatinine clearance (mL/min), commonly used for antibiotic renal dosing.
 */
export function cockcroftGault({ scrMgDl, age, sex, weightKg }: { scrMgDl: number; age: number; sex: Sex; weightKg: number }): number {
  if (!Number.isFinite(scrMgDl) || !Number.isFinite(age) || !Number.isFinite(weightKg)) return NaN;
  if (scrMgDl <= 0 || age <= 0 || age >= 140 || weightKg <= 0) return NaN;
  const sexFactor = sex === "female" ? 0.85 : 1.0;
  return (((140 - age) * weightKg) / (72 * scrMgDl)) * sexFactor;
}

export function kdigoCategory(egfr: number): KdigoStage | undefined {
  if (!Number.isFinite(egfr)) return undefined;
  const rounded = Math.round(egfr);
  return KDIGO_STAGES.find((s) => (s.min === undefined || rounded >= s.min) && (s.max === undefined || rounded < s.max));
}

/**
 * True when an antimicrobial's renal adjustment field requires checking renal function (eGFR / CrCl)
 * or carries a renal-impairment dosing/safety precaution.
 */
export function needsEgfrCorrelation(renal: string | null | undefined): boolean {
  const r = (renal ?? "").trim();
  if (!r || r === "—" || /^(not applicable|n\/a|not specified|none)$/i.test(r)) return false;
  if (
    /^(usually\s+)?no\s+(renal\s+)?(dose\s+)?adjustment\b/i.test(r) &&
    !/crcl|egfr|gfr|ml\/min|hd|crrt|esrd|dialysis|avoid|caution|severe/i.test(r)
  ) {
    return false;
  }
  return true;
}
