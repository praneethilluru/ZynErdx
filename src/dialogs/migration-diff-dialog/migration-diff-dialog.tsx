import React, { useEffect, useMemo, useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Button } from '@/components/button/button';
import { useChartDB } from '@/hooks/use-chartdb';
import { useStorage } from '@/hooks/use-storage';
import type { Diagram } from '@/lib/domain/diagram';
import { deepCopy } from '@/lib/utils';
import { computeSchemaMigrationDiff } from '@/lib/data/migration-diff';
import {
    Camera,
    Check,
    Copy,
    Download,
    FileDiff,
    RotateCcw,
} from 'lucide-react';

export interface MigrationDiffDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    baselineSnapshot: Diagram | null;
    onCaptureBaseline: () => void;
}

export const MigrationDiffDialog: React.FC<MigrationDiffDialogProps> = ({
    open,
    onOpenChange,
    baselineSnapshot,
    onCaptureBaseline,
}) => {
    const { currentDiagram } = useChartDB();
    const { listDiagrams } = useStorage();
    const [savedDiagrams, setSavedDiagrams] = useState<Diagram[]>([]);
    const [baselineSourceId, setBaselineSourceId] =
        useState<string>('__snapshot__');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!open) return;
        let cancelled = false;
        void listDiagrams({ includeTables: true }).then((list) => {
            if (!cancelled) {
                setSavedDiagrams(list);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [open, listDiagrams]);

    const effectiveBaseline: Diagram = useMemo(() => {
        if (baselineSourceId !== '__snapshot__') {
            const picked = savedDiagrams.find((d) => d.id === baselineSourceId);
            if (picked) return picked;
        }
        return baselineSnapshot ?? deepCopy(currentDiagram);
    }, [baselineSourceId, savedDiagrams, baselineSnapshot, currentDiagram]);

    const diffResult = useMemo(
        () => computeSchemaMigrationDiff(effectiveBaseline, currentDiagram),
        [effectiveBaseline, currentDiagram]
    );

    const handleCopy = () => {
        void navigator.clipboard.writeText(diffResult.sql);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
    };

    const handleDownload = () => {
        const blob = new Blob([diffResult.sql], {
            type: 'text/sql;charset=utf-8',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(currentDiagram.name || 'migration').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-diff.sql`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="flex max-h-[88vh] w-full flex-col overflow-hidden sm:max-w-[700px]"
                showClose
            >
                <DialogHeader>
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500/20 to-emerald-500/20 text-amber-500">
                                <FileDiff className="size-4" />
                            </div>
                            <div>
                                <DialogTitle className="font-primary text-lg font-bold">
                                    Incremental Migration Diff (ALTER SQL)
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Generate delta ALTER TABLE / CREATE TABLE /
                                    FK migrations from your session snapshot or
                                    another saved diagram.
                                </DialogDescription>
                            </div>
                        </div>
                    </div>
                </DialogHeader>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                            Compare Against:
                        </span>
                        <select
                            value={baselineSourceId}
                            onChange={(e) =>
                                setBaselineSourceId(e.target.value)
                            }
                            aria-label="Baseline diagram to diff against"
                            className="h-8 rounded-md border bg-background px-2.5 text-xs font-semibold text-foreground"
                        >
                            <option value="__snapshot__">
                                Session Snapshot (
                                {baselineSnapshot?.name ?? 'Current'})
                            </option>
                            {savedDiagrams
                                .filter((d) => d.id !== currentDiagram.id)
                                .map((d) => (
                                    <option key={d.id} value={d.id}>
                                        Saved: {d.name} ({d.tables?.length ?? 0}{' '}
                                        tables)
                                    </option>
                                ))}
                        </select>
                    </div>

                    {baselineSourceId === '__snapshot__' && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={onCaptureBaseline}
                            className="h-8 gap-1.5 text-xs"
                        >
                            {baselineSnapshot ? (
                                <>
                                    <RotateCcw className="size-3.5" />
                                    <span>Reset Snapshot to Now</span>
                                </>
                            ) : (
                                <>
                                    <Camera className="size-3.5" />
                                    <span>Capture Snapshot</span>
                                </>
                            )}
                        </Button>
                    )}
                </div>

                {/* Summary stats */}
                <div className="grid grid-cols-5 gap-2 text-center text-xs">
                    <div className="rounded-md border bg-emerald-500/10 px-2 py-1.5">
                        <div className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            +{diffResult.stats.addedTables}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                            New Tables
                        </div>
                    </div>
                    <div className="rounded-md border bg-cyan-500/10 px-2 py-1.5">
                        <div className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-400">
                            +{diffResult.stats.addedColumns}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                            Added Cols
                        </div>
                    </div>
                    <div className="rounded-md border bg-amber-500/10 px-2 py-1.5">
                        <div className="font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
                            ~{diffResult.stats.modifiedColumns}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                            Altered Cols
                        </div>
                    </div>
                    <div className="rounded-md border bg-rose-500/10 px-2 py-1.5">
                        <div className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400">
                            -
                            {diffResult.stats.droppedTables +
                                diffResult.stats.droppedColumns}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                            Dropped
                        </div>
                    </div>
                    <div className="rounded-md border bg-muted/40 px-2 py-1.5">
                        <div className="font-mono text-sm font-bold text-foreground">
                            {diffResult.stats.addedForeignKeys +
                                diffResult.stats.droppedForeignKeys}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                            FK Changes
                        </div>
                    </div>
                </div>

                <div className="flex flex-1 flex-col overflow-hidden rounded-lg border bg-slate-950 text-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
                        <span className="font-mono text-[11px] text-amber-300">
                            migration_diff.sql
                        </span>
                        <div className="flex items-center gap-1.5">
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={handleDownload}
                                className="h-6 gap-1 px-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
                            >
                                <Download className="size-3" />
                                <span>Download</span>
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={handleCopy}
                                className="h-6 gap-1 px-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
                            >
                                {copied ? (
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
                    </div>
                    <pre className="flex-1 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-emerald-200">
                        {diffResult.sql}
                    </pre>
                </div>
            </DialogContent>
        </Dialog>
    );
};
