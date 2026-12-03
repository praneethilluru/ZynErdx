import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import * as awarenessProtocol from 'y-protocols/awareness';
import { useSearchParams } from 'react-router-dom';
import { useChartDB } from '@/hooks/use-chartdb';
import { useStorage } from '@/hooks/use-storage';
import { useToast } from '@/components/toast/use-toast';
import type { Diagram } from '@/lib/domain/diagram';
import {
    generateRoomCode,
    loadStoredProfile,
    normalizeRoomCode,
    saveStoredProfile,
    type CollabProfile,
} from '@/lib/collab/room-utils';
import {
    collabContext,
    type CollabPeer,
    type TableStickyAnnotation,
    type TeamChatMessage,
    type ViewportPingEvent,
} from './collab-context';

const SIGNALING_SERVERS = [
    'wss://signaling.yjs.dev',
    'wss://y-webrtc-signaling-eu.herokuapp.com',
];

const LOCAL_ANNOTATIONS_STORAGE_KEY = 'zynerdx_table_annotations_v1';

interface SerializedDiagramSnapshot {
    id: string;
    name: string;
    databaseType: Diagram['databaseType'];
    databaseEdition?: Diagram['databaseEdition'];
    tables: Diagram['tables'];
    relationships: Diagram['relationships'];
    dependencies: Diagram['dependencies'];
    areas: Diagram['areas'];
    customTypes: Diagram['customTypes'];
    notes: Diagram['notes'];
}

const serializeDiagram = (diagram: Diagram): string => {
    const payload: SerializedDiagramSnapshot = {
        id: diagram.id,
        name: diagram.name,
        databaseType: diagram.databaseType,
        databaseEdition: diagram.databaseEdition,
        tables: diagram.tables ?? [],
        relationships: diagram.relationships ?? [],
        dependencies: diagram.dependencies ?? [],
        areas: diagram.areas ?? [],
        customTypes: diagram.customTypes ?? [],
        notes: diagram.notes ?? [],
    };
    return JSON.stringify(payload);
};

const deserializeDiagram = (raw: string): Diagram | null => {
    try {
        const parsed = JSON.parse(raw) as SerializedDiagramSnapshot;
        if (!parsed || !parsed.id) {
            return null;
        }
        return {
            id: parsed.id,
            name: parsed.name || 'Shared Diagram',
            databaseType: parsed.databaseType,
            databaseEdition: parsed.databaseEdition,
            tables: parsed.tables ?? [],
            relationships: parsed.relationships ?? [],
            dependencies: parsed.dependencies ?? [],
            areas: parsed.areas ?? [],
            customTypes: parsed.customTypes ?? [],
            notes: parsed.notes ?? [],
            createdAt: new Date(),
            updatedAt: new Date(),
        };
    } catch {
        return null;
    }
};

type BroadcastPayload =
    | { type: 'y-update'; sender: string; update: number[] }
    | { type: 'y-sync-req'; sender: string }
    | { type: 'y-sync-res'; sender: string; state: number[] }
    | { type: 'y-awareness'; sender: string; update: number[] };

interface AwarenessStatePayload {
    user?: {
        peerId: string;
        name: string;
        color: string;
    };
    cursor?: { x: number; y: number } | null;
    viewport?: { x: number; y: number; zoom: number };
    ping?: ViewportPingEvent | null;
}

const loadLocalAnnotations = (
    diagramId: string
): Record<string, TableStickyAnnotation> => {
    if (!diagramId) return {};
    try {
        const raw = localStorage.getItem(
            `${LOCAL_ANNOTATIONS_STORAGE_KEY}_${diagramId}`
        );
        if (!raw) return {};
        return JSON.parse(raw) as Record<string, TableStickyAnnotation>;
    } catch {
        return {};
    }
};

const saveLocalAnnotations = (
    diagramId: string,
    annotations: Record<string, TableStickyAnnotation>
) => {
    if (!diagramId) return;
    try {
        localStorage.setItem(
            `${LOCAL_ANNOTATIONS_STORAGE_KEY}_${diagramId}`,
            JSON.stringify(annotations)
        );
    } catch {
        // Ignore storage errors
    }
};

