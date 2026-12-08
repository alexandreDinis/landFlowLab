import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Columns3,
  Download,
  FlaskConical,
  FolderLock,
  Highlighter,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import PainelDownloads from "./PainelDownloads";

function detectClientOs() {
  if (typeof navigator === "undefined") {
    return { key: "linux-deb", label: "Linux (.deb)" };
  }
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("win")) {
    return { key: "windows", label: "Windows (.exe)" };
  }
  if (ua.includes("mac")) {
    return { key: "macos", label: "macOS (.dmg)" };
  }
  return { key: "linux-deb", label: "Linux (.deb)" };
}

const FEATURES = [
  {
    icon: Highlighter,
    title: "PDF Lado a Lado + Grifos",
    desc: "Leia apostilas em tela dividida, grife em 4 cores com cópia automática para a nota e volte exatamente na página onde parou.",
  },
  {
    icon: FlaskConical,
    title: "Labs + Exportação ABNT",
    desc: "Galeria de modelos de Lab (Cibersegurança, Tecnologia/Dev e Científico) com pasta dedicada de evidências e exportação em PDF ABNT.",
  },
  {
    icon: Columns3,
    title: "Kanban, Mapas & Reuniões",
    desc: "Quadros Kanban estilo Trello, Mapas Mentais interativos e atas de reunião com acompanhamento — tudo 100% em Markdown.",
  },
  {
    icon: Layers,
    title: "7 Temas + Modo Foco",
    desc: "Studio Escuro, Studio Claro, Dark (Vidro Fumê), Grafite, Claro, Midnight e Sépia para leitura longa com fonte ajustável.",
  },
  {
    icon: BookOpen,
    title: "Estrutura PARA onde você quiser",
    desc: "Escolha qualquer pasta no seu computador na primeira abertura — fácil de versionar no Git ou sincronizar no seu Drive.",
  },
  {
    icon: FolderLock,
    title: "Ultraleve, Offline e Seguro",
    desc: "Construído em Rust + Tauri v2 (~6 MB). Zero conta obrigatória, atualizações assinadas e arquivos .md 100% seus.",
  },
];

export default function App() {
  const isPainelRoute =
    typeof window !== "undefined" &&
    (window.location.pathname === "/painel" ||
      window.location.pathname === "/painel/" ||
      window.location.hash === "#painel");

  if (isPainelRoute) {
    return <PainelDownloads />;
  }

  return <LandingPage />;
}

