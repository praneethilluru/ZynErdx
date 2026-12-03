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
import { useCollabOptional } from '@/hooks/use-collab';
import {
    analyzeDiagramSchema,
    type SchemaIssue,
} from '@/lib/data/schema-analyzer';
import {
    Activity,
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    Crosshair,
    Info,
    StickyNote,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SchemaInsightsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export const SchemaInsightsDialog: React.FC<SchemaInsightsDialogProps> = ({
    open,
    onOpenChange,
}) => {
    const { currentDiagram, tables } = useChartDB();
    const collab = useCollabOptional();
    const { setCenter } = useReactFlow();
    const [pinnedIds, setPinnedIds] = useState<Record<string, boolean>>({});

    const report = useMemo(
        () => analyzeDiagramSchema(currentDiagram),
        [currentDiagram]
    );

    const handleFocusTable = (tableId: string) => {
        const target = tables.find((t) => t.id === tableId);
        if (!target) return;
        const width = target.width ?? 250;
        void setCenter(target.x + width / 2, target.y + 120, {
            zoom: 1.05,
            duration: 400,
        });
        onOpenChange(false);
    };

    const handlePinReviewNote = (issue: SchemaIssue) => {
        if (!collab) return;
        collab.addTableAnnotation(issue.tableId, issue.suggestedNote);
        setPinnedIds((prev) => ({ ...prev, [issue.id]: true }));
    };

    const scoreColor =
        report.score >= 85
            ? 'text-emerald-600 dark:text-emerald-400'
            : report.score >= 60
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-rose-600 dark:text-rose-400';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="flex max-h-[88vh] w-full flex-col overflow-hidden sm:max-w-[660px]"
                showClose
            >
                <DialogHeader>
                    <div className="flex items-center justify-between gap-3 pr-6">
                        <div className="flex items-center gap-2.5">
                            <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                                <Activity className="size-5" />
                            </div>
                            <div>
                                <DialogTitle className="font-primary text-lg font-bold">
                                    Schema Health &amp; Index Insights
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Live static analysis for primary keys,
                                    unindexed foreign keys, and table structure.
                                </DialogDescription>
                            </div>
                        </div>
                        <div className="rounded-xl border bg-muted/40 px-3 py-1.5 text-right">
                            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                Health Score
                            </div>
                            <div
                                className={cn(
                                    'font-mono text-xl font-extrabold',
                                    scoreColor
                                )}
                            >
                                {report.score}%
                            </div>
                        </div>
                    </div>
                </DialogHeader>

                {/* Metrics Strip */}
                <div className="grid grid-cols-5 gap-2 rounded-xl border bg-muted/25 p-2.5 text-center">
                    {[
                        { label: 'Tables', value: report.tableCount },
                        { label: 'Columns', value: report.columnCount },
                        { label: 'FKs', value: report.relationshipCount },
                        { label: 'Indexes', value: report.indexCount },
                        { label: 'Views', value: report.viewCount },
                    ].map((stat) => (
                        <div
                            key={stat.label}
                            className="rounded-lg bg-background/80 px-2 py-1.5"
                        >
                            <div className="font-mono text-base font-bold text-foreground">
                                {stat.value}
                            </div>
                            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                {stat.label}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Issues List */}
                <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                    {report.issues.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/5 py-10 text-center">
                            <CheckCircle2 className="size-10 text-emerald-500" />
                            <p className="mt-3 font-primary text-sm font-bold text-foreground">
                                Clean schema! No structural or index warnings
                                detected.
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                All tables have primary keys and foreign keys
                                have covering indexes.
                            </p>
                        </div>
                    ) : (
                        report.issues.map((issue) => (
                            <div
                                key={issue.id}
                                className="flex flex-col justify-between gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center"
                            >
                                <div className="flex items-start gap-2.5">
                                    {issue.severity === 'error' ? (
                                        <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-500" />
                                    ) : issue.severity === 'warning' ? (
                                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                                    ) : (
                                        <Info className="mt-0.5 size-4 shrink-0 text-sky-500" />
                                    )}
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-xs font-bold text-foreground">
                                                {issue.title}
                                            </span>
                                            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                                {issue.tableName}
                                            </span>
                                        </div>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                            {issue.description}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                    {collab && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={Boolean(
                                                pinnedIds[issue.id]
                                            )}
                                            onClick={() =>
                                                handlePinReviewNote(issue)
                                            }
                                            className="h-7 gap-1 px-2 text-[11px]"
                                        >
                                            <StickyNote className="size-3 text-amber-500" />
                                            {pinnedIds[issue.id]
                                                ? 'Pinned'
                                                : 'Pin Note'}
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        onClick={() =>
                                            handleFocusTable(issue.tableId)
                                        }
                                        className="h-7 gap-1 px-2 text-[11px]"
                                    >
                                        <Crosshair className="size-3" />
                                        Focus
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};
