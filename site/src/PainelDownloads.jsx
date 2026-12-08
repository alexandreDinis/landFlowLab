import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Download,
  Lock,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Apple,
  AlertTriangle,
  Package,
} from "lucide-react";

const SESSION_KEY = "vanora_admin_key";
const GITHUB_RELEASES_URL =
  "https://api.github.com/repos/alexandreDinis/vanora-releases/releases?per_page=20";

function classifyAssetClient(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.endsWith(".sig") || lower === "latest.json") return null;
  if (lower.endsWith(".deb") || lower.endsWith(".appimage") || lower.endsWith(".rpm")) {
    return "linux";
  }
  if (lower.endsWith(".exe") || lower.endsWith(".msi")) return "windows";
  if (lower.endsWith(".dmg") || lower.endsWith(".app.tar.gz")) return "macos";
  return null;
}

async function fetchStatsDirectlyFromGitHub(serverFallback) {
  const res = await fetch(GITHUB_RELEASES_URL, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) return null;
  const releases = await res.json();
  if (!Array.isArray(releases) || releases.length === 0) return null;

  let total = 0;
  const byOs = { linux: 0, windows: 0, macos: 0 };
  const assets = [];
  const releasesSummary = [];
  const latestVersion = releases[0].tag_name || serverFallback?.latestVersion || "v0.29.1";

  for (const rel of releases) {
    let relDownloads = 0;
    let relAssetCount = 0;
    for (const asset of rel.assets || []) {
      const os = classifyAssetClient(asset.name);
      if (!os) continue;
      const count = typeof asset.download_count === "number" ? asset.download_count : 0;
      total += count;
      byOs[os] += count;
      relDownloads += count;
      relAssetCount += 1;
      assets.push({
        name: String(asset.name || ""),
        os,
        version: String(rel.tag_name || ""),
        sizeBytes: typeof asset.size === "number" ? asset.size : 0,
        downloads: count,
        updatedAt: asset.updated_at || rel.published_at || null,
      });
    }
    releasesSummary.push({
      tag: String(rel.tag_name || ""),
      publishedAt: rel.published_at || null,
      downloads: relDownloads,
      assetCount: relAssetCount,
    });
  }

  assets.sort((a, b) => b.downloads - a.downloads || a.name.localeCompare(b.name));

  return {
    ...serverFallback,
    total: Math.max(total, serverFallback?.total ?? 0),
    latestVersion,
    byOs: {
      linux: Math.max(byOs.linux, serverFallback?.byOs?.linux ?? 0),
      windows: Math.max(byOs.windows, serverFallback?.byOs?.windows ?? 0),
      macos: Math.max(byOs.macos, serverFallback?.byOs?.macos ?? 0),
    },
    assets,
    releases: releasesSummary,
    source: "github-direto",
    rateLimited: false,
    updatedAt: new Date().toISOString(),
  };
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "—";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

const OS_META = {
  linux: {
    label: "Linux",
    badge: "bg-indigo-500/15 text-indigo-300 border-indigo-500/35",
    bar: "from-indigo-500 to-violet-500",
    icon: Terminal,
  },
  windows: {
    label: "Windows",
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/35",
    bar: "from-sky-500 to-cyan-400",
    icon: Monitor,
  },
  macos: {
    label: "macOS",
    badge: "bg-purple-500/15 text-purple-300 border-purple-500/35",
    bar: "from-purple-500 to-fuchsia-400",
    icon: Apple,
  },
};

export default function PainelDownloads() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [adminKeyInput, setAdminKeyInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const loadStats = useCallback(async (opts = { fresh: false, keyOverride: null }) => {
    const isFresh = Boolean(opts.fresh);
    if (isFresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg("");

    try {
      const savedKey =
        opts.keyOverride !== null && opts.keyOverride !== undefined
          ? opts.keyOverride
          : sessionStorage.getItem(SESSION_KEY) || "";

      const headers = {};
      if (savedKey) {
        headers["x-admin-key"] = savedKey;
      }

      const url = `/api/stats?detailed=1${isFresh ? "&fresh=1" : ""}`;
      const res = await fetch(url, { headers });

      if (res.status === 401) {
        setAuthRequired(true);
        setData(null);
        if (savedKey) {
          setAuthError("Chave inválida. Tente novamente.");
          sessionStorage.removeItem(SESSION_KEY);
        }
        return;
      }

      if (!res.ok) {
        throw new Error(`Erro HTTP ${res.status}`);
      }

      let json = await res.json();

      // Se o IP compartilhado da Vercel sofreu rate-limit do GitHub, consulta direto pelo navegador do usuário
      if (json?.rateLimited || (json?.source === "fallback-cdn" && (!json?.assets || json.assets.length === 0))) {
        try {
          const direct = await fetchStatsDirectlyFromGitHub(json);
          if (direct) json = direct;
        } catch {
          // mantém resposta do servidor
        }
      }

      setAuthRequired(false);
      setAuthError("");
      setData(json);
    } catch {
      setErrorMsg("Não foi possível carregar as estatísticas agora. Tente novamente.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStats({ fresh: false, keyOverride: null });
  }, [loadStats]);

  const handleUnlock = (e) => {
    e.preventDefault();
    const trimmed = adminKeyInput.trim();
    if (!trimmed) return;
    sessionStorage.setItem(SESSION_KEY, trimmed);
    setAdminKeyInput("");
    loadStats({ fresh: true, keyOverride: trimmed });
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setData(null);
    setAuthRequired(true);
  };

  const total = data?.total ?? 0;
  const byOs = data?.byOs ?? { linux: 0, windows: 0, macos: 0 };
  const osSum = byOs.linux + byOs.windows + byOs.macos;
  const pct = (val) => (osSum > 0 ? Math.round((val / osSum) * 100) : 0);

  return (
    <div className="min-h-screen bg-[#05060a] text-[#f1f5f9] relative overflow-x-hidden">
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            "radial-gradient(ellipse 65% 40% at 50% 0%, rgba(99, 102, 241, 0.18), transparent 65%), radial-gradient(ellipse 40% 35% at 85% 65%, rgba(168, 85, 247, 0.1), transparent 60%)",
        }}
      />

      <div className="relative z-10 max-w-5xl mx-auto px-5 py-7 space-y-6">
        {/* Topbar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300 hover:text-white hover:border-indigo-400/50 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Site</span>
            </a>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  Vanora Notebook
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/15 border border-indigo-500/35 text-indigo-300">
                  Painel de Downloads
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Métricas reais das releases oficiais · Oroboros Technology
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {data?.latestVersion && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{data.latestVersion}</span>
              </span>
            )}
            {!authRequired && (
              <button
                type="button"
                onClick={() => loadStats({ fresh: true, keyOverride: null })}
                disabled={refreshing || loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                <span>{refreshing ? "Atualizando..." : "Atualizar"}</span>
              </button>
            )}
            {data?.authProtected && (
              <button
                type="button"
                onClick={handleLogout}
                title="Bloquear painel"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300 hover:text-white hover:border-rose-400/50 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            )}
          </div>
        </header>

        {/* Tela de senha (quando ADMIN_DASHBOARD_KEY está ativa na Vercel) */}
        {authRequired ? (
          <div className="max-w-md mx-auto my-12 p-7 rounded-2xl bg-[#10131c]/90 border border-white/10 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Acesso Restrito</h2>
                <p className="text-xs text-slate-400">
                  Informe a chave do painel configurada na Vercel.
                </p>
              </div>
            </div>

            <form onSubmit={handleUnlock} className="space-y-3">
              <input
                type="password"
                value={adminKeyInput}
                onChange={(e) => setAdminKeyInput(e.target.value)}
                placeholder="Chave de acesso (ADMIN_DASHBOARD_KEY)"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090f] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
              {authError && (
                <p className="text-xs text-rose-400">{authError}</p>
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer hover:brightness-110 transition-all"
                style={{
                  background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
                }}
              >
                Desbloquear Painel
              </button>
            </form>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-[#10131c]/70 border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : errorMsg ? (
          <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : (
          <>
            {data?.rateLimited && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <strong className="text-amber-100">
                    Limite temporário da API pública do GitHub atingido neste servidor.
                  </strong>{" "}
                  Para garantir atualização instantânea 100% do tempo, adicione um{" "}
                  <code className="font-mono text-amber-100">GITHUB_TOKEN</code>{" "}
                  (somente leitura de repositório público) nas variáveis de ambiente da Vercel.
                </div>
              </div>
            )}

            {/* KPI Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-[#10131c]/85 border border-indigo-500/35 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Total de Downloads</span>
                  <Download className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="text-3xl font-extrabold text-white tabular-nums">
                  {total.toLocaleString("pt-BR")}
                </div>
                <div className="text-[11px] text-slate-400">
                  Soma real dos instaladores oficiais
                </div>
              </div>

              {(["linux", "windows", "macos"]).map((osKey) => {
                const meta = OS_META[osKey];
                const Icon = meta.icon;
                const val = byOs[osKey] || 0;
                return (
                  <div
                    key={osKey}
                    className="p-5 rounded-2xl bg-[#10131c]/85 border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{meta.label}</span>
                      <Icon className="w-4 h-4 text-slate-300" />
                    </div>
                    <div className="text-3xl font-extrabold text-white tabular-nums">
                      {val.toLocaleString("pt-BR")}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {pct(val)}% dos downloads
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Distribuição por Sistema Operacional */}
            <section className="p-6 rounded-2xl bg-[#10131c]/85 border border-white/10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Distribuição por Sistema Operacional
                  </h2>
                  <p className="text-xs text-slate-400">
                    Proporção entre Linux, Windows e macOS
                  </p>
                </div>
                <span className="text-[11px] text-slate-500">
                  Atualizado em {formatDate(data?.updatedAt)}
                </span>
              </div>

              <div className="space-y-3.5">
                {(["linux", "windows", "macos"]).map((osKey) => {
                  const meta = OS_META[osKey];
                  const val = byOs[osKey] || 0;
                  const percent = pct(val);
                  return (
                    <div key={osKey} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">
                          {meta.label}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          <strong className="text-white">
                            {val.toLocaleString("pt-BR")}
                          </strong>{" "}
                          ({percent}%)
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${meta.bar} transition-all duration-500`}
                          style={{ width: `${Math.max(percent, val > 0 ? 3 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Tabela de Instaladores */}
            <section className="rounded-2xl bg-[#10131c]/85 border border-white/10 overflow-hidden">
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-indigo-400" />
                  <h2 className="text-sm font-bold text-white">
                    Downloads por Instalador
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  {data?.assets?.length || 0} pacotes monitorados
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400 bg-white/[0.02]">
                      <th className="py-3 px-6 font-semibold">Arquivo</th>
                      <th className="py-3 px-4 font-semibold">Sistema</th>
                      <th className="py-3 px-4 font-semibold">Versão</th>
                      <th className="py-3 px-4 font-semibold">Tamanho</th>
                      <th className="py-3 px-6 font-semibold text-right">
                        Downloads
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {data?.assets && data.assets.length > 0 ? (
                      data.assets.map((asset) => {
                        const meta = OS_META[asset.os] || OS_META.linux;
                        return (
                          <tr
                            key={`${asset.version}-${asset.name}`}
                            className="hover:bg-white/[0.02] transition-colors"
                          >
                            <td className="py-3 px-6 font-mono text-slate-200">
                              {asset.name}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.badge}`}
                              >
                                {meta.label}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-300">
                              {asset.version}
                            </td>
                            <td className="py-3 px-4 text-slate-400 tabular-nums">
                              {formatBytes(asset.sizeBytes)}
                            </td>
                            <td className="py-3 px-6 text-right font-bold text-white tabular-nums">
                              {asset.downloads.toLocaleString("pt-BR")}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 px-6 text-center text-slate-400"
                        >
                          Nenhum pacote listado no momento.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Histórico por Release */}
            {data?.releases && data.releases.length > 0 && (
              <section className="rounded-2xl bg-[#10131c]/85 border border-white/10 p-6 space-y-3">
                <h2 className="text-sm font-bold text-white">
                  Histórico por Versão
                </h2>
                <div className="divide-y divide-white/5">
                  {data.releases.map((rel) => (
                    <div
                      key={rel.tag}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-semibold text-indigo-300">
                          {rel.tag}
                        </span>
                        <span className="text-slate-500">
                          {formatDate(rel.publishedAt)}
                        </span>
                        <span className="text-slate-500">
                          · {rel.assetCount} instaladores
                        </span>
                      </div>
                      <span className="font-bold text-white tabular-nums">
                        {rel.downloads.toLocaleString("pt-BR")} downloads
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Rodapé de transparência e segurança */}
            <footer className="pt-2 pb-6 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500">
              <span>
                Fonte ativa:{" "}
                <strong className="text-slate-300">{data?.source || "—"}</strong>{" "}
                · Nenhum dado pessoal ou IP é coletado.
              </span>
              {!data?.authProtected && (
                <span>
                  Dica: defina{" "}
                  <code className="font-mono text-slate-300">
                    ADMIN_DASHBOARD_KEY
                  </code>{" "}
                  na Vercel se quiser proteger este painel com senha.
                </span>
              )}
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
