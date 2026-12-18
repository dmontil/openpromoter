import { requireProgram } from "./access";
import type { Actor } from "./audit";

/** WLS payment and commission approvals require a real authorized account. */
export async function requireWlsHumanApproval(programId: string, actor: Actor) {
  if (process.env.WLS_REFERRALS_STRICT !== "true") return;
  if (actor.type !== "user" || !actor.id) throw new Error("Human approval is required");
  await requireProgram(actor.id, programId, "money.write");
}
