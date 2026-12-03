import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/button/button';
import { useChartDB } from '@/hooks/use-chartdb';
import type { Diagram } from '@/lib/domain/diagram';
import { deepCopy } from '@/lib/utils';
import { computeSchemaMigrationDiff } from '@/lib/data/migration-diff';
import { MigrationDiffDialog } from '@/dialogs/migration-diff-dialog/migration-diff-dialog';
import { FileDiff } from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';

export const MigrationDiffButton: React.FC = () => {
    const { currentDiagram, diagramId } = useChartDB();
    const [open, setOpen] = useState(false);
    const [baseline, setBaseline] = useState<Diagram | null>(null);

    // Capture baseline automatically when switching to a diagram
    useEffect(() => {
        if (!diagramId) return;
        setBaseline(deepCopy(currentDiagram));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [diagramId]);

    const handleCaptureBaseline = useCallback(() => {
        setBaseline(deepCopy(currentDiagram));
    }, [currentDiagram]);

    const diffCount = useMemo(() => {
        if (!baseline) return 0;
        return computeSchemaMigrationDiff(baseline, currentDiagram).stats
            .totalChanges;
    }, [baseline, currentDiagram]);

    return (
        <>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setOpen(true)}
                        className="h-7 gap-1 px-2 text-xs font-medium"
                    >
                        <FileDiff className="size-3.5 text-amber-500" />
                        <span className="hidden 2xl:inline">Diff SQL</span>
                        {diffCount > 0 && (
                            <span className="rounded-full bg-amber-500/20 px-1.5 font-mono text-[10px] font-bold text-amber-600 dark:text-amber-300">
                                {diffCount}
                            </span>
                        )}
                    </Button>
                </TooltipTrigger>
                <TooltipContent>
                    Incremental Schema Migration Diff (ALTER TABLE SQL)
                </TooltipContent>
            </Tooltip>
            <MigrationDiffDialog
                open={open}
                onOpenChange={setOpen}
                baselineSnapshot={baseline}
                onCaptureBaseline={handleCaptureBaseline}
            />
        </>
    );
};
