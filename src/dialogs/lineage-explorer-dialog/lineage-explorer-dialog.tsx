import React, { useMemo, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Button } from '@/components/button/button';
import { useChartDB } from '@/hooks/use-chartdb';
import {
    computeTableBlastRadius,
    findJoinPath,
} from '@/lib/data/schema-lineage';
import {
    ArrowDownRight,
    ArrowRight,
    ArrowUpRight,
    Check,
    Copy,
    Crosshair,
    GitBranch,
    Route,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LineageExplorerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export const LineageExplorerDialog: React.FC<LineageExplorerDialogProps> = ({
    open,
    onOpenChange,
}) => {
    const { currentDiagram, tables } = useChartDB();
    const { setCenter } = useReactFlow();

    const dataTables = useMemo(() => tables.filter((t) => !t.isView), [tables]);

    const [activeTab, setActiveTab] = useState<'impact' | 'join'>('impact');
    const [selectedTableId, setSelectedTableId] = useState<string>('');
    const [fromTableId, setFromTableId] = useState<string>('');
    const [toTableId, setToTableId] = useState<string>('');
    const [copiedSql, setCopiedSql] = useState(false);

    const effectiveSelectedId = useMemo(() => {
        if (
            selectedTableId &&
            dataTables.some((t) => t.id === selectedTableId)
        ) {
            return selectedTableId;
        }
        return dataTables[0]?.id ?? '';
    }, [dataTables, selectedTableId]);

    const effectiveFromId = useMemo(() => {
        if (fromTableId && dataTables.some((t) => t.id === fromTableId)) {
            return fromTableId;
        }
        return dataTables[0]?.id ?? '';
    }, [dataTables, fromTableId]);

    const effectiveToId = useMemo(() => {
        if (toTableId && dataTables.some((t) => t.id === toTableId)) {
            return toTableId;
        }
        return dataTables[dataTables.length > 1 ? 1 : 0]?.id ?? '';
    }, [dataTables, toTableId]);

    const blastReport = useMemo(() => {
        if (!effectiveSelectedId) return null;
        return computeTableBlastRadius(currentDiagram, effectiveSelectedId);
    }, [currentDiagram, effectiveSelectedId]);

    const joinPath = useMemo(() => {
        if (!effectiveFromId || !effectiveToId) return null;
        return findJoinPath(currentDiagram, effectiveFromId, effectiveToId);
    }, [currentDiagram, effectiveFromId, effectiveToId]);

    const handleFocusTable = (tableId: string) => {
        const target = tables.find((t) => t.id === tableId);
        if (!target) return;
        const width = target.width ?? 250;
        void setCenter(target.x + width / 2, target.y + 120, {
            zoom: 1.05,
            duration: 380,
        });
        onOpenChange(false);
    };

    const handleCopySql = () => {
        if (!joinPath?.sqlQuery) return;
        void navigator.clipboard.writeText(joinPath.sqlQuery);
        setCopiedSql(true);
        setTimeout(() => setCopiedSql(false), 1600);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="flex max-h-[88vh] w-full flex-col overflow-hidden sm:max-w-[680px]"
                showClose
            >
                <DialogHeader>
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 text-emerald-500">
                                <GitBranch className="size-4" />
                            </div>
                            <div>
                                <DialogTitle className="font-primary text-lg font-bold">
                                    FK Blast Radius &amp; Join Path Explorer
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Inspect downstream schema impact before
                                    altering tables, or auto-generate optimal
                                    SQL JOIN paths.
                                </DialogDescription>
                            </div>
                        </div>
                    </div>
                </DialogHeader>

                {/* Tab switcher */}
                <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('impact')}
                        className={cn(
                            'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                            activeTab === 'impact'
                                ? 'bg-background text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                        )}
                    >
                        <GitBranch className="size-3.5 text-emerald-500" />
                        <span>Table Blast Radius</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('join')}
                        className={cn(
                            'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                            activeTab === 'join'
                                ? 'bg-background text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                        )}
                    >
                        <Route className="size-3.5 text-cyan-500" />
                        <span>Shortest SQL Join Builder</span>
                    </button>
                </div>

                {dataTables.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                        Add tables and foreign keys on your ER canvas to analyze
                        table impact and join paths.
                    </div>
                ) : activeTab === 'impact' ? (
                    <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-medium text-muted-foreground">
                                    Target Table:
                                </span>
                                <select
                                    value={effectiveSelectedId}
                                    onChange={(e) =>
                                        setSelectedTableId(e.target.value)
                                    }
                                    aria-label="Target table"
                                    className="h-8 rounded-md border bg-background px-2.5 font-mono text-xs font-semibold text-foreground"
                                >
                                    {dataTables.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {blastReport && (
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase',
                                        blastReport.impactLevel === 'high'
                                            ? 'bg-rose-500/15 text-rose-500'
                                            : blastReport.impactLevel ===
                                                'medium'
                                              ? 'bg-amber-500/15 text-amber-500'
                                              : blastReport.impactLevel ===
                                                  'low'
                                                ? 'bg-emerald-500/15 text-emerald-500'
                                                : 'bg-muted text-muted-foreground'
                                    )}
                                >
                                    {blastReport.impactLevel} impact &bull;{' '}
                                    {blastReport.totalReachableTables} linked
                                </span>
                            )}
                        </div>

                        {blastReport && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {/* Upstream Parents */}
                                <div className="rounded-lg border bg-card p-3">
                                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                                        <ArrowUpRight className="size-3.5" />
                                        <span>
                                            Depends On (Upstream{' '}
                                            {blastReport.upstreamHops.length})
                                        </span>
                                    </div>
                                    {blastReport.upstreamHops.length === 0 ? (
                                        <p className="text-xs text-muted-foreground">
                                            Root entity — no upstream foreign
                                            key dependencies.
                                        </p>
                                    ) : (
                                        <div className="space-y-1.5">
                                            {blastReport.upstreamHops.map(
                                                (hop) => (
                                                    <div
                                                        key={`up-${hop.tableId}`}
                                                        className="flex items-center justify-between rounded border bg-background/60 px-2.5 py-1.5 text-xs"
                                                    >
                                                        <div>
                                                            <div className="font-mono font-semibold text-foreground">
                                                                {hop.tableName}
                                                            </div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                hop{' '}
                                                                {hop.distance}{' '}
                                                                &bull; via{' '}
                                                                {hop.viaColumn}{' '}
                                                                &rarr;{' '}
                                                                {
                                                                    hop.referencesColumn
                                                                }
                                                            </div>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() =>
                                                                handleFocusTable(
                                                                    hop.tableId
                                                                )
                                                            }
                                                            className="h-6 px-1.5 text-[11px]"
                                                        >
                                                            <Crosshair className="size-3" />
                                                        </Button>
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Downstream Cascade Targets */}
                                <div className="rounded-lg border bg-card p-3">
                                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                        <ArrowDownRight className="size-3.5" />
                                        <span>
                                            Downstream Impact (
                                            {blastReport.downstreamHops.length})
                                        </span>
                                    </div>
                                    {blastReport.downstreamHops.length === 0 ? (
                                        <p className="text-xs text-muted-foreground">
                                            Leaf table — no child tables
                                            reference this table.
                                        </p>
                                    ) : (
                                        <div className="space-y-1.5">
                                            {blastReport.downstreamHops.map(
                                                (hop) => (
                                                    <div
                                                        key={`down-${hop.tableId}`}
                                                        className="flex items-center justify-between rounded border bg-background/60 px-2.5 py-1.5 text-xs"
                                                    >
                                                        <div>
                                                            <div className="font-mono font-semibold text-foreground">
                                                                {hop.tableName}
                                                            </div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                hop{' '}
                                                                {hop.distance}{' '}
                                                                &bull; FK{' '}
                                                                {hop.viaColumn}{' '}
                                                                &rarr;{' '}
                                                                {
                                                                    hop.referencesColumn
                                                                }
                                                            </div>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() =>
                                                                handleFocusTable(
                                                                    hop.tableId
                                                                )
                                                            }
                                                            className="h-6 px-1.5 text-[11px]"
                                                        >
                                                            <Crosshair className="size-3" />
                                                        </Button>
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
                        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
                            <span className="text-xs font-medium text-muted-foreground">
                                From:
                            </span>
                            <select
                                value={effectiveFromId}
                                onChange={(e) => setFromTableId(e.target.value)}
                                aria-label="Source join table"
                                className="h-8 rounded-md border bg-background px-2.5 font-mono text-xs font-semibold text-foreground"
                            >
                                {dataTables.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>

                            <ArrowRight className="size-3.5 text-muted-foreground" />

                            <span className="text-xs font-medium text-muted-foreground">
                                To:
                            </span>
                            <select
                                value={effectiveToId}
                                onChange={(e) => setToTableId(e.target.value)}
                                aria-label="Target join table"
                                className="h-8 rounded-md border bg-background px-2.5 font-mono text-xs font-semibold text-foreground"
                            >
                                {dataTables.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {joinPath?.found ? (
                            <>
                                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-emerald-500/5 px-3 py-2 text-xs">
                                    {joinPath.tableChain.map((t, idx) => (
                                        <React.Fragment key={`${t.id}-${idx}`}>
                                            {idx > 0 && (
                                                <ArrowRight className="size-3 text-emerald-500" />
                                            )}
                                            <span className="rounded bg-background px-2 py-0.5 font-mono font-semibold text-foreground shadow-sm">
                                                {t.name}
                                            </span>
                                        </React.Fragment>
                                    ))}
                                </div>

                                <div className="rounded-lg border bg-slate-950 p-3 text-slate-100">
                                    <div className="mb-2 flex items-center justify-between">
                                        <span className="font-mono text-[11px] text-cyan-400">
                                            generated_join_query.sql
                                        </span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={handleCopySql}
                                            className="h-6 gap-1 px-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
                                        >
                                            {copiedSql ? (
                                                <>
                                                    <Check className="size-3 text-emerald-400" />
                                                    <span>Copied</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="size-3" />
                                                    <span>Copy SQL</span>
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                    <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-emerald-300">
                                        {joinPath.sqlQuery}
                                    </pre>
                                </div>
                            </>
                        ) : (
                            <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
                                No foreign key path connects those two tables in
                                the current diagram.
                            </div>
                        )}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
};
