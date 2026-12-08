const REPO = process.env.VANORA_GITHUB_REPO || "alexandreDinis/vanora-releases";

async function bumpUpstash(osKey) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return;
  try {
    await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", "vanora:downloads:total"],
        ["INCR", `vanora:downloads:os:${osKey}`],
      ]),
    });
  } catch {
    // Nunca bloqueia o download do usuário
  }
}

function resolveDirectUrl(latestJson, osKey) {
  const ver = String(latestJson?.version || "").replace(/^v/, "");
  const p = latestJson?.platforms || {};

  if (osKey === "linux-deb") {
    return (
      p["linux-x86_64-deb"]?.url ||
      (ver
        ? `https://github.com/${REPO}/releases/download/v${ver}/Vanora.Notebook_${ver}_amd64.deb`
        : null)
    );
  }
  if (osKey === "linux-appimage") {
    return (
      p["linux-x86_64-appimage"]?.url ||
      p["linux-x86_64"]?.url ||
      (ver
        ? `https://github.com/${REPO}/releases/download/v${ver}/Vanora.Notebook_${ver}_amd64.AppImage`
        : null)
    );
  }
  if (osKey === "windows") {
    return (
      p["windows-x86_64-nsis"]?.url ||
      p["windows-x86_64"]?.url ||
      p["windows-x86_64-msi"]?.url ||
      (ver
        ? `https://github.com/${REPO}/releases/download/v${ver}/Vanora.Notebook_${ver}_x64-setup.exe`
        : null)
    );
  }
  if (osKey === "macos") {
    return ver
      ? `https://github.com/${REPO}/releases/download/v${ver}/Vanora.Notebook_${ver}_aarch64.dmg`
      : p["darwin-aarch64"]?.url || null;
  }
  return p["linux-x86_64-deb"]?.url || null;
}

export default async function handler(req, res) {
  const osKey = String(req.query?.os || "linux-deb").toLowerCase();
  const allowed = new Set(["linux-deb", "linux-appimage", "windows", "macos"]);
  const safeOs = allowed.has(osKey) ? osKey : "linux-deb";

  await bumpUpstash(safeOs);

  // Lê latest.json direto do CDN do GitHub Releases (sem rate-limit de API!)
  try {
    const latestRes = await fetch(
      `https://github.com/${REPO}/releases/latest/download/latest.json`,
      {
        redirect: "follow",
        headers: { "User-Agent": "Vanora-Landing-Downloader" },
      }
    );
    if (latestRes.ok) {
      const latestJson = await latestRes.json();
      const targetUrl = resolveDirectUrl(latestJson, safeOs);
      if (targetUrl) {
        res.setHeader("Cache-Control", "no-store");
        return res.redirect(302, targetUrl);
      }
    }
  } catch {
    // fallback abaixo
  }

  return res.redirect(
    302,
    `https://github.com/${REPO}/releases/download/v0.29.1/Vanora.Notebook_0.29.1_amd64.deb`
  );
}
