import React, { useEffect, useRef } from 'react';
import { useOnViewportChange, useReactFlow, useViewport } from '@xyflow/react';
import { useCollabOptional } from '@/hooks/use-collab';
import { Button } from '@/components/button/button';
import { EyeOff, Navigation, X } from 'lucide-react';

export const MultiplayerCursors: React.FC = () => {
    const collab = useCollabOptional();
    const { x: vpX, y: vpY, zoom } = useViewport();
    const { setViewport } = useReactFlow();
    const lastBroadcastRef = useRef<number>(0);

    const roomCode = collab?.roomCode ?? null;
    const peers = collab?.peers;
    const followingPeerId = collab?.followingPeerId ?? null;
    const setFollowingPeerId = collab?.setFollowingPeerId;
    const latestPing = collab?.latestPing ?? null;
    const dismissPing = collab?.dismissPing;
    const updateLocalViewport = collab?.updateLocalViewport;

    useOnViewportChange({
        onChange: (vp) => {
            if (!roomCode || !updateLocalViewport) return;
            const now = Date.now();
            if (now - lastBroadcastRef.current < 120) return;
            lastBroadcastRef.current = now;
            updateLocalViewport(vp);
        },
    });

    // Follow teammate viewport when followingPeerId is active
    useEffect(() => {
        if (!followingPeerId || !peers || !setFollowingPeerId) return;
        const targetPeer = peers.find((p) => p.peerId === followingPeerId);
        if (!targetPeer) {
            return;
        }
        if (targetPeer.viewport) {
            void setViewport(targetPeer.viewport, { duration: 180 });
        }
    }, [followingPeerId, peers, setFollowingPeerId, setViewport]);

    if (!collab || !roomCode) {
        return null;
    }

    const followedPeer = followingPeerId
        ? collab.peers.find((p) => p.peerId === followingPeerId)
        : null;

    return (
        <>
            {/* Live Multiplayer Cursors Overlay */}
            <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
                {collab.peers.map((peer) => {
                    if (!peer.cursor) return null;
                    const screenX = peer.cursor.x * zoom + vpX;
                    const screenY = peer.cursor.y * zoom + vpY;

                    return (
                        <div
                            key={peer.clientId}
                            className="absolute left-0 top-0 transition-transform duration-75 ease-out"
                            style={{
                                transform: `translate3d(${screenX}px, ${screenY}px, 0)`,
                            }}
                        >
                            <svg
                                width="20"
                                height="20"
                                viewBox="0 0 24 24"
                                fill="none"
                                className="-translate-x-0.5 -translate-y-0.5 drop-shadow"
                            >
                                <path
                                    d="M4 3L19 11L12 13L9 20L4 3Z"
                                    fill={peer.color}
                                    stroke="#FFFFFF"
                                    strokeWidth="1.6"
                                    strokeLinejoin="round"
                                />
                            </svg>
                            <div
                                className="-mt-1 ml-3 inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm"
                                style={{ backgroundColor: peer.color }}
                            >
                                {peer.name}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Viewport Ping & Follow HUD Banner */}
            {(latestPing || followedPeer) && (
                <div className="pointer-events-none absolute left-1/2 top-3 z-40 flex -translate-x-1/2 flex-col items-center gap-2">
                    {followedPeer && (
                        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-emerald-500/40 bg-background/95 px-3 py-1 text-xs shadow-md backdrop-blur-md">
                            <span
                                className="size-2 animate-pulse rounded-full"
                                style={{ backgroundColor: followedPeer.color }}
                            />
                            <span className="font-medium">
                                Following {followedPeer.name}
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => collab.setFollowingPeerId(null)}
                                className="h-5 gap-1 px-1.5 text-[11px]"
                            >
                                <EyeOff className="size-3" />
                                Stop
                            </Button>
                        </div>
                    )}

                    {latestPing && (
                        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-cyan-500/40 bg-background/95 px-3 py-1 text-xs shadow-md backdrop-blur-md">
                            <span
                                className="size-2 rounded-full"
                                style={{
                                    backgroundColor: latestPing.senderColor,
                                }}
                            />
                            <span>
                                <strong>{latestPing.senderName}</strong> shared
                                their view
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                    void setViewport(
                                        {
                                            x: latestPing.x,
                                            y: latestPing.y,
                                            zoom: latestPing.zoom,
                                        },
                                        { duration: 350 }
                                    );
                                    dismissPing?.();
                                }}
                                className="h-5 gap-1 px-2 text-[11px] font-semibold"
                            >
                                <Navigation className="size-3" />
                                Jump to View
                            </Button>
                            <button
                                type="button"
                                onClick={() => dismissPing?.()}
                                aria-label="Dismiss ping"
                                className="text-muted-foreground hover:text-foreground"
                            >
                                <X className="size-3.5" />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </>
    );
};
