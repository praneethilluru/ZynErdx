import React, { useMemo, useState } from 'react';
import { Button } from '@/components/button/button';
import { useChartDB } from '@/hooks/use-chartdb';
import { analyzeDiagramSchema } from '@/lib/data/schema-analyzer';
import { SchemaInsightsDialog } from '@/dialogs/schema-insights-dialog/schema-insights-dialog';
import { Activity } from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { cn } from '@/lib/utils';

export const SchemaInsightsButton: React.FC = () => {
    const { currentDiagram } = useChartDB();
    const [open, setOpen] = useState(false);

    const report = useMemo(
        () => analyzeDiagramSchema(currentDiagram),
        [currentDiagram]
    );

    const hasTables = (currentDiagram.tables?.length ?? 0) > 0;

    return (
        <>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setOpen(true)}
                        className="h-7 gap-1.5 px-2.5 text-xs font-medium"
                    >
                        <Activity
                            className={cn(
                                'size-3.5',
                                !hasTables
                                    ? 'text-muted-foreground'
                                    : report.score >= 85
                                      ? 'text-emerald-500'
                                      : report.score >= 60
                                        ? 'text-amber-500'
                                        : 'text-rose-500'
                            )}
                        />
                        <span className="hidden 2xl:inline">Insights</span>
                        {hasTables && (
                            <span className="font-mono text-[11px] font-bold">
                                {report.score}%
                            </span>
                        )}
                    </Button>
                </TooltipTrigger>
                <TooltipContent>
                    Schema Health &amp; Missing Index Linter
                </TooltipContent>
            </Tooltip>
            <SchemaInsightsDialog open={open} onOpenChange={setOpen} />
        </>
    );
};
