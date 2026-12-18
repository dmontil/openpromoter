import { commission, job } from "@openpromoter/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createId } from "@/lib/id";
import { db } from "@/server/db";
import { enqueue, runDueJobs } from "@/server/jobs";
import { wlsApprovalMail } from "@/server/wls-approval-mail";
import { registerJobs } from "@/server/worker";
import { addPartner, fixture } from "./helpers";

const mocks = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock("@/server/email", async (original) => ({
  ...(await original<typeof import("@/server/email")>()),
  sendMail: mocks.sendMail,
}));

beforeAll(() => registerJobs());
afterEach(() => {
  delete process.env.WLS_REFERRALS_STRICT;
  delete process.env.WLS_REFERRALS_APPROVAL_EMAIL;
  mocks.sendMail.mockReset();
});

describe("WLS approval notice", () => {
  it("uses the WLS template, escapes partner text and links to review", () => {
    const mail = wlsApprovalMail("1,00 €", '<img src=x onerror="x">', "https://example.test/review");
    expect(mail.html).toContain("We &#9829; Screenshots");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;x&quot;&gt;");
    expect(mail.html).not.toContain('<img src=x onerror="x">');
    expect(mail.html).toContain('href="https://example.test/review"');
    expect(mail.text).toContain("El pago requiere aprobación humana");
    expect(() => wlsApprovalMail("1 €", "A", "http://example.test/review")).toThrow(/HTTPS/);
  });

  it("notifies the configured recipient for real commissions, never for test commissions", async () => {
    process.env.WLS_REFERRALS_STRICT = "true";
    process.env.WLS_REFERRALS_APPROVAL_EMAIL = "approval@example.test";
    mocks.sendMail.mockResolvedValue({ delivered: true });
    const f = await fixture();
    const pt = await addPartner(f.program.id, f.ws.id, { name: "Pat" });
    for (const test of [false, true]) {
      const id = createId("com");
      await db().insert(commission).values({
        id,
        programId: f.program.id,
        workspaceId: f.ws.id,
        partnerId: pt.id,
        kind: "sale",
        sourceKey: id,
        amount: 100,
        currency: "eur",
        fxRate: 1,
        status: "held",
        heldReason: "Review",
        test,
      });
      await enqueue("notify.commission", { commissionId: id });
    }
    await runDueJobs(10);
    expect(mocks.sendMail).toHaveBeenCalledTimes(1);
    expect(mocks.sendMail.mock.calls[0]?.[0]).toMatchObject({
      to: "approval@example.test",
      subject: "Comisión de referido pendiente de revisión",
      programId: f.program.id,
    });
  });

  it("retries when the notification cannot be delivered", async () => {
    process.env.WLS_REFERRALS_STRICT = "true";
    process.env.WLS_REFERRALS_APPROVAL_EMAIL = "approval@example.test";
    mocks.sendMail.mockResolvedValue({ delivered: false });
    const f = await fixture();
    const pt = await addPartner(f.program.id, f.ws.id);
    const id = createId("com");
    await db().insert(commission).values({
      id,
      programId: f.program.id,
      workspaceId: f.ws.id,
      partnerId: pt.id,
      kind: "sale",
      sourceKey: id,
      amount: 100,
      currency: "eur",
      fxRate: 1,
      status: "held",
      heldReason: "Review",
      test: false,
    });
    await enqueue("notify.commission", { commissionId: id }, { dedupeKey: `mail-test:${id}` });
    await runDueJobs(10);
    const [queued] = await db()
      .select()
      .from(job)
      .where(eq(job.dedupeKey, `mail-test:${id}`));
    expect(queued?.doneAt).toBeNull();
    expect(queued?.attempts).toBe(1);
    expect(queued?.lastError).toContain("not delivered");
  });
});
