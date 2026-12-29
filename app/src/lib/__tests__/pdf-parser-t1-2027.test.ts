import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseDutyPdf } from "../pdf-parser";

// PDF oficial T1-2027: 14 páginas, todas imagen (sin capa de texto), con las
// líneas "Día (" y "Noche (" sobre bandas de color. Lo esperado está
// transcrito a mano del documento, no generado por el extractor.
const PHARMACIES: Record<string, [string, string]> = {
  A: ["955942116", "Marchenilla, 37"],
  B: ["955748818", "Avda. Vereda San Agustín, 36"],
  C: ["955943137", "Ancha, 59"],
  D: ["955746069", "Alcalde Retamiro, esq. Ronquera,s/n."],
  E: ["955942032", "Daoiz, 8"],
  F: ["955942079", "Cervantes, 17"],
  G: ["955744599", "Benajete, 53"],
  H: ["955744800", "Paseo de las Adelfas, s/n. (El Prior, frente al Colegio)"],
  // El Viso del Alcor (guardias de noche fuera del municipio)
  m: ["955945019", "La Muela n. 20, junto a la Recovera"],
  c: ["955740331", "Manuel Jiménez Leon,81, (c/del Cementerio)"],
  f: ["955946255", "Fray Bartolomé de las Casas, 54, frente al instituto Blas Infante"],
  k: ["955740779", "Corredera, 319, carrt.arriba dirección Carmona"],
  a: ["955945227", "Corredera, 51, frente Plaza de Abastos"],
  s: ["955945476", "Calderon de la Barca, 2. junto Centro Salud"],
  r: ["955945031", "Rosario, 60, paralela c/Corredera cerca Ayunt"],
};

// Una semana por línea (lunes a domingo); cada par es día + noche.
const WEEKS = [
  "AA Bm CC Dc EE Fm FF", // 28-dic-2026
  "Gf HH Fk BB Ca AA As", // 04-ene-2027
  "DD Er AA Hs FF Gr GG",
  "Bm CC Gc EE Af DD Da",
  "HH Fk DD Ca GG Bk BB",
  "Er AA Bs FF Dm HH Hf", // 01-feb
  "EE Dc BB Ff HH Cc CC",
  "Ak GG Ca DD Br EE Em",
  "FF Hs EE Gm CC As AA",
  "Dc BB Af HH Ek FF Fr", // 01-mar
  "GG Ca FF Br AA Da DD",
  "Hs EE Dm CC Fc GG Gk",
  "BB Af GG Ek DD Hf HH",
  "Ca FF Hr AA Gs BB Bc", // 29-mar
];

function expectedShifts() {
  const days = WEEKS.flatMap((w) => w.split(" "));
  return days.flatMap((pair, i) => {
    const date = new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10);
    return [...pair].map((code, j) => {
      const [phone, address] = PHARMACIES[code];
      const municipality = code === code.toUpperCase() ? "Mairena del Alcor" : "El Viso del Alcor";
      return `${date} ${j === 0 ? "day" : "night"} ${municipality} ${phone} ${address}`;
    });
  });
}

describe("parseDutyPdf — T1 2027 (PDF íntegramente en imagen)", () => {
  const buffer = readFileSync(
    path.join(__dirname, "..", "..", "..", "prisma", "seed-data", "mairenadelalcor-2027-T1.pdf")
  );

  it(
    "coincide turno a turno con el documento oficial (98 días x día/noche)",
    async () => {
      const result = await parseDutyPdf(buffer);

      expect(result.errors).toEqual([]);
      expect(result.pages.flatMap((p) => p.warnings)).toEqual([]);
      expect(result.periodStart).toBe("2026-12-28");
      expect(result.periodEnd).toBe("2027-04-04");
      expect(
        result.shifts.map(
          (s) => `${s.date} ${s.shiftType} ${s.municipality} ${s.phone} ${s.address}`
        )
      ).toEqual(expectedShifts());
    },
    240_000
  );
});
