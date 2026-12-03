import React, { useMemo, useState } from 'react';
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
    generateOrmCode,
    generateSeedSql,
    type OrmTarget,
} from '@/lib/data/seed-and-orm-generator';
import { Check, Code2, Copy, Database, Download } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CodegenDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

type CodegenMode = 'seed' | OrmTarget;

const MODE_LABELS: { id: CodegenMode; label: string; ext: string }[] = [
    { id: 'seed', label: 'SQL Seed Data', ext: 'sql' },
    { id: 'prisma', label: 'Prisma Schema', ext: 'prisma' },
    { id: 'drizzle', label: 'Drizzle ORM', ext: 'ts' },
    { id: 'typescript', label: 'TypeScript', ext: 'ts' },
];

export const CodegenDialog: React.FC<CodegenDialogProps> = ({
    open,
    onOpenChange,
}) => {
    const { currentDiagram } = useChartDB();
    const [mode, setMode] = useState<CodegenMode>('seed');
    const [rowsPerTable, setRowsPerTable] = useState<number>(3);
    const [copied, setCopied] = useState(false);

    const outputCode = useMemo(() => {
        if (mode === 'seed') {
            return generateSeedSql(currentDiagram, rowsPerTable);
        }
        return generateOrmCode(currentDiagram, mode);
    }, [currentDiagram, mode, rowsPerTable]);

    const currentMeta =
        MODE_LABELS.find((m) => m.id === mode) ?? MODE_LABELS[0];

    const handleCopy = () => {
        void navigator.clipboard.writeText(outputCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
    };

    const handleDownload = () => {
        const blob = new Blob([outputCode], {
            type: 'text/plain;charset=utf-8',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const safeName = (currentDiagram.name || 'zynerdx-schema')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-');
        a.href = url;
        a.download = `${safeName}-${mode}.${currentMeta.ext}`;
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
                    <div className="flex items-center gap-2.5">
                        <div className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500/20 to-violet-500/20 text-cyan-500">
                            <Code2 className="size-4" />
                        </div>
                        <div>
                            <DialogTitle className="font-primary text-lg font-bold">
                                Seed Data &amp; ORM Code Generator
                            </DialogTitle>
                            <DialogDescription className="text-xs">
                                Generate FK-ordered SQL INSERT fixtures or
                                ready-to-paste Prisma, Drizzle, and TypeScript
                                models.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/30 p-1">
                        {MODE_LABELS.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setMode(item.id)}
                                className={cn(
                                    'rounded-md px-2.5 py-1 text-xs font-semibold transition-colors',
                                    mode === item.id
                                        ? 'bg-background text-foreground shadow-sm'
                                        : 'text-muted-foreground hover:text-foreground'
                                )}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    {mode === 'seed' && (
                        <div className="flex items-center gap-1.5 text-xs">
                            <Database className="size-3.5 text-muted-foreground" />
                            <span className="text-muted-foreground">Rows:</span>
                            {[3, 5, 10].map((n) => (
                                <button
                                    key={n}
                                    type="button"
                                    onClick={() => setRowsPerTable(n)}
                                    className={cn(
                                        'rounded border px-2 py-0.5 font-mono text-[11px] font-semibold',
                                        rowsPerTable === n
                                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                            : 'text-muted-foreground hover:text-foreground'
                                    )}
                                >
                                    {n}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex flex-1 flex-col overflow-hidden rounded-lg border bg-slate-950 text-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
                        <span className="font-mono text-[11px] text-cyan-400">
                            schema.{currentMeta.ext}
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
                                        <span>Copy</span>
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                    <pre className="flex-1 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-emerald-200">
                        {outputCode}
                    </pre>
                </div>
            </DialogContent>
        </Dialog>
    );
};
