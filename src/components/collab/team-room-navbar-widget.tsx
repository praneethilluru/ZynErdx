import React from 'react';
import { Button } from '@/components/button/button';
import { useCollabOptional } from '@/hooks/use-collab';
import { QrCode, Users } from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';

export const TeamRoomNavbarWidget: React.FC = () => {
    const collab = useCollabOptional();
    if (!collab) return null;

    const { roomCode, peers, setIsTeamRoomOpen, profile } = collab;

    if (!roomCode) {
        return (
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setIsTeamRoomOpen(true)}
                        className="h-7 gap-1.5 border-emerald-500/30 bg-emerald-500/10 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                        <Users className="size-3.5" />
                        <span className="hidden lg:inline">Team Room</span>
                    </Button>
                </TooltipTrigger>
                <TooltipContent>
                    Start or join a zero-login live collaboration room
                </TooltipContent>
            </Tooltip>
        );
    }

    return (
        <div className="flex items-center gap-1.5">
            <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsTeamRoomOpen(true)}
                className="h-7 gap-2 border-emerald-500/40 bg-emerald-500/10 px-2.5 text-xs font-medium hover:bg-emerald-500/20"
            >
                <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                <span className="font-mono font-bold tracking-wider text-emerald-700 dark:text-emerald-300">
                    {roomCode}
                </span>
                <div className="hidden items-center -space-x-1 sm:flex">
                    <span
                        className="inline-flex size-4 items-center justify-center rounded-full border border-background text-[9px] font-bold text-white"
                        style={{ backgroundColor: profile.color }}
                        title={`${profile.displayName} (You)`}
                    >
                        {profile.displayName.charAt(0).toUpperCase()}
                    </span>
                    {peers.slice(0, 3).map((peer) => (
                        <span
                            key={peer.clientId}
                            className="inline-flex size-4 items-center justify-center rounded-full border border-background text-[9px] font-bold text-white"
                            style={{ backgroundColor: peer.color }}
                            title={peer.name}
                        >
                            {peer.name.charAt(0).toUpperCase()}
                        </span>
                    ))}
                </div>
                <span className="text-[11px] text-muted-foreground">
                    {peers.length + 1}
                </span>
                <QrCode className="size-3.5 text-muted-foreground" />
            </Button>
        </div>
    );
};
