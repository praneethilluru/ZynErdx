import { useChartDB } from '@/hooks/use-chartdb';
import { useConfig } from '@/hooks/use-config';
import { useDialog } from '@/hooks/use-dialog';
import { useFullScreenLoader } from '@/hooks/use-full-screen-spinner';
import { useRedoUndoStack } from '@/hooks/use-redo-undo-stack';
import { useStorage } from '@/hooks/use-storage';
import type { Diagram } from '@/lib/domain/diagram';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
    buildSampleDiagram,
    type SampleSchemaId,
} from '@/lib/data/sample-schemas/sample-schemas';
import { useCollabOptional } from '@/hooks/use-collab';

export const useDiagramLoader = () => {
    const [initialDiagram, setInitialDiagram] = useState<Diagram | undefined>();
    const { diagramId } = useParams<{ diagramId: string }>();
    const [searchParams, setSearchParams] = useSearchParams();
    const { config, updateConfig } = useConfig();
    const { loadDiagram, loadDiagramFromData, currentDiagram } = useChartDB();
    const { resetRedoStack, resetUndoStack } = useRedoUndoStack();
    const { showLoader, hideLoader } = useFullScreenLoader();
    const { openCreateDiagramDialog, openOpenDiagramDialog } = useDialog();
    const navigate = useNavigate();
    const { listDiagrams, addDiagram } = useStorage();
    const collab = useCollabOptional();

    const currentDiagramLoadingRef = useRef<string | undefined>(undefined);
    const sampleLoadedRef = useRef<string | null>(null);
    const hasReceivedRoomDiagramRef = useRef(false);
    hasReceivedRoomDiagramRef.current = Boolean(collab?.hasReceivedRoomDiagram);
    const currentDiagramIdRef = useRef<string>('');
    currentDiagramIdRef.current = currentDiagram?.id ?? '';

    useEffect(() => {
        if (!config) {
            return;
        }

        const sampleParam = searchParams.get('sample') as SampleSchemaId | null;
        if (sampleParam && sampleLoadedRef.current !== sampleParam) {
            sampleLoadedRef.current = sampleParam;
            const loadSample = async () => {
                showLoader();
                const diagram = await buildSampleDiagram(sampleParam);
                if (diagram) {
                    await addDiagram({ diagram });
                    await updateConfig({
                        config: { defaultDiagramId: diagram.id },
                    });
                    loadDiagramFromData(diagram);
                    setInitialDiagram(diagram);
                    setSearchParams(
                        (prev) => {
                            const next = new URLSearchParams(prev);
                            next.delete('sample');
                            return next;
                        },
                        { replace: true }
                    );
                }
                hideLoader();
            };
            void loadSample();
            return;
        }

        if (currentDiagram?.id && currentDiagram.id === diagramId) {
            return;
        }

        const roomParam = searchParams.get('room');

        const loadDefaultDiagram = async () => {
            if (diagramId) {
                setInitialDiagram(undefined);
                showLoader();
                resetRedoStack();
                resetUndoStack();
                const diagram = await loadDiagram(diagramId);
                if (!diagram) {
                    openOpenDiagramDialog({ canClose: false });
                    hideLoader();
                    return;
                }

                setInitialDiagram(diagram);
                hideLoader();

                return;
            } else if (!diagramId && config.defaultDiagramId && !roomParam) {
                const diagram = await loadDiagram(config.defaultDiagramId);
                if (diagram) {
                    navigate(`/diagrams/${config.defaultDiagramId}`, {
                        replace: true,
                    });

                    return;
                }
            }

            // If joining a live team room via ?room=, give peers a brief window to sync
            if (roomParam) {
                await new Promise((resolve) => setTimeout(resolve, 750));
                if (
                    hasReceivedRoomDiagramRef.current ||
                    currentDiagramIdRef.current
                ) {
                    return;
                }
                if (config.defaultDiagramId) {
                    const diagram = await loadDiagram(config.defaultDiagramId);
                    if (diagram) {
                        setInitialDiagram(diagram);
                        return;
                    }
                }
            }

            const diagrams = await listDiagrams();

            if (diagrams.length > 0) {
                openOpenDiagramDialog({ canClose: false });
            } else {
                openCreateDiagramDialog();
            }
        };

        if (
            currentDiagramLoadingRef.current === (diagramId ?? '') &&
            currentDiagramLoadingRef.current !== undefined
        ) {
            return;
        }
        currentDiagramLoadingRef.current = diagramId ?? '';

        void loadDefaultDiagram();
    }, [
        diagramId,
        searchParams,
        setSearchParams,
        openCreateDiagramDialog,
        config,
        updateConfig,
        navigate,
        listDiagrams,
        addDiagram,
        loadDiagram,
        loadDiagramFromData,
        resetRedoStack,
        resetUndoStack,
        hideLoader,
        showLoader,
        currentDiagram?.id,
        openOpenDiagramDialog,
    ]);

    return { initialDiagram };
};
