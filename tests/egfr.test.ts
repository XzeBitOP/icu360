import { describe, expect, it } from "vitest";
import {
  UMOL_PER_MG_DL,
  ckdEpi2021,
  cockcroftGault,
  creatinineFromMgDl,
  creatinineToMgDl,
  kdigoCategory,
  needsEgfrCorrelation,
} from "../src/lib/egfr";

describe("CKD-EPI 2021 eGFR", () => {
  it("matches reference values for males below and above kappa (0.9 mg/dL)", () => {
    // Male, 60y, Scr 0.7 mg/dL (< 0.9)
    expect(ckdEpi2021({ scrMgDl: 0.7, age: 60, sex: "male" })).toBeCloseTo(105.48, 2);
    // Male, 60y, Scr 0.9 mg/dL (= 0.9)
    expect(ckdEpi2021({ scrMgDl: 0.9, age: 60, sex: "male" })).toBeCloseTo(97.78, 2);
    // Male, 60y, Scr 1.2 mg/dL (> 0.9)
    expect(ckdEpi2021({ scrMgDl: 1.2, age: 60, sex: "male" })).toBeCloseTo(69.23, 2);
    // Male, 70y, Scr 2.5 mg/dL
    expect(ckdEpi2021({ scrMgDl: 2.5, age: 70, sex: "male" })).toBeCloseTo(26.96, 2);
  });

  it("matches reference values for females below and above kappa (0.7 mg/dL)", () => {
    // Female, 50y, Scr 0.6 mg/dL (< 0.7)
    expect(ckdEpi2021({ scrMgDl: 0.6, age: 50, sex: "female" })).toBeCloseTo(109.28, 2);
    // Female, 50y, Scr 0.7 mg/dL (= 0.7)
    expect(ckdEpi2021({ scrMgDl: 0.7, age: 50, sex: "female" })).toBeCloseTo(105.30, 2);
    // Female, 50y, Scr 1.5 mg/dL (> 0.7)
    expect(ckdEpi2021({ scrMgDl: 1.5, age: 50, sex: "female" })).toBeCloseTo(42.19, 2);
    // Female, 65y, Scr 4.0 mg/dL
    expect(ckdEpi2021({ scrMgDl: 4.0, age: 65, sex: "female" })).toBeCloseTo(11.85, 2);
  });

  it("converts serum creatinine accurately between mg/dL and umol/L", () => {
    expect(creatinineToMgDl(88.4, "umol/L")).toBeCloseTo(1.0, 5);
    expect(creatinineFromMgDl(1.2, "umol/L")).toBeCloseTo(1.2 * UMOL_PER_MG_DL, 5);
    const fromUmol = ckdEpi2021({ scrMgDl: creatinineToMgDl(106.08, "umol/L"), age: 60, sex: "male" });
    const fromMgDl = ckdEpi2021({ scrMgDl: 1.2, age: 60, sex: "male" });
    expect(fromUmol).toBeCloseTo(fromMgDl, 5);
  });

  it("returns NaN for invalid inputs", () => {
    expect(ckdEpi2021({ scrMgDl: 0, age: 60, sex: "male" })).toBeNaN();
    expect(ckdEpi2021({ scrMgDl: -1, age: 60, sex: "female" })).toBeNaN();
    expect(ckdEpi2021({ scrMgDl: 1.0, age: 0, sex: "male" })).toBeNaN();
  });
});

describe("KDIGO GFR categories", () => {
  it("classifies G1 through G5 accurately", () => {
    expect(kdigoCategory(95)?.code).toBe("G1");
    expect(kdigoCategory(90)?.code).toBe("G1");
    expect(kdigoCategory(75)?.code).toBe("G2");
    expect(kdigoCategory(60)?.code).toBe("G2");
    expect(kdigoCategory(52)?.code).toBe("G3a");
    expect(kdigoCategory(45)?.code).toBe("G3a");
    expect(kdigoCategory(37)?.code).toBe("G3b");
    expect(kdigoCategory(30)?.code).toBe("G3b");
    expect(kdigoCategory(22)?.code).toBe("G4");
    expect(kdigoCategory(15)?.code).toBe("G4");
    expect(kdigoCategory(14)?.code).toBe("G5");
  });
});

describe("Cockcroft-Gault CrCl", () => {
  it("computes male and female CrCl accurately", () => {
    expect(cockcroftGault({ scrMgDl: 1.2, age: 60, sex: "male", weightKg: 70 })).toBeCloseTo(64.81, 2);
    expect(cockcroftGault({ scrMgDl: 1.2, age: 60, sex: "female", weightKg: 70 })).toBeCloseTo(55.09, 2);
  });
});

describe("needsEgfrCorrelation", () => {
  it("flags renal-adjusted drugs and ignores plain no-adjustment entries", () => {
    expect(needsEgfrCorrelation("CrCl 20–40: 2.25 g q6h; <20: 2.25 g q8h")).toBe(true);
    expect(needsEgfrCorrelation("eGFR 30–49: 2 g q8h; 15–29: 2 g q12h")).toBe(true);
    expect(needsEgfrCorrelation("No adjustment (metabolites accumulate in ESRD; dose after HD)")).toBe(true);
    expect(needsEgfrCorrelation("No adjustment")).toBe(false);
    expect(needsEgfrCorrelation("Usually no adjustment")).toBe(false);
    expect(needsEgfrCorrelation("—")).toBe(false);
    expect(needsEgfrCorrelation("Not applicable")).toBe(false);
    expect(needsEgfrCorrelation(null)).toBe(false);
  });
});
