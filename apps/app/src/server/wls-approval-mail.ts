import template from "./wls-approval-email.json";

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** WLS email layout generated from its shared mail design system. */
export function wlsApprovalMail(amount: string, partner: string, url: string) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && parsed.hostname === "localhost")) {
    throw new Error("Approval URL must use HTTPS");
  }
  const replacements: Record<string, string> = { amount, partner, url: parsed.toString() };
  const html = template.html.replace(/\{\{(amount|partner|url)\}\}/g, (_match, key: string) =>
    escapeHtml(replacements[key]!),
  );
  return {
    subject: "Comisión de referido pendiente de revisión",
    html,
    text: `Hay una comisión de ${amount} para ${partner}. Comprueba la primera compra, el impuesto y las posibles devoluciones antes de aprobarla.\n\nRevisar comisión: ${parsed}\n\nEl pago requiere aprobación humana.`,
  };
}
