import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReactFlow } from '@xyflow/react';
import { useHotkeys } from 'react-hotkeys-hook';
import {
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
    CommandShortcut,
} from '@/components/command/command';
import { useChartDB } from '@/hooks/use-chartdb';
import { useCanvas } from '@/hooks/use-canvas';
import { useDialog } from '@/hooks/use-dialog';
import { useCollabOptional } from '@/hooks/use-collab';
import { useTheme } from '@/hooks/use-theme';
import { useExportImage } from '@/hooks/use-export-image';
import { useStorage } from '@/hooks/use-storage';
import {
    buildSampleDiagram,
    SAMPLE_SCHEMAS,
    type SampleSchemaId,
} from '@/lib/data/sample-schemas/sample-schemas';
import { SchemaInsightsDialog } from '@/dialogs/schema-insights-dialog/schema-insights-dialog';
import { LineageExplorerDialog } from '@/dialogs/lineage-explorer-dialog/lineage-explorer-dialog';
import { CodegenDialog } from '@/dialogs/codegen-dialog/codegen-dialog';
import { MigrationDiffDialog } from '@/dialogs/migration-diff-dialog/migration-diff-dialog';
import { useLayout } from '@/hooks/use-layout';
import { deepCopy, getOperatingSystem } from '@/lib/utils';
import {
    Activity,
    Braces,
    Code2,
    Download,
    FileDiff,
    GitBranch,
    Home,
    Layers,
    LayoutGrid,
    Maximize2,
    Moon,
    Search,
    Sun,
    Table2,
    Upload,
    Users,
} from 'lucide-react';
import { Button } from '@/components/button/button';

