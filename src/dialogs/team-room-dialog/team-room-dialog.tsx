import React, { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useReactFlow } from '@xyflow/react';
import { AnimatePresence, motion } from 'motion/react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Button } from '@/components/button/button';
import { Input } from '@/components/input/input';
import { Label } from '@/components/label/label';
import { useCollab } from '@/hooks/use-collab';
import {
    COLLAB_AVATAR_COLORS,
    generateDefaultDisplayName,
    generateRoomCode,
    getShareableRoomUrl,
    isValidRoomCode,
    normalizeRoomCode,
    pickRandomAvatarColor,
} from '@/lib/collab/room-utils';
import {
    Check,
    Copy,
    Eye,
    EyeOff,
    Link2,
    LogOut,
    MessageSquare,
    QrCode,
    Radio,
    Send,
    Sparkles,
    Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const TeamRoomDialog: React.FC = () => {
    const {
        roomCode,
        isConnected,
        profile,
        updateProfile,
        peers,
        followingPeerId,
        setFollowingPeerId,
        joinRoom,
        leaveRoom,
        createRoom,
        pingTeamViewport,
        isTeamRoomOpen,
        setIsTeamRoomOpen,
        chatMessages,
        sendChatMessage,
    } = useCollab();
    const { getViewport } = useReactFlow();

    const [joinCodeInput, setJoinCodeInput] = useState('');
    const [chatInput, setChatInput] = useState('');
    const [previewCode, setPreviewCode] = useState(() => generateRoomCode());
    const [copiedType, setCopiedType] = useState<'code' | 'url' | null>(null);

    const handleDialogOpenChange = useCallback(
        (open: boolean) => {
            setIsTeamRoomOpen(open);
            if (!open && !roomCode) {
                setPreviewCode(generateRoomCode());
            }
        },
        [roomCode, setIsTeamRoomOpen]
    );

    // Assign a new random display name & color every time the dialog opens outside a room
    useEffect(() => {
        if (isTeamRoomOpen && !roomCode) {
            updateProfile({
                displayName: generateDefaultDisplayName(),
                color: pickRandomAvatarColor(),
            });
        }
    }, [isTeamRoomOpen, roomCode, updateProfile]);

    const shareUrl = roomCode ? getShareableRoomUrl(roomCode) : '';

    const handleCopy = useCallback((value: string, type: 'code' | 'url') => {
        if (!value) return;
        void navigator.clipboard.writeText(value);
        setCopiedType(type);
        setTimeout(() => setCopiedType(null), 1800);
    }, []);

    const handleCreateRoom = useCallback(() => {
        joinRoom(previewCode);
    }, [joinRoom, previewCode]);

    const handleJoinRoom = useCallback(
        (e: React.FormEvent) => {
            e.preventDefault();
            if (!isValidRoomCode(joinCodeInput)) return;
            joinRoom(normalizeRoomCode(joinCodeInput));
            setJoinCodeInput('');
        },
        [joinCodeInput, joinRoom]
    );

    const handlePingTeam = useCallback(() => {
        const vp = getViewport();
        pingTeamViewport(vp);
    }, [getViewport, pingTeamViewport]);

    return (
        <Dialog open={isTeamRoomOpen} onOpenChange={handleDialogOpenChange}>
            <DialogContent
                className="flex max-h-[92vh] w-full flex-col overflow-y-auto sm:max-w-[580px]"
                showClose
            >
                <DialogHeader>
                    <div className="flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 text-emerald-500">
                            <Users className="size-4" />
                        </div>
                        <div>
                            <DialogTitle className="font-primary text-lg font-bold">
                                Zero-Login Team Room
                            </DialogTitle>
                            <DialogDescription className="text-xs">
                                Collaborate live with Yjs WebRTC &amp; instant
                                multi-tab sync. No sign-up required.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                {/* Teammate Identity Bar */}
                <div className="rounded-lg border bg-muted/30 p-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex-1">
                            <Label
                                htmlFor="collab-display-name"
                                className="text-xs font-medium text-muted-foreground"
                            >
                                Your Display Name
                            </Label>
                            <Input
                                id="collab-display-name"
                                value={profile.displayName}
                                onChange={(e) =>
                                    updateProfile({
                                        displayName: e.target.value,
                                    })
                                }
                                maxLength={28}
                                placeholder="e.g. Praneeth"
                                className="mt-1 h-8 text-sm"
                            />
                        </div>
                        <div>
                            <Label className="text-xs font-medium text-muted-foreground">
                                Cursor Color
                            </Label>
                            <div className="mt-1.5 flex items-center gap-1.5">
                                {COLLAB_AVATAR_COLORS.map((color) => (
                                    <button
                                        key={color}
                                        type="button"
                                        onClick={() => updateProfile({ color })}
                                        aria-label={`Select color ${color}`}
                                        className={cn(
                                            'size-6 rounded-full border-2 transition-transform hover:scale-110',
                                            profile.color === color
                                                ? 'border-foreground scale-110'
                                                : 'border-transparent'
                                        )}
                                        style={{ backgroundColor: color }}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {!roomCode ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {/* Create Room Card */}
                        <div className="flex flex-col justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                            <div>
                                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                    <Sparkles className="size-3.5" />
                                    <span>Host New Room</span>
                                </div>
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    Start a live session for your current ER
                                    diagram and invite teammates via code, URL,
                                    or QR.
                                </p>
                                <div className="mt-3 flex items-center justify-between overflow-hidden rounded-lg border bg-background px-3 py-2">
                                    <AnimatePresence mode="popLayout">
                                        <motion.span
                                            key={previewCode}
                                            initial={{
                                                opacity: 0,
                                                y: 8,
                                                filter: 'blur(3px)',
                                            }}
                                            animate={{
                                                opacity: 1,
                                                y: 0,
                                                filter: 'blur(0px)',
                                            }}
                                            exit={{
                                                opacity: 0,
                                                y: -8,
                                                filter: 'blur(3px)',
                                            }}
                                            transition={{
                                                duration: 0.28,
                                                ease: [0.22, 1, 0.36, 1],
                                            }}
                                            className="font-mono text-base font-bold tracking-wider text-foreground"
                                        >
                                            {previewCode}
                                        </motion.span>
                                    </AnimatePresence>
                                    <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                        Ready
                                    </span>
                                </div>
                            </div>
                            <Button
                                type="button"
                                onClick={handleCreateRoom}
                                className="mt-4 w-full bg-gradient-to-r from-emerald-500 to-cyan-500 font-semibold text-slate-950 hover:from-emerald-400 hover:to-cyan-400"
                            >
                                Start Live Room
                            </Button>
                        </div>

                        {/* Join Room Card */}
                        <form
                            onSubmit={handleJoinRoom}
                            className="flex flex-col justify-between rounded-xl border bg-card p-4"
                        >
                            <div>
                                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                                    <Link2 className="size-3.5" />
                                    <span>Join Existing Room</span>
                                </div>
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    Paste a teammate&apos;s 6-character room
                                    code to sync onto their live canvas.
                                </p>
                                <Input
                                    value={joinCodeInput}
                                    onChange={(e) =>
                                        setJoinCodeInput(
                                            e.target.value.toUpperCase()
                                        )
                                    }
                                    placeholder="e.g. ZYN-482"
                                    className="mt-3 font-mono text-sm uppercase tracking-wider"
                                    maxLength={10}
                                />
                            </div>
                            <Button
                                type="submit"
                                variant="outline"
                                disabled={!isValidRoomCode(joinCodeInput)}
                                className="mt-4 w-full"
                            >
                                Join Team Room
                            </Button>
                        </form>
                    </div>
                ) : (
                    <div className="flex flex-col gap-4">
                        {/* Active Room Status + Share Details + QR Code */}
                        <div className="grid grid-cols-1 gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:grid-cols-[1fr_auto]">
                            <div className="flex flex-col justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                                        <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                                        {isConnected
                                            ? 'Live Room Active'
                                            : 'Connecting...'}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {peers.length}{' '}
                                        {peers.length === 1
                                            ? 'teammate'
                                            : 'teammates'}{' '}
                                        connected
                                    </span>
                                </div>

                                <div>
                                    <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                                        Room Code
                                    </Label>
                                    <div className="mt-1 flex items-center gap-2">
                                        <div className="flex-1 rounded-md border bg-background px-3 py-1.5 font-mono text-lg font-bold tracking-widest text-foreground">
                                            {roomCode}
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                handleCopy(roomCode, 'code')
                                            }
                                            className="h-9 gap-1.5"
                                        >
                                            {copiedType === 'code' ? (
                                                <>
                                                    <Check className="size-3.5 text-emerald-500" />
                                                    Copied
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="size-3.5" />
                                                    Copy
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                </div>

                                <div>
                                    <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                                        Direct Invite URL
                                    </Label>
                                    <div className="mt-1 flex items-center gap-2">
                                        <Input
                                            readOnly
                                            value={shareUrl}
                                            className="h-8 font-mono text-xs"
                                        />
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                handleCopy(shareUrl, 'url')
                                            }
                                            className="h-8 gap-1.5"
                                        >
                                            {copiedType === 'url' ? (
                                                <>
                                                    <Check className="size-3.5 text-emerald-500" />
                                                    Copied
                                                </>
                                            ) : (
                                                <>
                                                    <Link2 className="size-3.5" />
                                                    Link
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Client-Side SVG QR Code */}
                            <div className="flex flex-col items-center justify-center rounded-lg border bg-white p-3 text-slate-900 shadow-sm">
                                <QRCodeSVG
                                    value={shareUrl}
                                    size={124}
                                    level="M"
                                    includeMargin={false}
                                    fgColor="#0F172A"
                                    bgColor="#FFFFFF"
                                />
                                <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                    <QrCode className="size-3 text-emerald-600" />
                                    Scan to Join
                                </span>
                            </div>
                        </div>

                        {/* Connected Teammates & Viewport Controls */}
                        <div className="rounded-xl border bg-card p-3">
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-foreground">
                                    Connected Teammates ({peers.length + 1})
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={handlePingTeam}
                                    className="h-7 gap-1.5 text-xs"
                                >
                                    <Radio className="size-3.5 text-emerald-500" />
                                    Ping Team to My View
                                </Button>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between rounded-md bg-muted/40 px-2.5 py-1.5 text-xs">
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="size-2.5 rounded-full"
                                            style={{
                                                backgroundColor: profile.color,
                                            }}
                                        />
                                        <span className="font-medium">
                                            {profile.displayName}
                                        </span>
                                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                            You
                                        </span>
                                    </div>
                                </div>

                                {peers.length === 0 ? (
                                    <p className="p-2 text-xs text-muted-foreground">
                                        Waiting for teammates... Open the invite
                                        URL in another browser tab or scan the
                                        QR code to test live sync immediately.
                                    </p>
                                ) : (
                                    peers.map((peer) => {
                                        const isFollowing =
                                            followingPeerId === peer.peerId;
                                        return (
                                            <div
                                                key={peer.clientId}
                                                className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className="size-2.5 rounded-full"
                                                        style={{
                                                            backgroundColor:
                                                                peer.color,
                                                        }}
                                                    />
                                                    <span className="font-medium">
                                                        {peer.name}
                                                    </span>
                                                </div>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={
                                                        isFollowing
                                                            ? 'default'
                                                            : 'ghost'
                                                    }
                                                    onClick={() =>
                                                        setFollowingPeerId(
                                                            isFollowing
                                                                ? null
                                                                : peer.peerId
                                                        )
                                                    }
                                                    className="h-6 gap-1 px-2 text-[11px]"
                                                >
                                                    {isFollowing ? (
                                                        <>
                                                            <EyeOff className="size-3" />
                                                            Following
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Eye className="size-3" />
                                                            Follow
                                                        </>
                                                    )}
                                                </Button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* Live Room Chat */}
                        <div className="rounded-xl border bg-card p-3">
                            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                <MessageSquare className="size-3.5 text-cyan-500" />
                                <span>Room Chat</span>
                            </div>
                            <div className="flex max-h-28 flex-col gap-1.5 overflow-y-auto pr-1">
                                {chatMessages.length === 0 ? (
                                    <p className="py-1 text-xs text-muted-foreground">
                                        No messages yet. Say hi or share a
                                        schema review note.
                                    </p>
                                ) : (
                                    chatMessages.map((msg) => (
                                        <div
                                            key={msg.id}
                                            className="flex items-start gap-2 rounded-md bg-muted/40 px-2.5 py-1.5 text-xs"
                                        >
                                            <span
                                                className="mt-1 size-2 shrink-0 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        msg.senderColor,
                                                }}
                                            />
                                            <div className="min-w-0 flex-1">
                                                <span className="font-semibold text-foreground">
                                                    {msg.senderName}:{' '}
                                                </span>
                                                <span className="break-words text-muted-foreground">
                                                    {msg.text}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    if (!chatInput.trim()) return;
                                    sendChatMessage(chatInput);
                                    setChatInput('');
                                }}
                                className="mt-2 flex gap-1.5"
                            >
                                <Input
                                    value={chatInput}
                                    onChange={(e) =>
                                        setChatInput(e.target.value)
                                    }
                                    placeholder="Message teammates..."
                                    className="h-7 text-xs"
                                />
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={!chatInput.trim()}
                                    className="h-7 gap-1 px-2.5 text-xs"
                                >
                                    <Send className="size-3" />
                                </Button>
                            </form>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    createRoom();
                                }}
                                className="text-xs text-muted-foreground"
                            >
                                New Room Code
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => {
                                    leaveRoom();
                                    setPreviewCode(generateRoomCode());
                                }}
                                className="gap-1.5"
                            >
                                <LogOut className="size-3.5" />
                                Leave Room
                            </Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
};
