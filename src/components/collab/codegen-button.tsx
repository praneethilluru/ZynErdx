import React, { useState } from 'react';
import { Button } from '@/components/button/button';
import { CodegenDialog } from '@/dialogs/codegen-dialog/codegen-dialog';
import { Braces } from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';

export const CodegenButton: React.FC = () => {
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
                        <Braces className="size-3.5 text-cyan-500" />
                        <span className="hidden 2xl:inline">
                            Seed &amp; ORM
                        </span>
                    </Button>
                </TooltipTrigger>
                <TooltipContent>
                    Generate Topological Seed SQL, Prisma, Drizzle &amp; TS
                </TooltipContent>
            </Tooltip>
            <CodegenDialog open={open} onOpenChange={setOpen} />
        </>
    );
};
