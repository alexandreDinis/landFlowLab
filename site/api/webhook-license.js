import crypto from "node:crypto";

function signVanoraLicense(email, plan = "pro-v1") {
  const privatePem = process.env.VECTRA_LICENSE_PRIVATE_KEY;
  if (!privatePem) {
    throw new Error("VECTRA_LICENSE_PRIVATE_KEY não configurada.");
  }
  const payload = JSON.stringify({
    email: String(email).trim(),
    plan,
    issued_at: new Date().toISOString().slice(0, 10),
  });
  const payloadBuf = Buffer.from(payload, "utf8");
  const sigBuf = crypto.sign(null, payloadBuf, privatePem);
  const b64url = (b) =>
    b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `VCT1-${b64url(payloadBuf)}.${b64url(sigBuf)}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const expectedSecret = process.env.VECTRA_WEBHOOK_SECRET || "";
  const providedSecret = String(req.headers["x-vectra-webhook-secret"] || "");
  const expBuf = Buffer.from(expectedSecret, "utf8");
  const provBuf = Buffer.from(providedSecret, "utf8");
  const secretOk =
    expBuf.length > 0 &&
    expBuf.length === provBuf.length &&
    crypto.timingSafeEqual(expBuf, provBuf);
  if (!secretOk) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { email, plan = "pro-v1" } = req.body || {};
  if (!email || typeof email !== "string" || !email.includes("@")) {
    return res.status(400).json({ error: "E-mail inválido." });
  }

  try {
    const licenseKey = signVanoraLicense(email, plan);
    return res.status(200).json({ ok: true, email, plan, licenseKey });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
}
