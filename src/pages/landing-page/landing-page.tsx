import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { QRCodeSVG } from 'qrcode.react';
import { AnimatePresence, motion } from 'motion/react';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';
import { useTheme } from '@/hooks/use-theme';
import { Logo } from '@/components/logo/logo';
import { Button } from '@/components/button/button';
import { Input } from '@/components/input/input';
import { Label } from '@/components/label/label';
import { InstallAppButton } from '@/components/pwa/install-app-button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import {
    databaseSecondaryLogoMap,
    databaseTypeToLabelMap,
} from '@/lib/databases';
import { DatabaseType } from '@/lib/domain/database-type';
import { importMetadataScripts } from '@/lib/data/import-metadata/scripts/scripts';
import {
    SAMPLE_SCHEMAS,
    type SampleSchemaId,
} from '@/lib/data/sample-schemas/sample-schemas';
import {
    COLLAB_AVATAR_COLORS,
    generateDefaultDisplayName,
    generateRoomCode,
    getShareableRoomUrl,
    isValidRoomCode,
    loadStoredProfile,
    normalizeRoomCode,
    pickRandomAvatarColor,
    saveStoredProfile,
} from '@/lib/collab/room-utils';
import {
    Activity,
    ArrowRight,
    Check,
    CheckCircle2,
    Code2,
    Copy,
    Database,
    Download,
    FileCode2,
    Github,
    KeyRound,
    Layers,
    LayoutGrid,
    Link2,
    Minus,
    Moon,
    Pencil,
    Plus,
    QrCode,
    Search,
    Share2,
    Sparkles,
    StickyNote,
    Sun,
    Terminal,
    Users,
    Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

const ROTATING_PHRASES = [
    'Team Collaboration.',
    'Smart Query Import.',
    'Schema Migration.',
    'Zero-Login Rooms.',
];

const SMART_QUERY_DIALECTS: DatabaseType[] = [
    DatabaseType.POSTGRESQL,
    DatabaseType.MYSQL,
    DatabaseType.SQLITE,
    DatabaseType.SQL_SERVER,
    DatabaseType.COCKROACHDB,
    DatabaseType.CLICKHOUSE,
];

const SUPPORTED_DATABASES: {
    type: DatabaseType;
}[] = [
    { type: DatabaseType.POSTGRESQL },
    { type: DatabaseType.MYSQL },
    { type: DatabaseType.SQL_SERVER },
    { type: DatabaseType.SQLITE },
    { type: DatabaseType.MARIADB },
    { type: DatabaseType.CLICKHOUSE },
    { type: DatabaseType.COCKROACHDB },
    { type: DatabaseType.ORACLE },
];

type HeroTableId =
    | 'users'
    | 'wallet_accounts'
    | 'ledger_transactions'
    | 'upi_handles';

const FAQS = [
    {
        q: 'Does ZynErdx modify my database or require database credentials?',
        a: 'No. You run a single read-only Smart Query locally inside your own SQL client and paste only the JSON metadata output. Your credentials and rows never leave your machine.',
    },
    {
        q: 'How do Zero-Login Team Rooms work?',
        a: 'Click Create / Join Team Room to get a unique 6-character room code, shareable invite URL, and scannable SVG QR code. Teammates join directly without accounts using Yjs WebRTC + instant BroadcastChannel sync.',
    },
    {
        q: 'Which SQL dialects can I reverse-engineer and export?',
        a: 'ZynErdx supports PostgreSQL (including Supabase & Timescale), MySQL, MariaDB, SQLite (and Cloudflare D1), Microsoft SQL Server, CockroachDB, Oracle, and ClickHouse, plus DBML round-tripping.',
    },
    {
        q: 'Can I test the ER canvas and collaboration immediately without a database?',
        a: 'Yes! Load either of our preloaded Smart-Query sample schemas—FinTech UPI & Wallet Ledger or Enterprise SaaS Multi-Tenant RBAC—in one click from the landing page or New Diagram picker.',
    },
    {
        q: 'Can I install ZynErdx as a desktop app?',
        a: 'Yes! Click Install beside Team Room in the navbar (or use Chrome Menu → Install page as app) to run ZynErdx as a standalone desktop window.',
    },
];

// Isolated component so phrase ticks never re-render the rest of the landing page
const RotatingHeroPhrase: React.FC = React.memo(() => {
    const [phraseIdx, setPhraseIdx] = useState(0);

    useEffect(() => {
        const id = window.setInterval(() => {
            setPhraseIdx((prev) => (prev + 1) % ROTATING_PHRASES.length);
        }, 5000);
        return () => window.clearInterval(id);
    }, []);

    return (
        <span className="inline-flex h-7 items-center overflow-hidden font-semibold text-violet-600 dark:text-violet-400">
            <AnimatePresence mode="wait">
                <motion.span
                    key={ROTATING_PHRASES[phraseIdx]}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.36, ease: EASE_SMOOTH }}
                >
                    {ROTATING_PHRASES[phraseIdx]}
                </motion.span>
            </AnimatePresence>
        </span>
    );
});
RotatingHeroPhrase.displayName = 'RotatingHeroPhrase';

const prefetchStudio = () => {
    void import('@/pages/editor-page/editor-page');
};

