const REPO = process.env.VANORA_GITHUB_REPO || "alexandreDinis/vectra";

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

function pickAssetUrl(assets, osKey) {
  const list = Array.isArray(assets) ? assets : [];
  const findBy = (regex) =>
    list.find((a) => typeof a?.name === "string" && regex.test(a.name))
      ?.browser_download_url;

  if (osKey === "linux-deb") return findBy(/\.deb$/i);
  if (osKey === "linux-appimage") return findBy(/\.AppImage$/i);
  if (osKey === "windows") return findBy(/(\.exe|\.msi)$/i);
  if (osKey === "macos") return findBy(/\.dmg$/i);
  return findBy(/\.deb$/i) || list[0]?.browser_download_url;
}

export default async function handler(req, res) {
  const osKey = String(req.query?.os || "linux-deb").toLowerCase();
  const allowed = new Set(["linux-deb", "linux-appimage", "windows", "macos"]);
  const safeOs = allowed.has(osKey) ? osKey : "linux-deb";

  await bumpUpstash(safeOs);

  try {
    const ghRes = await fetch(
      `https://api.github.com/repos/${REPO}/releases/latest`,
      { headers: { "User-Agent": "Vanora-Landing-Downloader" } }
    );
    if (ghRes.ok) {
      const release = await ghRes.json();
      const targetUrl = pickAssetUrl(release.assets, safeOs);
      if (targetUrl) {
        res.setHeader("Cache-Control", "no-store");
        return res.redirect(302, targetUrl);
      }
    }
  } catch {
    // fallback abaixo
  }

  return res.redirect(302, `https://github.com/${REPO}/releases/latest`);
}
