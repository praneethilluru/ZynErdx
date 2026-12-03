import React, { useState } from 'react';
import { Button } from '@/components/button/button';
import { LineageExplorerDialog } from '@/dialogs/lineage-explorer-dialog/lineage-explorer-dialog';
import { GitBranch } from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';

export const LineageExplorerButton: React.FC = () => {
    const [open, setOpen] = useState(false);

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
                        <GitBranch className="size-3.5 text-emerald-500" />
                        <span className="hidden 2xl:inline">Lineage</span>
                    </Button>
                </TooltipTrigger>
                <TooltipContent>
                    FK Blast Radius &amp; SQL Join Path Explorer
                </TooltipContent>
            </Tooltip>
            <LineageExplorerDialog open={open} onOpenChange={setOpen} />
        </>
    );
};
