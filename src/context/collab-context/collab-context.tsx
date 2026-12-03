import { createContext } from 'react';
import type { CollabProfile } from '@/lib/collab/room-utils';

export interface CollabPeer {
    clientId: number;
    peerId: string;
    name: string;
    color: string;
    cursor: { x: number; y: number } | null;
    viewport?: { x: number; y: number; zoom: number };
    lastPingAt?: number;
}

export interface TableStickyAnnotation {
    id: string;
    tableId: string;
    authorName: string;
    authorColor: string;
    authorPeerId: string;
    text: string;
    createdAt: number;
    resolved?: boolean;
}

export interface ViewportPingEvent {
    id: string;
    x: number;
    y: number;
    zoom: number;
    senderName: string;
    senderColor: string;
    timestamp: number;
}

export interface TeamChatMessage {
    id: string;
    senderPeerId: string;
    senderName: string;
    senderColor: string;
    text: string;
    createdAt: number;
}

export interface CollabContextValue {
    roomCode: string | null;
    isConnected: boolean;
    profile: CollabProfile;
    updateProfile: (
        partial: Partial<Pick<CollabProfile, 'displayName' | 'color'>>
    ) => void;
    peers: CollabPeer[];
    followingPeerId: string | null;
    setFollowingPeerId: (peerId: string | null) => void;
    latestPing: ViewportPingEvent | null;
    dismissPing: () => void;
    joinRoom: (code: string) => void;
    leaveRoom: () => void;
    createRoom: () => string;
    updateCursor: (pos: { x: number; y: number } | null) => void;
    updateLocalViewport: (vp: { x: number; y: number; zoom: number }) => void;
    pingTeamViewport: (vp: { x: number; y: number; zoom: number }) => void;
    broadcastDragPositions: (
        positions: Record<string, { x: number; y: number }>
    ) => void;
    annotationsByTable: Record<string, TableStickyAnnotation[]>;
    addTableAnnotation: (tableId: string, text: string) => void;
    toggleResolveAnnotation: (annotationId: string) => void;
    removeTableAnnotation: (annotationId: string) => void;
    isTeamRoomOpen: boolean;
    setIsTeamRoomOpen: (open: boolean) => void;
    hasReceivedRoomDiagram: boolean;
    chatMessages: TeamChatMessage[];
    sendChatMessage: (text: string) => void;
}

export const collabContext = createContext<CollabContextValue | null>(null);
