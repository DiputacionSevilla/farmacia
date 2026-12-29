import { describe, expect, it } from "vitest";
import { coverageOf, effectiveShifts } from "../calendar-selection";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const version = (id: string, start: string, end: string, published: string) => ({
  id,
  periodStart: d(start),
  periodEnd: d(end),
  publishedAt: new Date(published),
});
const t1 = version("t1", "2026-12-28", "2027-04-04", "2026-12-29T20:00:00Z");
const t2 = version("t2", "2027-04-05", "2027-06-27", "2027-03-25T10:00:00Z");

describe("coverageOf", () => {
  it("sin versiones publicadas no hay calendario", () => {
    expect(coverageOf([], "2027-01-01")).toBeNull();
  });

  it("une los periodos consecutivos y toma id/fecha de la última publicación", () => {
    expect(coverageOf([t1, t2], "2027-03-28")).toEqual({
      id: "t2",
      publishedAt: t2.publishedAt,
      periodStart: t1.periodStart,
      periodEnd: t2.periodEnd,
    });
  });

  it("si hay un hueco, el periodo es solo el tramo en curso", () => {
    const later = version("t3", "2027-07-05", "2027-09-26", "2027-03-26T10:00:00Z");
    expect(coverageOf([t1, later], "2027-02-01")?.periodEnd).toEqual(t1.periodEnd);
    // En el hueco: se informa del tramo vencido, no del que aún no empieza.
    expect(coverageOf([t1, later], "2027-05-01")?.periodEnd).toEqual(t1.periodEnd);
  });

  it("si todo es futuro, informa del primer tramo", () => {
    expect(coverageOf([t2], "2027-01-01")?.periodStart).toEqual(t2.periodStart);
  });
});

describe("effectiveShifts", () => {
  it("donde dos versiones se solapan manda la publicada más tarde", () => {
    const shift = (serviceDate: string, shiftType: string, who: string, published: string) => ({
      serviceDate: d(serviceDate),
      shiftType,
      who,
      calendarVersion: { publishedAt: new Date(published) },
    });
    const result = effectiveShifts([
      shift("2027-01-02", "day", "nuevo", "2027-01-01T00:00:00Z"),
      shift("2027-01-02", "day", "viejo", "2026-12-01T00:00:00Z"),
      shift("2027-01-01", "night", "viejo", "2026-12-01T00:00:00Z"),
    ]);
    expect(result.map((s) => s.who)).toEqual(["viejo", "nuevo"]);
  });
});