function LandingPage() {
  const [osInfo, setOsInfo] = useState({ key: "linux-deb", label: "Linux (.deb)" });
  const [stats, setStats] = useState({ total: null, latestVersion: "v0.29.1" });

  useEffect(() => {
    setOsInfo(detectClientOs());
    fetch("/api/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (!data) return;
        let total = typeof data.total === "number" ? data.total : null;
        let latestVersion = data.latestVersion || "v0.29.1";

        if (data.rateLimited) {
          try {
            const ghRes = await fetch(
              "https://api.github.com/repos/alexandreDinis/vanora-releases/releases?per_page=20",
              { headers: { Accept: "application/vnd.github+json" } }
            );
            if (ghRes.ok) {
              const releases = await ghRes.json();
              if (Array.isArray(releases) && releases.length > 0) {
                latestVersion = releases[0].tag_name || latestVersion;
                let sum = 0;
                for (const rel of releases) {
                  for (const a of rel.assets || []) {
                    const n = String(a.name || "").toLowerCase();
                    if (n.endsWith(".sig") || n === "latest.json") continue;
                    if (typeof a.download_count === "number") sum += a.download_count;
                  }
                }
                total = Math.max(total ?? 0, sum);
              }
            }
          } catch {
            // fallback silencioso
          }
        }

        setStats({ total, latestVersion });
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#05060a] text-[#f1f5f9] relative overflow-x-hidden">
      {/* Glow espacial de fundo */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            "radial-gradient(ellipse 65% 40% at 50% 0%, rgba(99, 102, 241, 0.22), transparent 65%), radial-gradient(ellipse 45% 35% at 85% 60%, rgba(168, 85, 247, 0.11), transparent 60%)",
        }}
      />

      <div className="relative z-10 max-w-5xl mx-auto px-5">
        {/* Header */}
        <header className="py-5 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5 text-white no-underline">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center p-1.5"
              style={{
                background: "linear-gradient(145deg, #161822, #0b0c12)",
                border: "1px solid rgba(129, 140, 248, 0.4)",
                boxShadow: "0 0 18px rgba(99, 102, 241, 0.35)",
              }}
            >
              <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
                <defs>
                  <linearGradient id="vnVg" x1="10" y1="12" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#6366f1" />
                    <stop offset="60%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#38bdf8" />
                  </linearGradient>
                </defs>
                <path
                  d="M8 12L29 52.5C30.3 55 33.7 55 35 52.5L56 12"
                  stroke="url(#vnVg)"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M21 12L32 34.5L43 12"
                  stroke="#818cf8"
                  strokeOpacity="0.5"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="32" cy="11.5" r="4.2" fill="#a855f7" />
              </svg>
            </span>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-[0.16em]">VANORA</div>
              <div className="text-[10px] tracking-[0.18em] text-slate-400 uppercase">
                Notebook
              </div>
            </div>
          </a>

          <nav className="flex items-center gap-5 text-xs sm:text-sm">
            <a href="#recursos" className="text-slate-400 hover:text-white transition-colors">
              Recursos
            </a>
            <a href="#acesso" className="text-slate-400 hover:text-white transition-colors hidden sm:inline">
              Acesso Antecipado
            </a>
            <a
              href="#download"
              className="px-3.5 py-1.5 rounded-full font-semibold text-indigo-200 border border-indigo-500/45 bg-indigo-500/15 hover:bg-indigo-500/25 transition-colors"
            >
              Baixar grátis
            </a>
          </nav>
        </header>

        {/* Hero */}
        <section id="download" className="py-16 sm:py-20 text-center flex flex-col items-center gap-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/35 text-xs font-semibold text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span>Acesso Antecipado Gratuito · Todos os recursos liberados</span>
          </div>

          <h1
            className="max-w-3xl text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]"
            style={{
              background: "linear-gradient(180deg, #ffffff 0%, #cbd5e1 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Nunca mais perca uma nota de estudo ou decisão de reunião.
          </h1>

          <p className="max-w-2xl text-sm sm:text-base text-slate-400 leading-relaxed">
            O <strong className="text-slate-200">Vanora Notebook</strong> é um editor desktop ultraleve com estrutura padronizada para cursos, laboratórios, PDFs lado a lado com grifos, Kanbans e Mapas Mentais — tudo salvo em arquivos{" "}
            <code className="font-mono text-indigo-300">.md</code> reais no seu computador.
          </p>

          <div className="pt-2 flex flex-col items-center gap-3">
            <a
              href={`/api/download?os=${osInfo.key}`}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl font-bold text-sm sm:text-base text-white shadow-[0_12px_34px_rgba(99,102,241,0.42)] hover:brightness-110 transition-all"
              style={{
                background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
              }}
            >
              <Download className="w-4 h-4" />
              <span>Baixar Vanora Notebook para {osInfo.label}</span>
            </a>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <a
                href="/api/download?os=linux-deb"
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:border-indigo-400 hover:text-white transition-colors"
              >
                Linux (.deb)
              </a>
              <a
                href="/api/download?os=linux-appimage"
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:border-indigo-400 hover:text-white transition-colors"
              >
                Linux (.AppImage)
              </a>
              <a
                href="/api/download?os=windows"
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:border-indigo-400 hover:text-white transition-colors"
              >
                Windows (.exe)
              </a>
              <a
                href="/api/download?os=macos"
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:border-indigo-400 hover:text-white transition-colors"
              >
                macOS (.dmg)
              </a>
            </div>
          </div>

          {/* Barra de credibilidade + contador real */}
          <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2 rounded-xl bg-[#0f121c]/80 border border-white/10 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{stats.latestVersion}</span>
            </span>
            {typeof stats.total === "number" && stats.total > 0 && (
              <>
                <span>·</span>
                <span>
                  <strong className="text-white tabular-nums">
                    {stats.total.toLocaleString("pt-BR")}
                  </strong>{" "}
                  downloads realizados
                </span>
              </>
            )}
            <span>·</span>
            <span>Atualizações automáticas assinadas</span>
            <span>·</span>
            <span>100% local (.md)</span>
          </div>
        </section>

        {/* Recursos */}
        <section id="recursos" className="py-14">
          <div className="text-center mb-9">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Feito para quem leva estudos e projetos a sério
            </h2>
            <p className="text-slate-400 text-sm mt-2">
              Sem peso de navegador embarcado. Sem perder seus arquivos na nuvem de terceiros.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="p-5 rounded-2xl bg-[#10131c]/80 border border-white/10 space-y-2.5 hover:border-indigo-500/40 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-100">{f.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Acesso Antecipado */}
        <section id="acesso" className="py-14">
          <div
            className="max-w-3xl mx-auto p-8 rounded-2xl border border-indigo-500/40 text-center flex flex-col items-center gap-4"
            style={{
              background:
                "linear-gradient(155deg, rgba(99,102,241,0.14) 0%, rgba(16,19,28,0.92) 70%)",
            }}
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Acesso Antecipado</span>
            </span>
            <h2 className="text-2xl font-bold">
              Teste tudo gratuitamente — sem cadastro e sem cartão
            </h2>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              Baixe o Vanora Notebook, escolha a pasta onde quer guardar sua base de estudos e experimente cada recurso no seu ritmo.
            </p>
            <a
              href={`/api/download?os=${osInfo.key}`}
              className="px-6 py-2.5 rounded-xl font-semibold text-sm text-white hover:brightness-110 transition-all"
              style={{
                background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
              }}
            >
              Baixar Vanora Notebook grátis
            </a>
            <p className="text-xs text-slate-400 max-w-lg leading-relaxed">
              Transparência: o núcleo do Vanora Notebook será gratuito para sempre. No futuro, lançaremos um passe opcional{" "}
              <strong className="text-slate-200">Vanora Pro (pagamento único)</strong> para apoiar a evolução contínua pela Oroboros Technology.
            </p>
          </div>
        </section>

        {/* Rodapé */}
        <footer className="mt-8 py-8 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            © 2026 Vanora Notebook · Desenvolvido por{" "}
            <strong className="text-slate-300">Oroboros Technology</strong>
          </span>
          <span>100% local · Markdown puro (.md)</span>
        </footer>
      </div>
    </div>
  );
}