export const CommandPalette: React.FC = () => {
    const [open, setOpen] = useState(false);
    const [insightsOpen, setInsightsOpen] = useState(false);
    const [lineageOpen, setLineageOpen] = useState(false);
    const [codegenOpen, setCodegenOpen] = useState(false);
    const [diffOpen, setDiffOpen] = useState(false);

    const { currentDiagram, tables, databaseType, loadDiagramFromData } =
        useChartDB();
    const { isSidePanelShowed, showSidePanel, hideSidePanel } = useLayout();
    const [diffBaseline, setDiffBaseline] = useState(() =>
        deepCopy(currentDiagram)
    );
    const { reorderTables } = useCanvas();
    const {
        openImportDatabaseDialog,
        openExportSQLDialog,
        openExportImageDialog,
        openExportDiagramDialog,
        openCreateDiagramDialog,
    } = useDialog();
    const collab = useCollabOptional();
    const { effectiveTheme, setTheme } = useTheme();
    const { exportImage } = useExportImage();
    const { addDiagram } = useStorage();
    const { setCenter } = useReactFlow();
    const navigate = useNavigate();

    const os = getOperatingSystem();

    useHotkeys(
        os === 'mac' ? 'meta+k' : 'ctrl+k',
        (e) => {
            e.preventDefault();
            setOpen((prev) => !prev);
        },
        { enableOnFormTags: true }
    );

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const focusTable = (tableId: string) => {
        const target = tables.find((t) => t.id === tableId);
        if (!target) return;
        const width = target.width ?? 250;
        void setCenter(target.x + width / 2, target.y + 120, {
            zoom: 1.05,
            duration: 380,
        });
        setOpen(false);
    };

    const handleLoadSample = async (sampleId: SampleSchemaId) => {
        setOpen(false);
        const diagram = await buildSampleDiagram(sampleId);
        if (!diagram) return;
        await addDiagram({ diagram });
        loadDiagramFromData(diagram);
        navigate(`/diagrams/${diagram.id}`, { replace: true });
    };

    return (
        <>
            <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setOpen(true)}
                className="hidden h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground md:inline-flex"
                title="Command Palette (Ctrl/Cmd + K)"
            >
                <Search className="size-3.5" />
                <span className="hidden 2xl:inline">Quick Jump</span>
                <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[10px]">
                    {os === 'mac' ? '⌘K' : 'Ctrl+K'}
                </kbd>
            </Button>

            <CommandDialog open={open} onOpenChange={setOpen}>
                <CommandInput placeholder="Search tables or run studio command..." />
                <CommandList>
                    <CommandEmpty>No matching tables or actions.</CommandEmpty>

                    <CommandGroup heading="Studio Actions">
                        {collab && (
                            <CommandItem
                                onSelect={() => {
                                    setOpen(false);
                                    collab.setIsTeamRoomOpen(true);
                                }}
                            >
                                <Users className="mr-2 size-4 text-emerald-500" />
                                <span>
                                    {collab.roomCode
                                        ? `Manage Team Room (${collab.roomCode})`
                                        : 'Create / Join Team Room'}
                                </span>
                            </CommandItem>
                        )}
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                setInsightsOpen(true);
                            }}
                        >
                            <Activity className="mr-2 size-4 text-cyan-500" />
                            <span>Open Schema Health &amp; Index Linter</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                setLineageOpen(true);
                            }}
                        >
                            <GitBranch className="mr-2 size-4 text-emerald-500" />
                            <span>FK Blast Radius &amp; SQL Join Builder</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                setCodegenOpen(true);
                            }}
                        >
                            <Braces className="mr-2 size-4 text-cyan-500" />
                            <span>
                                Generate Seed SQL / Prisma / Drizzle / TS
                            </span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                setDiffOpen(true);
                            }}
                        >
                            <FileDiff className="mr-2 size-4 text-amber-500" />
                            <span>Incremental Migration Diff (ALTER SQL)</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                if (isSidePanelShowed) {
                                    hideSidePanel();
                                } else {
                                    showSidePanel();
                                }
                            }}
                        >
                            <Maximize2 className="mr-2 size-4 text-violet-500" />
                            <span>
                                {isSidePanelShowed
                                    ? 'Enter Zen Focus Mode (Hide Side Panel)'
                                    : 'Exit Zen Focus Mode (Show Side Panel)'}
                            </span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                void reorderTables();
                            }}
                        >
                            <LayoutGrid className="mr-2 size-4" />
                            <span>Auto-Arrange Diagram Layout</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                openCreateDiagramDialog();
                            }}
                        >
                            <Layers className="mr-2 size-4" />
                            <span>New Diagram / Import Smart Query</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                openImportDatabaseDialog({ databaseType });
                            }}
                        >
                            <Upload className="mr-2 size-4" />
                            <span>Import SQL / DBML into Current Diagram</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                openExportSQLDialog({
                                    targetDatabaseType: databaseType,
                                });
                            }}
                        >
                            <Code2 className="mr-2 size-4" />
                            <span>Export SQL DDL Script</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                openExportImageDialog({ format: 'png' });
                            }}
                        >
                            <Download className="mr-2 size-4" />
                            <span>Export PNG Image</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                exportImage('svg', {
                                    scale: 1,
                                    transparent: true,
                                    includePatternBG: false,
                                });
                            }}
                        >
                            <Download className="mr-2 size-4" />
                            <span>Export Vector SVG</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                openExportDiagramDialog({});
                            }}
                        >
                            <Download className="mr-2 size-4" />
                            <span>Export JSON Backup</span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setTheme(
                                    effectiveTheme === 'dark' ? 'light' : 'dark'
                                );
                                setOpen(false);
                            }}
                        >
                            {effectiveTheme === 'dark' ? (
                                <Sun className="mr-2 size-4 text-amber-400" />
                            ) : (
                                <Moon className="mr-2 size-4" />
                            )}
                            <span>
                                Switch to{' '}
                                {effectiveTheme === 'dark' ? 'Light' : 'Dark'}{' '}
                                Theme
                            </span>
                        </CommandItem>
                        <CommandItem
                            onSelect={() => {
                                setOpen(false);
                                navigate('/');
                            }}
                        >
                            <Home className="mr-2 size-4" />
                            <span>Back to ZynErdx Home</span>
                        </CommandItem>
                    </CommandGroup>

                    <CommandSeparator />

                    <CommandGroup heading="Load Sample Smart-Query Schema">
                        {SAMPLE_SCHEMAS.map((sample) => (
                            <CommandItem
                                key={sample.id}
                                onSelect={() =>
                                    void handleLoadSample(sample.id)
                                }
                            >
                                <Layers className="mr-2 size-4 text-emerald-500" />
                                <span>{sample.name}</span>
                                <CommandShortcut>
                                    {sample.tableCount} tables
                                </CommandShortcut>
                            </CommandItem>
                        ))}
                    </CommandGroup>

                    {tables.length > 0 && (
                        <>
                            <CommandSeparator />
                            <CommandGroup heading="Jump to Table">
                                {tables.map((table) => (
                                    <CommandItem
                                        key={table.id}
                                        value={`table ${table.name} ${table.schema ?? ''}`}
                                        onSelect={() => focusTable(table.id)}
                                    >
                                        <Table2 className="mr-2 size-4 text-muted-foreground" />
                                        <span>{table.name}</span>
                                        <CommandShortcut>
                                            {table.fields.length} cols
                                        </CommandShortcut>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </>
                    )}
                </CommandList>
            </CommandDialog>

            <SchemaInsightsDialog
                open={insightsOpen}
                onOpenChange={setInsightsOpen}
            />
            <LineageExplorerDialog
                open={lineageOpen}
                onOpenChange={setLineageOpen}
            />
            <CodegenDialog open={codegenOpen} onOpenChange={setCodegenOpen} />
            <MigrationDiffDialog
                open={diffOpen}
                onOpenChange={setDiffOpen}
                baselineSnapshot={diffBaseline}
                onCaptureBaseline={() =>
                    setDiffBaseline(deepCopy(currentDiagram))
                }
            />
        </>
    );
};
