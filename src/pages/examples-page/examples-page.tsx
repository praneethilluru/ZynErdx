import React, { useCallback } from 'react';
import { Logo } from '@/components/logo/logo';
import type { Example } from './examples-data/examples-data';
import { examples } from './examples-data/examples-data';
import { ExampleCard } from './example-card';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { StorageProvider } from '@/context/storage-context/storage-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { useStorage } from '@/hooks/use-storage';
import type { Diagram } from '@/lib/domain/diagram';
import {
    buildSampleDiagram,
    SAMPLE_SCHEMAS,
    type SampleSchemaId,
} from '@/lib/data/sample-schemas/sample-schemas';
import { ArrowRight, Sparkles } from 'lucide-react';

const ExamplesPageComponent: React.FC = () => {
    const navigate = useNavigate();
    const { addDiagram, deleteDiagram } = useStorage();
    const [loadingExampleId, setLoadingExampleId] = React.useState<string>();
    const utilizeSample = useCallback(
        async (sampleId: SampleSchemaId) => {
            if (loadingExampleId) {
                return;
            }
            setLoadingExampleId(sampleId);
            const diagram = await buildSampleDiagram(sampleId);
            if (!diagram) {
                setLoadingExampleId(undefined);
                return;
            }
            await addDiagram({ diagram });
            navigate(`/diagrams/${diagram.id}`);
        },
        [addDiagram, loadingExampleId, navigate]
    );

    const utilizeExample = useCallback(
        async ({ example }: { example: Example }) => {
            if (loadingExampleId) {
                return;
            }
            setLoadingExampleId(example.id);
            const { diagram } = example;
            const { id } = diagram;

            await deleteDiagram(id);

            const now = new Date();
            const diagramToAdd: Diagram = {
                ...diagram,
                createdAt: now,
                updatedAt: now,
            };

            await addDiagram({ diagram: diagramToAdd });
            navigate(`/diagrams/${id}`);
        },
        [
            addDiagram,
            navigate,
            deleteDiagram,
            loadingExampleId,
            setLoadingExampleId,
        ]
    );

    return (
        <>
            <Helmet>
                <title>ZynErdx - Example Database Diagrams & Schemas</title>
            </Helmet>
            <section className="flex w-screen flex-col bg-background">
                <nav className="flex h-12 flex-row items-center justify-between border-b px-4">
                    <div className="flex flex-1 justify-start gap-x-3">
                        <div className="flex items-center font-primary">
                            <Link to="/" className="cursor-pointer">
                                <Logo size="sm" />
                            </Link>
                        </div>
                    </div>
                    <div className="group flex flex-1 flex-row items-center justify-center"></div>
                    <div className="hidden flex-1 justify-end sm:flex"></div>
                </nav>
                <div className="flex flex-col px-3 pt-3 text-center md:px-28 md:text-left">
                    <h1 className="font-primary text-2xl font-bold">
                        Examples
                    </h1>
                    <h2 className="mt-1 font-primary text-base text-muted-foreground">
                        A collection of examples to help you get started with
                        ZynErdx.
                    </h2>
                    <h2 className="mt-1 text-base font-semibold">
                        Click on one to open it in ZynErdx Studio
                    </h2>
                    <div className="mt-6 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-5 text-left">
                        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            <Sparkles className="size-4" />
                            <span>Preloaded Smart-Query Sample Schemas</span>
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {SAMPLE_SCHEMAS.map((sample) => (
                                <button
                                    key={sample.id}
                                    type="button"
                                    onClick={() => utilizeSample(sample.id)}
                                    disabled={loadingExampleId === sample.id}
                                    className="group flex flex-col justify-between rounded-lg border bg-card p-4 text-left transition-all hover:border-emerald-500/60 hover:shadow-md"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-primary text-base font-bold text-foreground">
                                                {sample.name}
                                            </span>
                                            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
                                                {sample.badge}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-sm text-muted-foreground">
                                            {sample.description}
                                        </p>
                                    </div>
                                    <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 group-hover:translate-x-0.5 dark:text-emerald-400">
                                        <span>Load into Studio</span>
                                        <ArrowRight className="size-3.5" />
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="mt-6 grid grid-flow-row grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {examples.map((example) => (
                            <ExampleCard
                                key={example.id}
                                example={example}
                                utilizeExample={() =>
                                    utilizeExample({ example })
                                }
                                loading={loadingExampleId === example.id}
                            />
                        ))}
                    </div>
                </div>
            </section>
        </>
    );
};

export const ExamplesPage: React.FC = () => (
    <LocalConfigProvider>
        <StorageProvider>
            <ThemeProvider>
                <ExamplesPageComponent />
            </ThemeProvider>
        </StorageProvider>
    </LocalConfigProvider>
);
