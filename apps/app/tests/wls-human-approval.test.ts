import { commission } from "@openpromoter/db";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { createId } from "@/lib/id";
import { SYSTEM } from "@/server/audit";
import { db } from "@/server/db";
import { approveCommissions, releaseCommissions } from "@/server/ledger";
import { approvePayouts, createPayoutBatch } from "@/server/payouts";
import { addPartner, fixture } from "./helpers";

afterEach(() => delete process.env.WLS_REFERRALS_STRICT);

describe("WLS human approval", () => {
  it("rejects agents and unrelated accounts before approving a commission or payout", async () => {
    process.env.WLS_REFERRALS_STRICT = "true";
    const f = await fixture();
    const other = await fixture();
    const pt = await addPartner(f.program.id, f.ws.id);
    const id = createId("com");
    await db().insert(commission).values({
      id,
      programId: f.program.id,
      workspaceId: f.ws.id,
      partnerId: pt.id,
      kind: "sale",
      sourceKey: id,
      amount: 6000,
      currency: "eur",
      fxRate: 1,
      status: "held",
      heldReason: "Review",
      test: true,
    });
    for (const actor of [SYSTEM, { type: "ai" as const, id: "agent" }, { type: "user" as const, id: null }]) {
      await expect(approveCommissions(f.program.id, [id], actor)).rejects.toThrow(/Human approval/);
      await expect(releaseCommissions(f.program.id, [id], actor)).rejects.toThrow(/Human approval/);
    }
    await expect(
      approveCommissions(f.program.id, [id], { type: "user", id: other.user.id }),
    ).rejects.toThrow();
    expect((await db().select().from(commission).where(eq(commission.id, id)))[0]?.status).toBe("held");
    await approveCommissions(f.program.id, [id], { type: "user", id: f.user.id });
    const [po] = await createPayoutBatch(f.program.id, SYSTEM);
    await expect(approvePayouts(f.program.id, [po!.id], SYSTEM)).rejects.toThrow(/signed-in/);
    await expect(
      approvePayouts(f.program.id, [po!.id], { type: "user", id: other.user.id }),
    ).rejects.toThrow();
    const result = await approvePayouts(f.program.id, [po!.id], { type: "user", id: f.user.id });
    expect(result[0]?.status).toBe("processing");
  });
});