export const CollabProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const {
        currentDiagram,
        loadDiagramFromData,
        updateTablesState,
        diagramId,
    } = useChartDB();
    const { addDiagram, getDiagram } = useStorage();
    const { toast } = useToast();

    const [profile, setProfile] = useState<CollabProfile>(loadStoredProfile);
    const [roomCode, setRoomCode] = useState<string | null>(() => {
        const initialRoom = searchParams.get('room');
        return initialRoom ? normalizeRoomCode(initialRoom) : null;
    });
    const [isConnected, setIsConnected] = useState(false);
    const [peers, setPeers] = useState<CollabPeer[]>([]);
    const [followingPeerId, setFollowingPeerId] = useState<string | null>(null);
    const [latestPing, setLatestPing] = useState<ViewportPingEvent | null>(
        null
    );
    const [isTeamRoomOpen, setIsTeamRoomOpen] = useState(false);
    const [hasReceivedRoomDiagram, setHasReceivedRoomDiagram] = useState(false);

    const [annotationsMap, setAnnotationsMap] = useState<
        Record<string, TableStickyAnnotation>
    >({});
    const [chatMessages, setChatMessages] = useState<TeamChatMessage[]>([]);

    const docRef = useRef<Y.Doc | null>(null);
    const awarenessRef = useRef<awarenessProtocol.Awareness | null>(null);
    const lastSyncedSnapshotRef = useRef<string>('');
    const isApplyingRemoteRef = useRef(false);
    const lastSeenPingIdRef = useRef<string | null>(null);
    const cursorThrottleRef = useRef<number>(0);
    const dragThrottleRef = useRef<number>(0);

    const currentDiagramRef = useRef(currentDiagram);
    currentDiagramRef.current = currentDiagram;

    const profileRef = useRef(profile);
    profileRef.current = profile;

    // Load local annotations when diagram changes while offline
    useEffect(() => {
        if (!roomCode && diagramId) {
            setAnnotationsMap(loadLocalAnnotations(diagramId));
        }
    }, [diagramId, roomCode]);

    // Sync URL ?room= parameter into roomCode if changed externally
    useEffect(() => {
        const urlRoom = searchParams.get('room');
        if (urlRoom) {
            const normalized = normalizeRoomCode(urlRoom);
            if (normalized && normalized !== roomCode) {
                setRoomCode(normalized);
            }
        }
    }, [searchParams, roomCode]);

    const updateProfile = useCallback(
        (partial: Partial<Pick<CollabProfile, 'displayName' | 'color'>>) => {
            setProfile((prev) => {
                const next = { ...prev, ...partial };
                saveStoredProfile(next);
                if (awarenessRef.current) {
                    awarenessRef.current.setLocalStateField('user', {
                        peerId: next.peerId,
                        name: next.displayName,
                        color: next.color,
                    });
                }
                return next;
            });
        },
        []
    );

    const joinRoom = useCallback(
        (rawCode: string) => {
            const normalized = normalizeRoomCode(rawCode);
            if (!normalized) return;
            setHasReceivedRoomDiagram(false);
            setRoomCode(normalized);
            setSearchParams(
                (prev) => {
                    const next = new URLSearchParams(prev);
                    next.set('room', normalized);
                    return next;
                },
                { replace: true }
            );
        },
        [setSearchParams]
    );

    const createRoom = useCallback(() => {
        const code = generateRoomCode();
        joinRoom(code);
        return code;
    }, [joinRoom]);

    const leaveRoom = useCallback(() => {
        setRoomCode(null);
        setIsConnected(false);
        setPeers([]);
        setFollowingPeerId(null);
        setLatestPing(null);
        setHasReceivedRoomDiagram(false);
        setSearchParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                next.delete('room');
                return next;
            },
            { replace: true }
        );
    }, [setSearchParams]);

    // Connect Y.Doc + WebrtcProvider + BroadcastChannel whenever roomCode is active
    useEffect(() => {
        if (!roomCode) {
            docRef.current = null;
            awarenessRef.current = null;
            return;
        }

        const doc = new Y.Doc();
        const awareness = new awarenessProtocol.Awareness(doc);
        docRef.current = doc;
        awarenessRef.current = awareness;

        const yMeta = doc.getMap<unknown>('diagram_meta');
        const yPositions = doc.getMap<{
            x: number;
            y: number;
            width?: number;
        }>('table_positions');
        const yAnnotations = doc.getMap<TableStickyAnnotation>('annotations');
        const yChat = doc.getArray<TeamChatMessage>('room_chat');

        const activeProfile = profileRef.current;
        awareness.setLocalStateField('user', {
            peerId: activeProfile.peerId,
            name: activeProfile.displayName,
            color: activeProfile.color,
        });

        const roomTopic = `zynerdx-room-${roomCode}`;
        let webrtcProvider: WebrtcProvider | null = null;
        try {
            webrtcProvider = new WebrtcProvider(roomTopic, doc, {
                signaling: SIGNALING_SERVERS,
                awareness,
            });
        } catch {
            // BroadcastChannel fallback remains active
        }

        let bc: BroadcastChannel | null = null;
        if (typeof BroadcastChannel !== 'undefined') {
            try {
                bc = new BroadcastChannel(`zynerdx-bc-${roomTopic}`);
            } catch {
                bc = null;
            }
        }

        const applyRemoteDiagramSnapshot = async (rawSnapshot: string) => {
            if (!rawSnapshot || rawSnapshot === lastSyncedSnapshotRef.current) {
                return;
            }
            const remoteDiagram = deserializeDiagram(rawSnapshot);
            if (!remoteDiagram) return;

            // Merge any fine-grained positions stored in yPositions
            if (remoteDiagram.tables && yPositions.size > 0) {
                remoteDiagram.tables = remoteDiagram.tables.map((t) => {
                    const pos = yPositions.get(t.id);
                    return pos
                        ? {
                              ...t,
                              x: pos.x,
                              y: pos.y,
                              width: pos.width ?? t.width,
                          }
                        : t;
                });
            }

            isApplyingRemoteRef.current = true;
            lastSyncedSnapshotRef.current = serializeDiagram(remoteDiagram);
            setHasReceivedRoomDiagram(true);

            try {
                const existing = await getDiagram(remoteDiagram.id);
                if (!existing) {
                    await addDiagram({ diagram: remoteDiagram });
                }
            } catch {
                // Storage persistence is best-effort for remote diagrams
            }

            loadDiagramFromData(remoteDiagram);
            setTimeout(() => {
                isApplyingRemoteRef.current = false;
            }, 50);
        };

        const syncAnnotationsState = () => {
            const next: Record<string, TableStickyAnnotation> = {};
            yAnnotations.forEach((value, key) => {
                if (value) {
                    next[key] = value;
                }
            });
            setAnnotationsMap(next);
        };

        // Seed initial diagram + local annotations if we already have one locally and room is fresh
        const initialDiagram = currentDiagramRef.current;
        if (
            initialDiagram &&
            initialDiagram.id &&
            (initialDiagram.tables?.length ?? 0) > 0
        ) {
            const serialized = serializeDiagram(initialDiagram);
            lastSyncedSnapshotRef.current = serialized;
            doc.transact(() => {
                if (!yMeta.get('snapshot')) {
                    yMeta.set('snapshot', serialized);
                    yMeta.set('updatedBy', activeProfile.peerId);
                    yMeta.set('updatedAt', Date.now());
                }
                initialDiagram.tables?.forEach((t) => {
                    if (!yPositions.has(t.id)) {
                        yPositions.set(t.id, {
                            x: t.x,
                            y: t.y,
                            width: t.width ?? undefined,
                        });
                    }
                });
                const localNotes = loadLocalAnnotations(initialDiagram.id);
                Object.values(localNotes).forEach((note) => {
                    if (!yAnnotations.has(note.id)) {
                        yAnnotations.set(note.id, note);
                    }
                });
            }, 'local');
        }

        const handleMetaChange = (
            _event: Y.YMapEvent<unknown>,
            tr: Y.Transaction
        ) => {
            if (tr.origin === 'local') return;
            const snapshot = yMeta.get('snapshot');
            if (typeof snapshot === 'string') {
                void applyRemoteDiagramSnapshot(snapshot);
            }
        };

        const handlePositionsChange = (
            event: Y.YMapEvent<{
                x: number;
                y: number;
                width?: number;
            }>,
            tr: Y.Transaction
        ) => {
            if (tr.origin === 'local') return;
            const updatedIds = Array.from(event.keysChanged);
            if (updatedIds.length === 0) return;

            isApplyingRemoteRef.current = true;
            updateTablesState((prevTables) =>
                prevTables.map((t) => {
                    if (!event.keysChanged.has(t.id)) return t;
                    const pos = yPositions.get(t.id);
                    if (!pos) return t;
                    return {
                        ...t,
                        x: pos.x,
                        y: pos.y,
                        width: pos.width ?? t.width,
                    };
                })
            );
            setTimeout(() => {
                if (currentDiagramRef.current?.id) {
                    lastSyncedSnapshotRef.current = serializeDiagram(
                        currentDiagramRef.current
                    );
                }
                isApplyingRemoteRef.current = false;
            }, 30);
        };

        const handleAnnotationsChange = () => {
            syncAnnotationsState();
        };

        const syncChatState = () => {
            setChatMessages(yChat.toArray());
        };

        yMeta.observe(handleMetaChange);
        yPositions.observe(handlePositionsChange);
        yAnnotations.observe(handleAnnotationsChange);
        yChat.observe(syncChatState);
        syncChatState();

        const updatePeersFromAwareness = () => {
            const states = awareness.getStates();
            const remotePeers: CollabPeer[] = [];
            states.forEach((rawState, clientId) => {
                if (clientId === doc.clientID) return;
                const state = rawState as AwarenessStatePayload;
                if (!state?.user) return;
                remotePeers.push({
                    clientId,
                    peerId: state.user.peerId,
                    name: state.user.name,
                    color: state.user.color,
                    cursor: state.cursor ?? null,
                    viewport: state.viewport,
                    lastPingAt: state.ping?.timestamp,
                });

                if (
                    state.ping &&
                    state.ping.id !== lastSeenPingIdRef.current &&
                    Date.now() - state.ping.timestamp < 10000
                ) {
                    lastSeenPingIdRef.current = state.ping.id;
                    setLatestPing(state.ping);
                    toast({
                        title: `${state.ping.senderName} pinged their view`,
                        description:
                            'Click "Jump to View" in the canvas banner to follow along.',
                    });
                }
            });
            setPeers(remotePeers);
        };

        awareness.on('change', updatePeersFromAwareness);

        // BroadcastChannel real-time sync (instantaneous multi-tab support)
        const handleDocUpdate = (update: Uint8Array, origin: unknown) => {
            if (origin === 'bc-remote' || !bc) return;
            const msg: BroadcastPayload = {
                type: 'y-update',
                sender: activeProfile.peerId,
                update: Array.from(update),
            };
            bc.postMessage(msg);
        };

        const handleAwarenessUpdate = (
            {
                added,
                updated,
                removed,
            }: { added: number[]; updated: number[]; removed: number[] },
            origin: unknown
        ) => {
            if (origin === 'bc-remote' || !bc) return;
            const changedClients = added.concat(updated).concat(removed);
            if (changedClients.length === 0) return;
            const encoded = awarenessProtocol.encodeAwarenessUpdate(
                awareness,
                changedClients
            );
            const msg: BroadcastPayload = {
                type: 'y-awareness',
                sender: activeProfile.peerId,
                update: Array.from(encoded),
            };
            bc.postMessage(msg);
        };

        doc.on('update', handleDocUpdate);
        awareness.on('update', handleAwarenessUpdate);

        if (bc) {
            bc.onmessage = (event: MessageEvent<BroadcastPayload>) => {
                const data = event.data;
                if (!data || data.sender === activeProfile.peerId) return;

                if (data.type === 'y-update') {
                    Y.applyUpdate(
                        doc,
                        new Uint8Array(data.update),
                        'bc-remote'
                    );
                } else if (data.type === 'y-sync-req') {
                    const state = Y.encodeStateAsUpdate(doc);
                    bc?.postMessage({
                        type: 'y-sync-res',
                        sender: activeProfile.peerId,
                        state: Array.from(state),
                    } satisfies BroadcastPayload);
                    const awState = awarenessProtocol.encodeAwarenessUpdate(
                        awareness,
                        [doc.clientID]
                    );
                    bc?.postMessage({
                        type: 'y-awareness',
                        sender: activeProfile.peerId,
                        update: Array.from(awState),
                    } satisfies BroadcastPayload);
                } else if (data.type === 'y-sync-res') {
                    Y.applyUpdate(doc, new Uint8Array(data.state), 'bc-remote');
                } else if (data.type === 'y-awareness') {
                    awarenessProtocol.applyAwarenessUpdate(
                        awareness,
                        new Uint8Array(data.update),
                        'bc-remote'
                    );
                }
            };

            // Request state from any already-open tab immediately
            bc.postMessage({
                type: 'y-sync-req',
                sender: activeProfile.peerId,
            } satisfies BroadcastPayload);

            // Also announce our presence
            const awInit = awarenessProtocol.encodeAwarenessUpdate(awareness, [
                doc.clientID,
            ]);
            bc.postMessage({
                type: 'y-awareness',
                sender: activeProfile.peerId,
                update: Array.from(awInit),
            } satisfies BroadcastPayload);
        }

        setIsConnected(true);
        syncAnnotationsState();

        return () => {
            doc.off('update', handleDocUpdate);
            awareness.off('update', handleAwarenessUpdate);
            awareness.off('change', updatePeersFromAwareness);
            yMeta.unobserve(handleMetaChange);
            yPositions.unobserve(handlePositionsChange);
            yAnnotations.unobserve(handleAnnotationsChange);
            yChat.unobserve(syncChatState);
            setChatMessages([]);
            if (bc) {
                bc.close();
            }
            if (webrtcProvider) {
                webrtcProvider.disconnect();
            }
            awareness.destroy();
            doc.destroy();
            docRef.current = null;
            awarenessRef.current = null;
        };
    }, [
        roomCode,
        addDiagram,
        getDiagram,
        loadDiagramFromData,
        updateTablesState,
        toast,
    ]);

    // Broadcast local diagram changes to Y.Doc
    useEffect(() => {
        if (!roomCode || !docRef.current || !currentDiagram?.id) return;
        if (isApplyingRemoteRef.current) return;

        const hasTables = (currentDiagram.tables?.length ?? 0) > 0;
        const yMeta = docRef.current.getMap<unknown>('diagram_meta');
        const yPositions = docRef.current.getMap<{
            x: number;
            y: number;
            width?: number;
        }>('table_positions');

        // Don't overwrite a populated remote room with an empty placeholder diagram
        if (!hasTables && yMeta.get('snapshot')) {
            return;
        }

        const serialized = serializeDiagram(currentDiagram);
        if (serialized === lastSyncedSnapshotRef.current) return;

        const timer = window.setTimeout(() => {
            if (!docRef.current || isApplyingRemoteRef.current) return;
            lastSyncedSnapshotRef.current = serialized;
            docRef.current.transact(() => {
                yMeta.set('snapshot', serialized);
                yMeta.set('updatedBy', profileRef.current.peerId);
                yMeta.set('updatedAt', Date.now());
                currentDiagram.tables?.forEach((t) => {
                    const prev = yPositions.get(t.id);
                    if (
                        !prev ||
                        prev.x !== t.x ||
                        prev.y !== t.y ||
                        prev.width !== (t.width ?? undefined)
                    ) {
                        yPositions.set(t.id, {
                            x: t.x,
                            y: t.y,
                            width: t.width ?? undefined,
                        });
                    }
                });
            }, 'local');
        }, 90);

        return () => window.clearTimeout(timer);
    }, [roomCode, currentDiagram]);

    const broadcastDragPositions = useCallback(
        (positions: Record<string, { x: number; y: number }>) => {
            if (!roomCode || !docRef.current) return;
            const now = Date.now();
            if (now - dragThrottleRef.current < 45) return;
            dragThrottleRef.current = now;

            const yPositions = docRef.current.getMap<{
                x: number;
                y: number;
                width?: number;
            }>('table_positions');
            docRef.current.transact(() => {
                Object.entries(positions).forEach(([tableId, pos]) => {
                    const prev = yPositions.get(tableId);
                    yPositions.set(tableId, {
                        ...(prev ?? {}),
                        x: pos.x,
                        y: pos.y,
                    });
                });
            }, 'local');
        },
        [roomCode]
    );

    const updateCursor = useCallback((pos: { x: number; y: number } | null) => {
        if (!awarenessRef.current) return;
        const now = Date.now();
        if (pos !== null && now - cursorThrottleRef.current < 40) return;
        cursorThrottleRef.current = now;
        awarenessRef.current.setLocalStateField('cursor', pos);
    }, []);

    const updateLocalViewport = useCallback(
        (vp: { x: number; y: number; zoom: number }) => {
            if (!awarenessRef.current) return;
            awarenessRef.current.setLocalStateField('viewport', vp);
        },
        []
    );

    const pingTeamViewport = useCallback(
        (vp: { x: number; y: number; zoom: number }) => {
            if (!awarenessRef.current) return;
            const ping: ViewportPingEvent = {
                id: `${profileRef.current.peerId}_${Date.now()}`,
                x: vp.x,
                y: vp.y,
                zoom: vp.zoom,
                senderName: profileRef.current.displayName,
                senderColor: profileRef.current.color,
                timestamp: Date.now(),
            };
            awarenessRef.current.setLocalStateField('ping', ping);
            toast({
                title: 'Viewport ping sent',
                description:
                    'Teammates in this room can now jump to your current view.',
            });
        },
        [toast]
    );

    const dismissPing = useCallback(() => {
        setLatestPing(null);
    }, []);

    const addTableAnnotation = useCallback(
        (tableId: string, text: string) => {
            const trimmed = text.trim();
            if (!trimmed) return;
            const note: TableStickyAnnotation = {
                id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                tableId,
                authorName: profileRef.current.displayName,
                authorColor: profileRef.current.color,
                authorPeerId: profileRef.current.peerId,
                text: trimmed,
                createdAt: Date.now(),
                resolved: false,
            };

            if (roomCode && docRef.current) {
                const yAnnotations =
                    docRef.current.getMap<TableStickyAnnotation>('annotations');
                docRef.current.transact(() => {
                    yAnnotations.set(note.id, note);
                }, 'local');
            } else {
                setAnnotationsMap((prev) => {
                    const next = { ...prev, [note.id]: note };
                    saveLocalAnnotations(diagramId, next);
                    return next;
                });
            }
        },
        [roomCode, diagramId]
    );

    const toggleResolveAnnotation = useCallback(
        (annotationId: string) => {
            if (roomCode && docRef.current) {
                const yAnnotations =
                    docRef.current.getMap<TableStickyAnnotation>('annotations');
                const existing = yAnnotations.get(annotationId);
                if (!existing) return;
                docRef.current.transact(() => {
                    yAnnotations.set(annotationId, {
                        ...existing,
                        resolved: !existing.resolved,
                    });
                }, 'local');
            } else {
                setAnnotationsMap((prev) => {
                    const existing = prev[annotationId];
                    if (!existing) return prev;
                    const next = {
                        ...prev,
                        [annotationId]: {
                            ...existing,
                            resolved: !existing.resolved,
                        },
                    };
                    saveLocalAnnotations(diagramId, next);
                    return next;
                });
            }
        },
        [roomCode, diagramId]
    );

    const removeTableAnnotation = useCallback(
        (annotationId: string) => {
            if (roomCode && docRef.current) {
                const yAnnotations =
                    docRef.current.getMap<TableStickyAnnotation>('annotations');
                docRef.current.transact(() => {
                    yAnnotations.delete(annotationId);
                }, 'local');
            } else {
                setAnnotationsMap((prev) => {
                    const next = { ...prev };
                    delete next[annotationId];
                    saveLocalAnnotations(diagramId, next);
                    return next;
                });
            }
        },
        [roomCode, diagramId]
    );

    const annotationsByTable = useMemo(() => {
        const grouped: Record<string, TableStickyAnnotation[]> = {};
        Object.values(annotationsMap).forEach((note) => {
            if (!grouped[note.tableId]) {
                grouped[note.tableId] = [];
            }
            grouped[note.tableId].push(note);
        });
        Object.values(grouped).forEach((list) =>
            list.sort((a, b) => a.createdAt - b.createdAt)
        );
        return grouped;
    }, [annotationsMap]);

    const sendChatMessage = useCallback(
        (text: string) => {
            const trimmed = text.trim();
            if (!trimmed || !roomCode || !docRef.current) return;
            const yChat = docRef.current.getArray<TeamChatMessage>('room_chat');
            const msg: TeamChatMessage = {
                id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                senderPeerId: profileRef.current.peerId,
                senderName: profileRef.current.displayName,
                senderColor: profileRef.current.color,
                text: trimmed,
                createdAt: Date.now(),
            };
            docRef.current.transact(() => {
                yChat.push([msg]);
            }, 'local');
        },
        [roomCode]
    );

    return (
        <collabContext.Provider
            value={{
                roomCode,
                isConnected,
                profile,
                updateProfile,
                peers,
                followingPeerId,
                setFollowingPeerId,
                latestPing,
                dismissPing,
                joinRoom,
                leaveRoom,
                createRoom,
                updateCursor,
                updateLocalViewport,
                pingTeamViewport,
                broadcastDragPositions,
                annotationsByTable,
                addTableAnnotation,
                toggleResolveAnnotation,
                removeTableAnnotation,
                isTeamRoomOpen,
                setIsTeamRoomOpen,
                hasReceivedRoomDiagram,
                chatMessages,
                sendChatMessage,
            }}
        >
            {children}
        </collabContext.Provider>
    );
};
