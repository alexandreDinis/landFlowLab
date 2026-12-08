import crypto from "node:crypto";

const REPO = process.env.VANORA_GITHUB_REPO || "alexandreDinis/vanora-releases";

function timingSafeEquals(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function classifyAsset(name) {
  const lower = String(name || "").toLowerCase();
  // Ignora arquivos internos do updater (.sig, latest.json)
  if (lower.endsWith(".sig") || lower === "latest.json") {
    return null;
  }
  if (lower.endsWith(".deb") || lower.endsWith(".appimage") || lower.endsWith(".rpm")) {
    return "linux";
  }
  if (lower.endsWith(".exe") || lower.endsWith(".msi")) {
    return "windows";
  }
  if (lower.endsWith(".dmg") || lower.endsWith(".app.tar.gz")) {
    return "macos";
  }
  return null;
}

async function getUpstashStats() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const keys = [
      "vanora:downloads:total",
      "vanora:downloads:os:linux-deb",
      "vanora:downloads:os:linux-appimage",
      "vanora:downloads:os:windows",
      "vanora:downloads:os:macos",
    ];
    const r = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(keys.map((k) => ["GET", k])),
    });
    if (!r.ok) return null;
    const data = await r.json();
    if (!Array.isArray(data)) return null;

    const toNum = (idx) => {
      const n = Number(data[idx]?.result ?? 0);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };

    const linux = toNum(1) + toNum(2);
    const windows = toNum(3);
    const macos = toNum(4);
    const total = Math.max(toNum(0), linux + windows + macos);
    return { total, byOs: { linux, windows, macos } };
  } catch {
    return null;
  }
}

async function fetchLatestVersionFromCdn() {
  try {
    const r = await fetch(
      `https://github.com/${REPO}/releases/latest/download/latest.json`,
      {
        redirect: "follow",
        headers: { "User-Agent": "Vanora-Landing-Stats" },
      }
    );
    if (!r.ok) return null;
    const json = await r.json();
    if (json?.version) {
      return String(json.version).startsWith("v")
        ? String(json.version)
        : `v${json.version}`;
    }
  } catch {
    // ignore
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const detailed = req.query?.detailed === "1" || req.query?.detailed === "true";
  const fresh = req.query?.fresh === "1" || req.query?.fresh === "true";
  const adminKey = process.env.ADMIN_DASHBOARD_KEY || "";
  const authEnabled = adminKey.length > 0;

  // Se modo detalhado e ADMIN_DASHBOARD_KEY estiver configurada, valida o header com timingSafeEqual
  if (detailed && authEnabled) {
    const provided = String(req.headers["x-admin-key"] || "");
    if (!timingSafeEquals(provided, adminKey)) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(401).json({
        error: "unauthorized",
        authRequired: true,
      });
    }
  }

  let latestVersion = "v0.29.1";
  let githubTotal = 0;
  let rateLimited = false;
  let githubOk = false;
  const githubByOs = { linux: 0, windows: 0, macos: 0 };
  const assets = [];
  const releasesSummary = [];

  try {
    const ghHeaders = {
      "User-Agent": "Vanora-Landing-Stats",
      Accept: "application/vnd.github+json",
    };
    if (process.env.GITHUB_TOKEN) {
      ghHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const ghRes = await fetch(
      `https://api.github.com/repos/${REPO}/releases?per_page=20`,
      { headers: ghHeaders }
    );

    if (ghRes.status === 403 || ghRes.status === 429) {
      rateLimited = true;
    } else if (ghRes.ok) {
      const releases = await ghRes.json();
      if (Array.isArray(releases) && releases.length > 0) {
        githubOk = true;
        latestVersion = releases[0].tag_name || latestVersion;

        for (const rel of releases) {
          let relDownloads = 0;
          let relAssetCount = 0;

          for (const asset of rel.assets || []) {
            const os = classifyAsset(asset.name);
            if (!os) continue;

            const count =
              typeof asset.download_count === "number" ? asset.download_count : 0;
            githubTotal += count;
            githubByOs[os] += count;
            relDownloads += count;
            relAssetCount += 1;

            if (detailed) {
              assets.push({
                name: String(asset.name || ""),
                os,
                version: String(rel.tag_name || ""),
                sizeBytes: typeof asset.size === "number" ? asset.size : 0,
                downloads: count,
                updatedAt: asset.updated_at || rel.published_at || null,
              });
            }
          }

          if (detailed) {
            releasesSummary.push({
              tag: String(rel.tag_name || ""),
              publishedAt: rel.published_at || null,
              downloads: relDownloads,
              assetCount: relAssetCount,
            });
          }
        }
      }
    }
  } catch {
    // fallback silencioso
  }

  if (!githubOk) {
    const cdnVersion = await fetchLatestVersionFromCdn();
    if (cdnVersion) latestVersion = cdnVersion;
  }

  const redisStats = await getUpstashStats();
  const total = Math.max(githubTotal, redisStats?.total ?? 0);

  if (!detailed) {
    res.setHeader(
      "Cache-Control",
      fresh || rateLimited
        ? "no-store"
        : "s-maxage=120, stale-while-revalidate=300"
    );
    return res.status(200).json({ total, latestVersion, rateLimited });
  }

  const byOs = {
    linux: Math.max(githubByOs.linux, redisStats?.byOs.linux ?? 0),
    windows: Math.max(githubByOs.windows, redisStats?.byOs.windows ?? 0),
    macos: Math.max(githubByOs.macos, redisStats?.byOs.macos ?? 0),
  };

  // Ordena instaladores: mais baixados primeiro, depois por versão mais recente
  assets.sort((a, b) => b.downloads - a.downloads || a.name.localeCompare(b.name));

  let source = "fallback-cdn";
  if (githubOk && redisStats) source = "github+redis";
  else if (githubOk) source = "github";
  else if (redisStats) source = "redis";

  res.setHeader(
    "Cache-Control",
    authEnabled || fresh
      ? "no-store"
      : "s-maxage=60, stale-while-revalidate=180"
  );

  return res.status(200).json({
    total,
    latestVersion,
    byOs,
    assets,
    releases: releasesSummary,
    source,
    rateLimited,
    authProtected: authEnabled,
    updatedAt: new Date().toISOString(),
  });
}
