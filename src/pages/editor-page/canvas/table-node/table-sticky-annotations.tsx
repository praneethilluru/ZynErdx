import React, { useState } from 'react';
import { useCollabOptional } from '@/hooks/use-collab';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/popover/popover';
import { Button } from '@/components/button/button';
import { Input } from '@/components/input/input';
import { Check, MessageSquarePlus, StickyNote, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TableStickyAnnotationsProps {
    tableId: string;
    tableName: string;
}

export const TableStickyAnnotations: React.FC<TableStickyAnnotationsProps> = ({
    tableId,
    tableName,
}) => {
    const collab = useCollabOptional();
    const [noteText, setNoteText] = useState('');
    const [open, setOpen] = useState(false);

    if (!collab) {
        return null;
    }

    const notes = collab.annotationsByTable[tableId] ?? [];
    const unresolvedCount = notes.filter((n) => !n.resolved).length;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!noteText.trim()) return;
        collab.addTableAnnotation(tableId, noteText);
        setNoteText('');
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    onClick={(e) => e.stopPropagation()}
                    title={`Sticky review notes for ${tableName}`}
                    className={cn(
                        'nodrag inline-flex h-5 items-center gap-1 rounded px-1.5 text-[11px] font-medium transition-all',
                        notes.length > 0
                            ? 'bg-amber-500/20 text-amber-700 hover:bg-amber-500/30 dark:text-amber-300'
                            : 'hidden text-slate-500 hover:bg-primary-foreground hover:text-slate-700 group-hover:inline-flex dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                    )}
                >
                    <StickyNote className="size-3" />
                    {notes.length > 0 && (
                        <span>
                            {unresolvedCount > 0
                                ? unresolvedCount
                                : notes.length}
                        </span>
                    )}
                </button>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                sideOffset={6}
                onClick={(e) => e.stopPropagation()}
                className="nodrag w-80 p-3"
            >
                <div className="mb-2 flex items-center justify-between border-b pb-2">
                    <div className="flex items-center gap-1.5">
                        <StickyNote className="size-3.5 text-amber-500" />
                        <span className="text-xs font-bold text-foreground">
                            Review Notes &bull; {tableName}
                        </span>
                    </div>
                    <span className="font-mono text-[10px] text-muted-foreground">
                        {collab.roomCode ? 'Synced Live' : 'Local'}
                    </span>
                </div>

                <div className="flex max-h-52 flex-col gap-2 overflow-y-auto pr-1">
                    {notes.length === 0 ? (
                        <p className="py-3 text-center text-xs text-muted-foreground">
                            Pin a schema review note (e.g., &ldquo;Add composite
                            index on user_id + created_at&rdquo;).
                        </p>
                    ) : (
                        notes.map((note) => (
                            <div
                                key={note.id}
                                className={cn(
                                    'rounded-md border p-2 text-xs transition-colors',
                                    note.resolved
                                        ? 'border-border/50 bg-muted/40 opacity-70'
                                        : 'border-amber-500/30 bg-amber-500/10'
                                )}
                            >
                                <div className="mb-1 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5">
                                        <span
                                            className="size-2 rounded-full"
                                            style={{
                                                backgroundColor:
                                                    note.authorColor,
                                            }}
                                        />
                                        <span className="font-semibold text-foreground">
                                            {note.authorName}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                collab.toggleResolveAnnotation(
                                                    note.id
                                                )
                                            }
                                            title={
                                                note.resolved
                                                    ? 'Reopen note'
                                                    : 'Mark resolved'
                                            }
                                            className={cn(
                                                'rounded p-0.5 hover:bg-background',
                                                note.resolved
                                                    ? 'text-emerald-500'
                                                    : 'text-muted-foreground'
                                            )}
                                        >
                                            <Check className="size-3" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                collab.removeTableAnnotation(
                                                    note.id
                                                )
                                            }
                                            title="Delete note"
                                            className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-destructive"
                                        >
                                            <Trash2 className="size-3" />
                                        </button>
                                    </div>
                                </div>
                                <p
                                    className={cn(
                                        'whitespace-pre-wrap break-words text-foreground/90',
                                        note.resolved && 'line-through'
                                    )}
                                >
                                    {note.text}
                                </p>
                            </div>
                        ))
                    )}
                </div>

                <form onSubmit={handleSubmit} className="mt-2.5 flex gap-1.5">
                    <Input
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Add review note..."
                        className="h-7 text-xs"
                    />
                    <Button
                        type="submit"
                        size="sm"
                        disabled={!noteText.trim()}
                        className="h-7 gap-1 px-2 text-xs"
                    >
                        <MessageSquarePlus className="size-3" />
                        Pin
                    </Button>
                </form>
            </PopoverContent>
        </Popover>
    );
};
