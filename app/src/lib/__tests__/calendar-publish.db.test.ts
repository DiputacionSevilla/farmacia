/**
 * Pruebas contra una base de datos real y desechable (se vacía). Solo se
 * ejecutan si se define TEST_DATABASE_URL con las migraciones ya aplicadas.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const url = process.env.TEST_DATABASE_URL;
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe.skipIf(!url)("publicación del calendario (base de datos)", () => {
  let prisma: typeof import("../prisma").prisma;
  let service: typeof import("../admin-service");
  let queries: typeof import("../queries");

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.STORAGE_PATH = mkdtempSync(path.join(tmpdir(), "farmacia-"));
    process.env.DUTY_PDF_ALLOWED_HOSTS = "example.test";
    ({ prisma } = await import("../prisma"));
    service = await import("../admin-service");
    queries = await import("../queries");
  });
  beforeEach(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    await prisma.dutyCalendarVersion.deleteMany();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  /** Crea una versión candidata con un turno de día por cada fecha indicada. */
  async function candidate(start: string, end: string, days: Record<string, string>) {
    return prisma.dutyCalendarVersion.create({
      data: {
        status: "candidate",
        periodStart: d(start),
        periodEnd: d(end),
        sourceUrl: "https://example.test/x.pdf",
        sourceSha256: `${start}-${Math.random()}`,
        sourceObjectKey: "x",
        parserVersion: "test",
        createdBy: "test",
        shifts: {
          create: Object.entries(days).map(([date, who]) => ({
            serviceDate: d(date),
            shiftType: "day" as const,
            startsAt: d(date),
            endsAt: d(date),
            rawName: who,
          })),
        },
      },
    });
  }
  const names = async (from: string, to: string) =>
    (await queries.getDutyShiftsInRange(from, to)).map((s) => s.rawName);
  const statusOf = async (id: string) =>
    (await prisma.dutyCalendarVersion.findUniqueOrThrow({ where: { id } })).status;

  it("publicar el trimestre siguiente no quita el que está en curso", async () => {
    const t1 = await candidate("2026-12-28", "2027-04-04", { "2027-04-04": "T1" });
    const t2 = await candidate("2027-04-05", "2027-06-27", { "2027-04-05": "T2" });
    await service.publishCandidate(t1.id, "u");
    await service.publishCandidate(t2.id, "u");

    expect(await statusOf(t1.id)).toBe("published");
    expect(await names("2027-04-04", "2027-04-05")).toEqual(["T1", "T2"]);
  });

  it("una corrección del mismo periodo archiva la anterior, y restaurar deshace", async () => {
    const v1 = await candidate("2027-01-01", "2027-03-31", { "2027-01-01": "v1" });
    const v2 = await candidate("2027-01-01", "2027-03-31", { "2027-01-01": "v2" });
    await service.publishCandidate(v1.id, "u");
    await service.publishCandidate(v2.id, "u");
    expect(await statusOf(v1.id)).toBe("archived");
    expect(await names("2027-01-01", "2027-01-01")).toEqual(["v2"]);

    await service.restoreCalendarVersion(v1.id, "u");
    expect(await statusOf(v2.id)).toBe("archived");
    expect(await names("2027-01-01", "2027-01-01")).toEqual(["v1"]);
  });

  it("la comparación de una candidata futura no marca como eliminado lo actual", async () => {
    const t1 = await candidate("2026-12-28", "2027-04-04", { "2027-04-04": "T1" });
    await service.publishCandidate(t1.id, "u");
    const t2 = await candidate("2027-04-05", "2027-06-27", { "2027-04-05": "T2" });
    const { diff } = await service.getCandidateDiff(t2.id);
    expect(diff.map((x) => `${x.date} ${x.change}`)).toEqual(["2027-04-05 added"]);
  });

  it("un PDF rechazado se puede volver a intentar", async () => {
    // PDF válido pero sin guardias: la extracción lo rechaza.
    const pdf =
      "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
      "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
    vi.stubGlobal("fetch", async () => new Response(pdf, { headers: { "content-type": "application/pdf" } }));
    const source = "https://example.test/T2/x.pdf";

    expect((await service.regenerateDutyCalendar("u", source)).status).toBe("rejected");
    expect((await service.regenerateDutyCalendar("u", source)).status).toBe("rejected");
  }, 120_000);
});
