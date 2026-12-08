const REPO = process.env.VANORA_GITHUB_REPO || "alexandreDinis/vectra";

async function getUpstashTotal() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const r = await fetch(`${url}/get/vanora:downloads:total`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) return null;
    const data = await r.json();
    const num = Number(data?.result ?? 0);
    return Number.isFinite(num) ? num : 0;
  } catch {
    return null;
  }
}

export default async function handler(_req, res) {
  let latestVersion = "v0.29.0";
  let githubTotal = 0;

  try {
    const ghRes = await fetch(
      `https://api.github.com/repos/${REPO}/releases?per_page=20`,
      { headers: { "User-Agent": "Vanora-Landing-Stats" } }
    );
    if (ghRes.ok) {
      const releases = await ghRes.json();
      if (Array.isArray(releases) && releases.length > 0) {
        latestVersion = releases[0].tag_name || latestVersion;
        for (const rel of releases) {
          for (const asset of rel.assets || []) {
            if (typeof asset.download_count === "number") {
              githubTotal += asset.download_count;
            }
          }
        }
      }
    }
  } catch {
    // fallback silencioso
  }

  const redisTotal = await getUpstashTotal();
  const total = Math.max(githubTotal, redisTotal ?? 0);

  res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
  return res.status(200).json({ total, latestVersion });
}