const LandingPageContent: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { theme, effectiveTheme, setTheme } = useTheme();

    const [activeDialect, setActiveDialect] = useState<DatabaseType>(
        DatabaseType.POSTGRESQL
    );
    const [copiedQuery, setCopiedQuery] = useState(false);
    const [copiedModalCode, setCopiedModalCode] = useState(false);
    const [activeHeroTable, setActiveHeroTable] = useState<HeroTableId>(
        'ledger_transactions'
    );
    const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

    // Static room code while open; only changes when user closes (cross/back)
    const [roomModalOpen, setRoomModalOpen] = useState(false);
    const [joinCode, setJoinCode] = useState('');
    const [hostRoomCode, setHostRoomCode] = useState(() => generateRoomCode());
    // Empty / My Saved Diagrams is 1st & default
    const [selectedSample, setSelectedSample] = useState<
        'blank' | SampleSchemaId
    >('blank');
    const [profile, setProfile] = useState(loadStoredProfile);

    // Default `/` to chartdb.io-style crisp light canvas if user hasn't explicitly chosen dark
    useEffect(() => {
        if (theme === 'system') {
            document.documentElement.classList.remove('dark');
        }
    }, [theme, effectiveTheme]);

    // Support direct ?room= links landing on root `/`
    useEffect(() => {
        const roomParam = searchParams.get('room');
        if (roomParam) {
            navigate(`/studio?room=${encodeURIComponent(roomParam)}`, {
                replace: true,
            });
        }
    }, [searchParams, navigate]);

    const handleRoomModalOpenChange = useCallback((open: boolean) => {
        setRoomModalOpen(open);
        if (!open) {
            setHostRoomCode(generateRoomCode());
            setCopiedModalCode(false);
        }
    }, []);

    // Generate a fresh teammate name & cursor color each time the modal opens
    useEffect(() => {
        if (!roomModalOpen) return;
        setProfile((prev) => {
            const next = {
                ...prev,
                displayName: generateDefaultDisplayName(),
                color: pickRandomAvatarColor(),
            };
            saveStoredProfile(next);
            return next;
        });
    }, [roomModalOpen]);

    const smartQuerySnippet = useMemo(() => {
        const fullQuery = importMetadataScripts[activeDialect]?.() ?? '';
        const lines = fullQuery.trim().split('\n');
        return {
            full: fullQuery,
            preview:
                lines.slice(0, 12).join('\n') +
                (lines.length > 12 ? '\n-- ... (full query copied)' : ''),
        };
    }, [activeDialect]);

    const handleCopyQuery = useCallback(() => {
        if (!smartQuerySnippet.full) return;
        void navigator.clipboard.writeText(smartQuerySnippet.full);
        setCopiedQuery(true);
        setTimeout(() => setCopiedQuery(false), 1800);
    }, [smartQuerySnippet.full]);

    const handleCopyModalRoomCode = useCallback(() => {
        void navigator.clipboard.writeText(hostRoomCode);
        setCopiedModalCode(true);
        setTimeout(() => setCopiedModalCode(false), 1600);
    }, [hostRoomCode]);

    const handleUpdateProfile = useCallback(
        (partial: Partial<{ displayName: string; color: string }>) => {
            setProfile((prev) => {
                const next = { ...prev, ...partial };
                saveStoredProfile(next);
                return next;
            });
        },
        []
    );

    const handleHostRoom = useCallback(() => {
        const sampleQuery =
            selectedSample !== 'blank' ? `&sample=${selectedSample}` : '';
        navigate(
            `/studio?room=${encodeURIComponent(hostRoomCode)}${sampleQuery}`
        );
    }, [hostRoomCode, navigate, selectedSample]);

    const handleJoinRoom = useCallback(
        (e: React.FormEvent) => {
            e.preventDefault();
            if (!isValidRoomCode(joinCode)) return;
            const normalized = normalizeRoomCode(joinCode);
            navigate(`/studio?room=${encodeURIComponent(normalized)}`);
        },
        [joinCode, navigate]
    );

    const toggleTheme = useCallback(() => {
        const isCurrentlyDark =
            document.documentElement.classList.contains('dark');
        setTheme(isCurrentlyDark ? 'light' : 'dark');
    }, [setTheme]);

    const isDarkActive = theme === 'dark';

    const isEdgeHighlighted = (from: HeroTableId, to: HeroTableId) =>
        activeHeroTable === from || activeHeroTable === to;

    const modalRoomShareUrl = useMemo(
        () => getShareableRoomUrl(hostRoomCode),
        [hostRoomCode]
    );

    return (
        <>
            <Helmet>
                <title>
                    ZynErdx — Collaborative Database Reverse-Engineering &amp;
                    ER Studio
                </title>
            </Helmet>

            <div className="min-h-screen overflow-x-clip bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
                {/* Sticky Navbar with chartdb.io 5-segment rainbow bottom border */}
                <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95">
                    <div className="mx-auto flex h-[74px] max-w-[1200px] items-center justify-between px-4 sm:px-6 lg:px-8">
                        <Link to="/" className="flex items-center">
                            <Logo size="md" />
                        </Link>

                        <nav className="hidden items-center gap-7 text-[15px] font-medium text-slate-600 dark:text-slate-300 md:flex">
                            <a
                                href="#smart-query"
                                className="transition-colors hover:text-slate-950 dark:hover:text-white"
                            >
                                Smart Query
                            </a>
                            <a
                                href="#team-rooms"
                                className="transition-colors hover:text-slate-950 dark:hover:text-white"
                            >
                                Team Rooms
                            </a>
                            <a
                                href="#sql-dialects"
                                className="transition-colors hover:text-slate-950 dark:hover:text-white"
                            >
                                SQL Dialects
                            </a>
                            <Link
                                to="/templates"
                                className="transition-colors hover:text-slate-950 dark:hover:text-white"
                            >
                                Examples
                            </Link>
                            <a
                                href="https://github.com/praneethilluru/ZynErdx"
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 transition-colors hover:text-slate-950 dark:hover:text-white"
                            >
                                <Github className="size-4" />
                                ZynErdx
                            </a>
                        </nav>

                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={toggleTheme}
                                aria-label="Toggle theme"
                                className="size-9 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                                {isDarkActive ? (
                                    <Sun className="size-4 text-amber-400" />
                                ) : (
                                    <Moon className="size-4" />
                                )}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setRoomModalOpen(true)}
                                className="hidden h-9 gap-1.5 rounded-lg border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 sm:inline-flex"
                            >
                                <Users className="size-4 text-emerald-500" />
                                Team Room
                            </Button>
                            <InstallAppButton className="hidden h-9 rounded-lg border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 sm:inline-flex" />
                            <Button
                                asChild
                                size="sm"
                                className="h-9 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
                            >
                                <Link
                                    to="/studio"
                                    onMouseEnter={prefetchStudio}
                                    onFocus={prefetchStudio}
                                >
                                    Launch Studio
                                </Link>
                            </Button>
                        </div>
                    </div>
                    {/* Signature chartdb.io 5-segment rainbow bottom strip */}
                    <div className="grid h-[3px] w-full grid-cols-5">
                        <div className="bg-sky-500" />
                        <div className="bg-pink-500" />
                        <div className="bg-indigo-400" />
                        <div className="bg-orange-400" />
                        <div className="bg-emerald-500" />
                    </div>
                </header>

                <main>
                    {/* Asymmetric 2-Column Hero Section (modeled after chartdb.io) */}
                    <section className="mx-auto max-w-[1200px] px-4 pb-14 pt-12 sm:px-6 md:pb-20 md:pt-16 lg:px-8">
                        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
                            {/* Left Text Column */}
                            <motion.div
                                initial={{ opacity: 0, y: 14 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                    duration: 0.45,
                                    ease: EASE_SMOOTH,
                                }}
                            >
                                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                                    <Sparkles className="size-3.5 text-emerald-500" />
                                    <span>
                                        1-Click Smart Query Import &bull;
                                        Zero-Login Team Rooms &bull;
                                        Multi-Dialect SQL
                                    </span>
                                </div>

                                <h1 className="font-primary text-4xl font-extrabold leading-[1.1] tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[52px]">
                                    Reverse-engineer any database in seconds.{' '}
                                    <span className="block bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent dark:from-emerald-400 dark:to-cyan-400">
                                        Collaborate with your team live.
                                    </span>
                                </h1>

                                <div className="mt-4 flex flex-wrap items-center gap-1.5 text-lg font-medium text-slate-600 dark:text-slate-300 sm:text-xl">
                                    <span>DB diagram editor for</span>
                                    <RotatingHeroPhrase />
                                </div>

                                <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
                                    Run a single read-only Smart Query on
                                    PostgreSQL, MySQL, SQLite, Supabase, or SQL
                                    Server, paste the JSON output to generate an
                                    interactive ER diagram, and invite teammates
                                    via{' '}
                                    <strong className="font-semibold text-slate-900 dark:text-slate-100">
                                        6-character Room Code, direct link, or
                                        QR code
                                    </strong>{' '}
                                    with zero accounts required.
                                </p>

                                {/* CTA Row */}
                                <div className="mt-7 flex flex-wrap items-center gap-3">
                                    <Button
                                        asChild
                                        size="lg"
                                        className="h-12 rounded-xl bg-slate-950 px-6 text-[15px] font-semibold text-white shadow-md transition-transform hover:scale-[1.02] hover:bg-slate-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                                    >
                                        <Link
                                            to="/studio"
                                            onMouseEnter={prefetchStudio}
                                            onFocus={prefetchStudio}
                                            className="gap-2"
                                        >
                                            Open Diagram Studio
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </Button>

                                    <Button
                                        type="button"
                                        size="lg"
                                        variant="outline"
                                        onClick={() => setRoomModalOpen(true)}
                                        className="h-12 gap-2 rounded-xl border-slate-200 bg-white px-5 text-[15px] font-semibold text-slate-900 shadow-sm transition-transform hover:scale-[1.02] hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                                    >
                                        <Users className="size-4 text-emerald-500" />
                                        Create / Join Team Room
                                    </Button>

                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                                        <CheckCircle2 className="size-4 text-emerald-500" />
                                        No login required
                                    </span>
                                </div>

                                <p className="mt-4 text-sm font-bold text-slate-900 dark:text-slate-100">
                                    All without database access
                                </p>

                                {/* Instant Sample Schema Quick Links */}
                                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                    <span>Quick sample:</span>
                                    {SAMPLE_SCHEMAS.map((sample) => (
                                        <Link
                                            key={sample.id}
                                            to={`/studio?sample=${sample.id}`}
                                            onMouseEnter={prefetchStudio}
                                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-800 transition-colors hover:border-emerald-500/50 hover:bg-emerald-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                                        >
                                            <span
                                                className="size-2 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        sample.accentColor,
                                                }}
                                            />
                                            {sample.shortLabel}
                                        </Link>
                                    ))}
                                </div>
                            </motion.div>

                            {/* Right Column: Dark-Mode Embedded Interactive ER Canvas */}
                            <motion.div
                                initial={{ opacity: 0, y: 14 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                    duration: 0.5,
                                    delay: 0.08,
                                    ease: EASE_SMOOTH,
                                }}
                                className="relative"
                            >
                                <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0d1117] p-5 text-slate-100 shadow-2xl">
                                    <div className="mb-4 flex items-center justify-between">
                                        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                                            <span className="size-2 rounded-full bg-emerald-400" />
                                            <span>fintech_upi_ledger</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setRoomModalOpen(true)
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25"
                                        >
                                            <span className="size-1.5 rounded-full bg-emerald-400" />
                                            Room: {hostRoomCode}
                                        </button>
                                    </div>

                                    {/* Dotted Dark Canvas with Color-Coded Tables & Relationship Edges */}
                                    <div className="relative rounded-xl border border-slate-800/80 bg-[radial-gradient(#1e293b_1px,transparent_1px)] p-4 [background-size:18px_18px]">
                                        <svg
                                            viewBox="0 0 500 320"
                                            className="pointer-events-none absolute inset-0 hidden size-full sm:block"
                                            preserveAspectRatio="none"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M 190 82 C 235 82, 235 72, 275 72"
                                                fill="none"
                                                stroke={
                                                    isEdgeHighlighted(
                                                        'users',
                                                        'wallet_accounts'
                                                    )
                                                        ? '#10B981'
                                                        : '#475569'
                                                }
                                                strokeWidth={
                                                    isEdgeHighlighted(
                                                        'users',
                                                        'wallet_accounts'
                                                    )
                                                        ? 2.2
                                                        : 1.4
                                                }
                                                strokeDasharray="5 4"
                                            />
                                            <path
                                                d="M 380 145 C 380 185, 360 190, 360 215"
                                                fill="none"
                                                stroke={
                                                    isEdgeHighlighted(
                                                        'wallet_accounts',
                                                        'ledger_transactions'
                                                    )
                                                        ? '#06B6D4'
                                                        : '#475569'
                                                }
                                                strokeWidth={
                                                    isEdgeHighlighted(
                                                        'wallet_accounts',
                                                        'ledger_transactions'
                                                    )
                                                        ? 2.2
                                                        : 1.4
                                                }
                                                strokeDasharray="5 4"
                                            />
                                            <path
                                                d="M 275 125 C 230 140, 225 225, 190 235"
                                                fill="none"
                                                stroke={
                                                    isEdgeHighlighted(
                                                        'wallet_accounts',
                                                        'upi_handles'
                                                    )
                                                        ? '#A78BFA'
                                                        : '#475569'
                                                }
                                                strokeWidth={
                                                    isEdgeHighlighted(
                                                        'wallet_accounts',
                                                        'upi_handles'
                                                    )
                                                        ? 2.2
                                                        : 1.4
                                                }
                                                strokeDasharray="5 4"
                                            />
                                        </svg>

                                        <div className="relative z-10 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setActiveHeroTable('users')
                                                }
                                                className={cn(
                                                    'rounded-lg border bg-[#161b22] text-left transition-all',
                                                    activeHeroTable === 'users'
                                                        ? 'border-emerald-500 ring-1 ring-emerald-500'
                                                        : 'border-slate-700/80 hover:border-slate-600'
                                                )}
                                            >
                                                <div className="h-1 rounded-t-lg bg-emerald-500" />
                                                <div className="border-b border-slate-800 px-2.5 py-1.5 text-xs font-bold">
                                                    users
                                                </div>
                                                <div className="divide-y divide-slate-800/70 font-mono text-[10px]">
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span className="flex items-center gap-1 text-amber-300">
                                                            <KeyRound className="size-2.5" />
                                                            id
                                                        </span>
                                                        <span className="text-slate-400">
                                                            uuid
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span>phone_e164</span>
                                                        <span className="text-slate-400">
                                                            varchar
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span>kyc_tier</span>
                                                        <span className="text-slate-400">
                                                            varchar
                                                        </span>
                                                    </div>
                                                </div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setActiveHeroTable(
                                                        'wallet_accounts'
                                                    )
                                                }
                                                className={cn(
                                                    'rounded-lg border bg-[#161b22] text-left transition-all',
                                                    activeHeroTable ===
                                                        'wallet_accounts'
                                                        ? 'border-teal-400 ring-1 ring-teal-400'
                                                        : 'border-slate-700/80 hover:border-slate-600'
                                                )}
                                            >
                                                <div className="h-1 rounded-t-lg bg-teal-400" />
                                                <div className="flex items-center justify-between border-b border-slate-800 px-2.5 py-1.5 text-xs font-bold">
                                                    <span>wallet_accounts</span>
                                                    <span className="rounded bg-amber-500/20 px-1 text-[9px] text-amber-300">
                                                        1 note
                                                    </span>
                                                </div>
                                                <div className="divide-y divide-slate-800/70 font-mono text-[10px]">
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span className="flex items-center gap-1 text-amber-300">
                                                            <KeyRound className="size-2.5" />
                                                            id
                                                        </span>
                                                        <span className="text-slate-400">
                                                            uuid
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span>user_id</span>
                                                        <span className="text-slate-400">
                                                            uuid FK
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span>
                                                            available_balance
                                                        </span>
                                                        <span className="text-slate-400">
                                                            numeric
                                                        </span>
                                                    </div>
                                                </div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setActiveHeroTable(
                                                        'upi_handles'
                                                    )
                                                }
                                                className={cn(
                                                    'rounded-lg border bg-[#161b22] text-left transition-all',
                                                    activeHeroTable ===
                                                        'upi_handles'
                                                        ? 'border-violet-400 ring-1 ring-violet-400'
                                                        : 'border-slate-700/80 hover:border-slate-600'
                                                )}
                                            >
                                                <div className="h-1 rounded-t-lg bg-violet-400" />
                                                <div className="border-b border-slate-800 px-2.5 py-1.5 text-xs font-bold">
                                                    upi_handles
                                                </div>
                                                <div className="divide-y divide-slate-800/70 font-mono text-[10px]">
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span className="flex items-center gap-1 text-amber-300">
                                                            <KeyRound className="size-2.5" />
                                                            id
                                                        </span>
                                                        <span className="text-slate-400">
                                                            uuid
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span>wallet_id</span>
                                                        <span className="text-slate-400">
                                                            uuid FK
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span>vpa_address</span>
                                                        <span className="text-slate-400">
                                                            varchar
                                                        </span>
                                                    </div>
                                                </div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setActiveHeroTable(
                                                        'ledger_transactions'
                                                    )
                                                }
                                                className={cn(
                                                    'rounded-lg border bg-[#161b22] text-left transition-all',
                                                    activeHeroTable ===
                                                        'ledger_transactions'
                                                        ? 'border-cyan-400 ring-1 ring-cyan-400'
                                                        : 'border-slate-700/80 hover:border-slate-600'
                                                )}
                                            >
                                                <div className="h-1 rounded-t-lg bg-cyan-400" />
                                                <div className="flex items-center justify-between border-b border-slate-800 px-2.5 py-1.5 text-xs font-bold">
                                                    <span>
                                                        ledger_transactions
                                                    </span>
                                                    <StickyNote className="size-3 text-amber-400" />
                                                </div>
                                                <div className="divide-y divide-slate-800/70 font-mono text-[10px]">
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span className="flex items-center gap-1 text-amber-300">
                                                            <KeyRound className="size-2.5" />
                                                            id
                                                        </span>
                                                        <span className="text-slate-400">
                                                            uuid
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between px-2.5 py-1">
                                                        <span>utr_number</span>
                                                        <span className="text-slate-400">
                                                            varchar
                                                        </span>
                                                    </div>
                                                    <div className="px-2.5 py-1 text-[10px] text-amber-300/90">
                                                        Note: Add composite
                                                        index
                                                    </div>
                                                </div>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                                        <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 font-medium text-slate-300">
                                            Powered by{' '}
                                            <strong className="text-emerald-400">
                                                ZynErdx
                                            </strong>
                                        </span>
                                        <Link
                                            to="/studio?sample=fintech-upi"
                                            onMouseEnter={prefetchStudio}
                                            className="inline-flex items-center gap-1 font-medium text-cyan-400 hover:underline"
                                        >
                                            Open interactive canvas
                                            <ArrowRight className="size-3" />
                                        </Link>
                                    </div>
                                </div>

                                <div className="mt-2.5 hidden items-center gap-2 pl-2 text-xs font-medium text-slate-500 dark:text-slate-400 lg:flex">
                                    <svg
                                        width="28"
                                        height="22"
                                        viewBox="0 0 28 22"
                                        fill="none"
                                        className="-mt-3 text-sky-500"
                                        aria-hidden="true"
                                    >
                                        <path
                                            d="M2 18C10 18 18 14 23 4M23 4L17 6M23 4L25 10"
                                            stroke="currentColor"
                                            strokeWidth="1.8"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                    <span>
                                        Interactive ER preview &bull; Click any
                                        table!
                                    </span>
                                </div>
                            </motion.div>
                        </div>
                    </section>

                    {/* Engine Strip */}
                    <section className="border-y border-slate-100 bg-slate-50/70 py-8 dark:border-slate-800/80 dark:bg-slate-900/40">
                        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
                            <p className="text-center text-xs font-semibold uppercase tracking-widest text-slate-400">
                                Built for engineering teams across every SQL
                                dialect
                            </p>
                            <div className="mt-5 flex flex-wrap items-center justify-center gap-6 sm:gap-10">
                                {SUPPORTED_DATABASES.slice(0, 7).map((db) => (
                                    <div
                                        key={db.type}
                                        className="flex items-center gap-2 opacity-85 transition-opacity hover:opacity-100"
                                    >
                                        <img
                                            src={
                                                databaseSecondaryLogoMap[
                                                    db.type
                                                ]
                                            }
                                            alt={
                                                databaseTypeToLabelMap[db.type]
                                            }
                                            className="size-6 object-contain"
                                        />
                                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                            {databaseTypeToLabelMap[db.type]}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* 2 Stacked Vibrant Full-Width Cards */}
                    <section
                        id="smart-query"
                        className="mx-auto max-w-[1200px] space-y-8 px-4 py-16 sm:px-6 lg:px-8"
                    >
                        {/* Card 1: Vibrant Magenta/Coral-Pink Card (Smart Query 1-Click Import) */}
                        <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-3xl bg-gradient-to-br from-[#ff0f6b] via-[#ec4899] to-[#fb7185] p-8 text-white shadow-xl lg:grid-cols-2 lg:p-12">
                            <div>
                                <span className="inline-block rounded-full bg-white/20 px-3 py-1 font-mono text-xs font-semibold">
                                    01 // Smart Query Reverse-Engineering
                                </span>
                                <h2 className="mt-4 font-primary text-3xl font-extrabold tracking-tight sm:text-4xl">
                                    ZynErdx{' '}
                                    <span className="text-slate-950/90">
                                        Smart Query
                                    </span>
                                </h2>
                                <p className="mt-3 text-base leading-relaxed text-white/90">
                                    Visualize databases instantly in your
                                    browser. Run a single read-only catalog
                                    query, paste the JSON output, and inspect
                                    every table, foreign key, index, and view in
                                    15 seconds.
                                </p>

                                <div className="mt-5 flex flex-wrap gap-1.5">
                                    {SMART_QUERY_DIALECTS.map((dialect) => {
                                        const isActive =
                                            activeDialect === dialect;
                                        return (
                                            <button
                                                key={dialect}
                                                type="button"
                                                onClick={() =>
                                                    setActiveDialect(dialect)
                                                }
                                                className={cn(
                                                    'rounded-full px-3 py-1 font-mono text-xs font-semibold transition-colors',
                                                    isActive
                                                        ? 'bg-slate-950 text-white'
                                                        : 'bg-white/20 text-white hover:bg-white/30'
                                                )}
                                            >
                                                {
                                                    databaseTypeToLabelMap[
                                                        dialect
                                                    ]
                                                }
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="mt-6 flex flex-wrap items-center gap-3">
                                    <Button
                                        type="button"
                                        onClick={handleCopyQuery}
                                        className="h-10 gap-2 rounded-full bg-slate-950 px-5 font-semibold text-white hover:bg-slate-800"
                                    >
                                        {copiedQuery ? (
                                            <>
                                                <Check className="size-4 text-emerald-400" />
                                                Copied Query
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="size-4" />
                                                Copy Smart Query
                                            </>
                                        )}
                                    </Button>
                                    <Button
                                        asChild
                                        className="h-10 rounded-full bg-white px-5 font-semibold text-slate-950 hover:bg-slate-100"
                                    >
                                        <Link
                                            to="/studio"
                                            onMouseEnter={prefetchStudio}
                                        >
                                            Open Studio
                                        </Link>
                                    </Button>
                                </div>
                            </div>

                            {/* Framed Dark Query Terminal */}
                            <div className="overflow-hidden rounded-2xl border border-white/20 bg-slate-950/95 p-4 shadow-2xl">
                                <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2 text-xs text-slate-400">
                                    <span className="flex items-center gap-2 font-mono">
                                        <Terminal className="size-3.5 text-emerald-400" />
                                        smart_query_
                                        {activeDialect.toLowerCase()}.sql
                                    </span>
                                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                                        READ-ONLY
                                    </span>
                                </div>
                                <pre className="max-h-56 overflow-auto font-mono text-xs leading-relaxed text-emerald-300/95">
                                    <code>{smartQuerySnippet.preview}</code>
                                </pre>
                            </div>
                        </div>

                        {/* Card 2: Periwinkle Blue Card (Zero-Login Team Rooms) */}
                        <div
                            id="team-rooms"
                            className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-3xl bg-gradient-to-br from-[#6f92ff] via-[#7c9dff] to-[#5b7cfa] p-8 text-white shadow-xl lg:grid-cols-2 lg:p-12"
                        >
                            <div>
                                <span className="inline-block rounded-full bg-white/20 px-3 py-1 font-mono text-xs font-semibold">
                                    02 // Zero-Login Real-Time Team Rooms
                                </span>
                                <h2 className="mt-4 font-primary text-3xl font-extrabold tracking-tight sm:text-4xl">
                                    Collaborate via Code, Link &amp; QR
                                </h2>
                                <p className="mt-3 text-base leading-relaxed text-white/95">
                                    Invite teammates into your live ER canvas
                                    instantly using a 6-character room code,
                                    shareable URL, or scannable SVG QR code.
                                    Synchronize table positions, live cursors,
                                    room chat, and pinned table review notes via
                                    Yjs WebRTC and BroadcastChannel.
                                </p>
                                <div className="mt-6 flex flex-wrap items-center gap-3">
                                    <Button
                                        type="button"
                                        onClick={() => setRoomModalOpen(true)}
                                        className="h-10 gap-2 rounded-full bg-white px-5 font-semibold text-slate-950 shadow hover:bg-slate-100"
                                    >
                                        <Users className="size-4 text-indigo-600" />
                                        Create / Join Team Room
                                    </Button>
                                    <Button
                                        asChild
                                        className="h-10 gap-2 rounded-full bg-slate-950/90 px-5 font-semibold text-white hover:bg-slate-950"
                                    >
                                        <a
                                            href="https://github.com/praneethilluru/ZynErdx"
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <Github className="size-4" />
                                            ZynErdx on GitHub
                                        </a>
                                    </Button>
                                </div>
                            </div>

                            {/* Framed Room Card with Static Code & Scannable QR */}
                            <div className="rounded-2xl border border-white/30 bg-white p-5 text-slate-900 shadow-2xl">
                                <div className="flex flex-col items-center justify-between gap-5 sm:flex-row">
                                    <div className="flex-1">
                                        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                                            <span className="size-2 rounded-full bg-emerald-500" />
                                            Zero-Login Session
                                        </div>
                                        <div className="mt-3 font-mono text-xs uppercase tracking-wider text-slate-500">
                                            Room Code
                                        </div>
                                        <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 font-mono text-2xl font-extrabold tracking-widest text-slate-950">
                                            {hostRoomCode}
                                        </div>
                                        <p className="mt-2 text-xs text-slate-500">
                                            Stays steady while open; refreshes
                                            when you close or back out of the
                                            room dialog.
                                        </p>
                                    </div>
                                    <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                                        <QRCodeSVG
                                            value={modalRoomShareUrl}
                                            size={108}
                                            level="M"
                                        />
                                        <span className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                            <QrCode className="size-3 text-emerald-600" />
                                            Scan to Join
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Pastel Bento Feature Grid on Cool Light-Slate Band (#f0f4fa) */}
                    <section className="bg-[#f0f4fa] py-20 dark:bg-slate-900/50">
                        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
                            <div className="text-center">
                                <span className="inline-block rounded-full border border-slate-300 bg-white px-4 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                    Packed with features
                                </span>
                                <h2 className="mt-4 font-primary text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                                    Database Schema Diagrams
                                </h2>
                                <p className="mt-2 text-base text-slate-500 dark:text-slate-400">
                                    Ready to get started?
                                </p>
                            </div>

                            <div className="mt-12 space-y-5">
                                {/* Top Full-Width Soft Lime Card */}
                                <div className="rounded-3xl bg-[#eafad2] p-8 text-center text-slate-900 shadow-sm dark:bg-lime-950/35 dark:text-slate-100">
                                    <div className="inline-flex items-center gap-2.5">
                                        <span className="flex size-10 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-slate-900">
                                            <Layers className="size-5 text-emerald-600" />
                                        </span>
                                        <span className="rounded-full bg-slate-950 px-3 py-1 text-xs font-semibold text-white">
                                            2 Preloaded Schemas
                                        </span>
                                    </div>
                                    <h3 className="mt-4 font-primary text-2xl font-extrabold">
                                        FinTech UPI Ledger &amp; SaaS
                                        Multi-Tenant RBAC
                                    </h3>
                                    <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-700 dark:text-slate-300">
                                        Test Smart Query visualization and
                                        multi-tab Team Room collaboration in one
                                        click with two realistic production
                                        schemas.
                                    </p>
                                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                                        {SAMPLE_SCHEMAS.map((sample) => (
                                            <Link
                                                key={sample.id}
                                                to={`/studio?sample=${sample.id}`}
                                                onMouseEnter={prefetchStudio}
                                                className="inline-flex items-center gap-2 rounded-xl border border-slate-900/10 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition-transform hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 dark:text-white"
                                            >
                                                <span>{sample.name}</span>
                                                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                                    {sample.tableCount} tables
                                                </span>
                                                <ArrowRight className="size-4 text-emerald-600" />
                                            </Link>
                                        ))}
                                    </div>
                                </div>

                                {/* 6 Pastel Bento Cards */}
                                <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                                    {[
                                        {
                                            bg: 'bg-[#ede9fe] dark:bg-violet-950/35',
                                            tag: 'Fast',
                                            title: 'Instant Import & ⌘K Jump',
                                            desc: 'Single Smart Query import plus Ctrl/Cmd+K Command Palette to jump to any table.',
                                            icon: Search,
                                            iconColor: 'text-violet-600',
                                        },
                                        {
                                            bg: 'bg-[#d5f7ee] dark:bg-teal-950/35',
                                            tag: 'Simple',
                                            title: 'Export SQL DDL',
                                            desc: 'Generate clean DDL migration scripts in your target SQL dialect.',
                                            icon: FileCode2,
                                            iconColor: 'text-teal-600',
                                        },
                                        {
                                            bg: 'bg-[#fef3c7] dark:bg-amber-950/35',
                                            tag: 'Easy',
                                            title: 'DBML Live Editor',
                                            desc: 'Write or edit DBML side-by-side and keep your ER canvas synced.',
                                            icon: Code2,
                                            iconColor: 'text-amber-600',
                                        },
                                        {
                                            bg: 'bg-[#fce7f3] dark:bg-pink-950/35',
                                            tag: 'Collaborative',
                                            title: 'Team Rooms & Live Chat',
                                            desc: 'Invite teammates via 6-char code, link, or QR with live cursors & chat.',
                                            icon: Users,
                                            iconColor: 'text-pink-600',
                                        },
                                        {
                                            bg: 'bg-[#ffedd5] dark:bg-orange-950/35',
                                            tag: 'Analyzer',
                                            title: 'Schema Health & Index Linter',
                                            desc: 'Auto-detect missing PKs, unindexed FKs & pin review notes in 1 click.',
                                            icon: Activity,
                                            iconColor: 'text-orange-600',
                                        },
                                        {
                                            bg: 'bg-[#e0f2fe] dark:bg-sky-950/35',
                                            tag: 'Portable',
                                            title: 'PNG, SVG, JSON & PWA App',
                                            desc: 'Export vector diagrams or install ZynErdx directly as a desktop app.',
                                            icon: Download,
                                            iconColor: 'text-sky-600',
                                        },
                                    ].map((card) => (
                                        <div
                                            key={card.title}
                                            className={cn(
                                                'flex flex-col items-center rounded-3xl p-7 text-center text-slate-900 shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:shadow-md dark:text-slate-100',
                                                card.bg
                                            )}
                                        >
                                            <div className="inline-flex items-center gap-2">
                                                <span className="flex size-10 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-slate-900">
                                                    <card.icon
                                                        className={cn(
                                                            'size-5',
                                                            card.iconColor
                                                        )}
                                                    />
                                                </span>
                                                <span className="rounded-full bg-slate-950 px-2.5 py-0.5 text-xs font-semibold text-white">
                                                    {card.tag}
                                                </span>
                                            </div>
                                            <h3 className="mt-4 font-primary text-lg font-extrabold">
                                                {card.title}
                                            </h3>
                                            <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                                                {card.desc}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Import - Edit - Export Minimalist 2x3 Grid */}
                    <section className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 lg:px-8">
                        <div className="text-center">
                            <h2 className="font-primary text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                                Import - Edit - Export &#10024;
                            </h2>
                            <p className="mt-2 text-base text-slate-500 dark:text-slate-400">
                                Ready to get started?
                            </p>
                        </div>

                        <div className="mt-14 grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
                            {[
                                {
                                    icon: Zap,
                                    title: 'Import Instantly',
                                    desc: 'Paste Smart Query JSON, raw SQL DDL, or DBML scripts to auto-arrange tables, cardinalities, and schemas.',
                                    pill: 'SQL',
                                    pillClass:
                                        'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
                                },
                                {
                                    icon: Database,
                                    title: 'Relational DBMS',
                                    desc: 'Full support for PostgreSQL, MySQL, MariaDB, SQLite, SQL Server, CockroachDB, Oracle, and ClickHouse.',
                                    pill: 'DB',
                                    pillClass:
                                        'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
                                },
                                {
                                    icon: Users,
                                    title: 'Follow & Ping Teammates',
                                    desc: 'Track colored multiplayer cursors in real time, chat in room, and ping everyone to jump to your viewport.',
                                    pill: 'WebRTC',
                                    pillClass:
                                        'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
                                },
                                {
                                    icon: LayoutGrid,
                                    title: 'Preloaded Examples',
                                    desc: 'Start immediately with FinTech UPI & Wallet Ledger, SaaS Multi-Tenant RBAC, or community templates.',
                                    pill: 'Samples',
                                    pillClass:
                                        'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
                                },
                                {
                                    icon: Pencil,
                                    title: 'Visual Canvas, DBML & ⌘K',
                                    desc: 'Filter tables by schema or area, run Command Palette actions, and lint missing FK indexes.',
                                    pill: 'Editor',
                                    pillClass:
                                        'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
                                },
                                {
                                    icon: Share2,
                                    title: 'Code, Link, QR & Desktop PWA',
                                    desc: 'Spin up a 6-character room code with SVG QR sharing or install ZynErdx as a Chrome desktop app.',
                                    pill: 'Share',
                                    pillClass:
                                        'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
                                },
                            ].map((item) => (
                                <div key={item.title} className="flex gap-4">
                                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                                        <item.icon className="size-5 text-slate-800 dark:text-slate-200" />
                                    </div>
                                    <div>
                                        <h3 className="font-primary text-lg font-bold text-slate-950 dark:text-white">
                                            {item.title}
                                        </h3>
                                        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                                            {item.desc}
                                        </p>
                                        <span
                                            className={cn(
                                                'mt-2 inline-block rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold',
                                                item.pillClass
                                            )}
                                        >
                                            {item.pill}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Supported Databases Grid */}
                    <section
                        id="sql-dialects"
                        className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8"
                    >
                        <div className="text-center">
                            <span className="inline-block rounded-full border border-slate-300 bg-white px-4 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                                DBs
                            </span>
                            <h2 className="mt-4 font-primary text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                                Supports
                            </h2>
                            <p className="mt-2 text-base text-slate-500 dark:text-slate-400">
                                Design for your Database &amp; Cloud
                                Data-Warehouse
                            </p>
                        </div>

                        <div className="mt-12 grid grid-cols-2 gap-5 sm:grid-cols-4">
                            {SUPPORTED_DATABASES.map((db) => (
                                <div
                                    key={db.type}
                                    className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                                >
                                    <div className="flex size-14 items-center justify-center rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
                                        <img
                                            src={
                                                databaseSecondaryLogoMap[
                                                    db.type
                                                ]
                                            }
                                            alt={
                                                databaseTypeToLabelMap[db.type]
                                            }
                                            className="size-8 object-contain"
                                        />
                                    </div>
                                    <span className="mt-4 font-primary text-base font-bold text-slate-950 dark:text-white">
                                        {databaseTypeToLabelMap[db.type]}
                                    </span>
                                    <span className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                                        <span className="size-2 rounded-full bg-emerald-400" />
                                        Ready
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Frequently Asked Questions */}
                    <section className="mx-auto max-w-[920px] px-4 py-16 sm:px-6 lg:px-8">
                        <h2 className="text-center font-primary text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                            Frequently Asked Questions
                        </h2>

                        <div className="mt-10 space-y-2.5 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                            {FAQS.map((faq, idx) => {
                                const isOpen = openFaqIdx === idx;
                                return (
                                    <div
                                        key={faq.q}
                                        className="overflow-hidden rounded-xl bg-[#f5f6f8] dark:bg-slate-800/60"
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setOpenFaqIdx(
                                                    isOpen ? null : idx
                                                )
                                            }
                                            className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base"
                                        >
                                            <span>{faq.q}</span>
                                            {isOpen ? (
                                                <Minus className="size-4 shrink-0 text-slate-500" />
                                            ) : (
                                                <Plus className="size-4 shrink-0 text-slate-500" />
                                            )}
                                        </button>
                                        {isOpen && (
                                            <p className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                                {faq.a}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {/* Pre-Footer CTA Band */}
                    <section className="mx-auto max-w-[1100px] px-4 py-14 sm:px-6 lg:px-8">
                        <div className="flex flex-col items-center justify-between gap-6 border-t border-slate-100 pt-12 dark:border-slate-800 sm:flex-row">
                            <h2 className="font-primary text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                                Ready to get started?
                            </h2>
                            <div className="flex items-center gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setRoomModalOpen(true)}
                                    className="h-11 rounded-xl border-slate-200 px-5 font-semibold"
                                >
                                    Create / Join Room
                                </Button>
                                <Button
                                    asChild
                                    size="lg"
                                    className="h-11 rounded-xl bg-slate-950 px-6 font-semibold text-white shadow-md hover:bg-slate-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                                >
                                    <Link
                                        to="/studio"
                                        onMouseEnter={prefetchStudio}
                                    >
                                        Get Started
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </section>
                </main>

                {/* Footer */}
                <footer className="border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
                    <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
                        <div className="flex flex-col justify-between gap-8 md:flex-row">
                            <div className="max-w-sm">
                                <Logo size="md" />
                                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                                    Instantly reverse-engineer your database
                                    schema, generate interactive ER diagrams,
                                    and collaborate live with your team.
                                </p>
                                <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300">
                                    <span className="size-2 rounded-full bg-emerald-500" />
                                    All Systems Operational
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
                                <div className="space-y-2.5">
                                    <div className="font-semibold text-slate-950 dark:text-white">
                                        Studio
                                    </div>
                                    <Link
                                        to="/studio"
                                        onMouseEnter={prefetchStudio}
                                        className="block text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                                    >
                                        Diagram Editor
                                    </Link>
                                    <Link
                                        to="/studio?sample=fintech-upi"
                                        onMouseEnter={prefetchStudio}
                                        className="block text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                                    >
                                        FinTech UPI Sample
                                    </Link>
                                    <Link
                                        to="/studio?sample=saas-rbac"
                                        onMouseEnter={prefetchStudio}
                                        className="block text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                                    >
                                        SaaS RBAC Sample
                                    </Link>
                                </div>
                                <div className="space-y-2.5">
                                    <div className="font-semibold text-slate-950 dark:text-white">
                                        Resources
                                    </div>
                                    <Link
                                        to="/examples"
                                        className="block text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                                    >
                                        Examples
                                    </Link>
                                    <Link
                                        to="/templates"
                                        className="block text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                                    >
                                        Templates
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => setRoomModalOpen(true)}
                                        className="block text-left text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                                    >
                                        Team Rooms
                                    </button>
                                </div>
                                <div className="space-y-2.5">
                                    <div className="font-semibold text-slate-950 dark:text-white">
                                        Open Source
                                    </div>
                                    <a
                                        href="https://github.com/praneethilluru/ZynErdx"
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                                    >
                                        <Github className="size-4" />
                                        ZynErdx
                                    </a>
                                </div>
                            </div>
                        </div>

                        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200/80 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row">
                            <span>
                                ZynErdx &copy; 2026 &bull; Engineered by{' '}
                                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                                    Praneeth Reddy Illuru
                                </strong>
                            </span>
                            <a
                                href="https://github.com/praneethilluru/ZynErdx"
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-slate-900 dark:hover:text-white"
                            >
                                github.com/praneethilluru/ZynErdx
                            </a>
                        </div>
                    </div>
                </footer>
            </div>

            {/* Landing Quick Create / Join Team Room Modal (With QR code & Empty/Saved 1st) */}
            <Dialog
                open={roomModalOpen}
                onOpenChange={handleRoomModalOpenChange}
            >
                <DialogContent className="sm:max-w-[600px]" showClose>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 font-primary text-lg font-bold">
                            <Users className="size-5 text-emerald-500" />
                            Create or Join a Team Room
                        </DialogTitle>
                        <DialogDescription>
                            Collaborate live in the ER studio with zero accounts
                            required.
                        </DialogDescription>
                    </DialogHeader>

                    {/* Profile Picker */}
                    <div className="rounded-lg border bg-muted/30 p-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex-1">
                                <Label
                                    htmlFor="landing-collab-name"
                                    className="text-xs text-muted-foreground"
                                >
                                    Your Name
                                </Label>
                                <Input
                                    id="landing-collab-name"
                                    value={profile.displayName}
                                    onChange={(e) =>
                                        handleUpdateProfile({
                                            displayName: e.target.value,
                                        })
                                    }
                                    className="mt-1 h-8 text-sm"
                                    maxLength={28}
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-muted-foreground">
                                    Cursor Color
                                </Label>
                                <div className="mt-1.5 flex items-center gap-1.5">
                                    {COLLAB_AVATAR_COLORS.map((color) => (
                                        <button
                                            key={color}
                                            type="button"
                                            onClick={() =>
                                                handleUpdateProfile({ color })
                                            }
                                            aria-label={`Pick color ${color}`}
                                            className={cn(
                                                'size-5 rounded-full border-2 transition-transform hover:scale-110',
                                                profile.color === color
                                                    ? 'border-foreground scale-110'
                                                    : 'border-transparent'
                                            )}
                                            style={{ backgroundColor: color }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {/* Create New Room (Single Steady Code + QR Code + Empty/My Saved 1st) */}
                        <div className="flex flex-col justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                            <div>
                                <div className="flex items-center justify-between">
                                    <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                        Your Room Code
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleCopyModalRoomCode}
                                        className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                                    >
                                        {copiedModalCode ? (
                                            <>
                                                <Check className="size-3" />
                                                COPIED
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="size-3" />
                                                COPY
                                            </>
                                        )}
                                    </button>
                                </div>

                                <div className="mt-2 flex items-center gap-3">
                                    <div className="flex-1 rounded-md border bg-background px-2.5 py-2 text-center font-mono text-base font-bold tracking-widest">
                                        {hostRoomCode}
                                    </div>
                                    <div className="shrink-0 rounded-md border bg-white p-1.5 shadow-sm">
                                        <QRCodeSVG
                                            value={modalRoomShareUrl}
                                            size={60}
                                            level="L"
                                        />
                                    </div>
                                </div>

                                <div className="mt-3">
                                    <Label className="text-[11px] text-muted-foreground">
                                        Initial Schema
                                    </Label>
                                    <div className="mt-1 flex flex-col gap-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSelectedSample('blank')
                                            }
                                            className={cn(
                                                'rounded border px-2 py-1 text-left text-[11px] font-medium transition-colors',
                                                selectedSample === 'blank'
                                                    ? 'border-emerald-500 bg-emerald-500/15 text-foreground'
                                                    : 'bg-background/60 text-muted-foreground hover:text-foreground'
                                            )}
                                        >
                                            Empty / My Saved Diagrams
                                        </button>
                                        {SAMPLE_SCHEMAS.map((s) => (
                                            <button
                                                key={s.id}
                                                type="button"
                                                onClick={() =>
                                                    setSelectedSample(s.id)
                                                }
                                                className={cn(
                                                    'flex items-center gap-1.5 rounded border px-2 py-1 text-left text-[11px] font-medium transition-colors',
                                                    selectedSample === s.id
                                                        ? 'border-emerald-500 bg-emerald-500/15 text-foreground'
                                                        : 'bg-background/60 text-muted-foreground hover:text-foreground'
                                                )}
                                            >
                                                <Layers className="size-3 shrink-0 text-emerald-500" />
                                                <span className="truncate">
                                                    {s.shortLabel}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <Button
                                type="button"
                                onClick={handleHostRoom}
                                className="mt-4 w-full bg-gradient-to-r from-emerald-500 to-cyan-500 font-semibold text-slate-950 hover:from-emerald-400 hover:to-cyan-400"
                            >
                                Launch Room
                            </Button>
                        </div>

                        {/* Join Existing Room */}
                        <form
                            onSubmit={handleJoinRoom}
                            className="flex flex-col justify-between rounded-xl border bg-card p-4"
                        >
                            <div>
                                <div className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                                    <Link2 className="size-3.5" />
                                    <span>Join by Code</span>
                                </div>
                                <p className="mt-2 text-xs text-muted-foreground">
                                    Enter a 6-character room code shared by your
                                    teammate—or scan their QR code—to sync onto
                                    their live canvas.
                                </p>
                                <Input
                                    value={joinCode}
                                    onChange={(e) =>
                                        setJoinCode(
                                            e.target.value.toUpperCase()
                                        )
                                    }
                                    placeholder="K7M-4Q9"
                                    maxLength={10}
                                    className="mt-3 font-mono text-base uppercase tracking-widest"
                                />
                            </div>
                            <Button
                                type="submit"
                                variant="outline"
                                disabled={!isValidRoomCode(joinCode)}
                                className="mt-4 w-full gap-1.5"
                            >
                                Join Live Canvas
                                <ArrowRight className="size-3.5" />
                            </Button>
                        </form>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
};

export const LandingPage: React.FC = () => (
    <LocalConfigProvider>
        <ThemeProvider>
            <LandingPageContent />
        </ThemeProvider>
    </LocalConfigProvider>
);
