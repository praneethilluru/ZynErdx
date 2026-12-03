export const COLLAB_AVATAR_COLORS = [
    '#10B981', // Emerald
    '#06B6D4', // Cyan
    '#8B5CF6', // Violet
    '#F59E0B', // Amber
    '#EC4899', // Pink
    '#3B82F6', // Blue
    '#EF4444', // Rose
    '#14B8A6', // Teal
] as const;

const ADJECTIVES = [
    'Swift',
    'Schema',
    'Vector',
    'Atomic',
    'Prism',
    'Index',
    'Query',
    'Neon',
    'Quantum',
    'Cobalt',
    'Emerald',
    'Hyper',
    'Lunar',
    'Nova',
    'Vertex',
    'Stellar',
];

const NOUNS = [
    'Architect',
    'Builder',
    'Planner',
    'Runner',
    'Modeler',
    'Wizard',
    'Craft',
    'Pilot',
    'Engine',
    'Forge',
    'Spark',
    'Beacon',
    'Navigator',
    'Mapper',
    'Studio',
    'Pulse',
];

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const generateRoomCode = (): string => {
    let partA = '';
    let partB = '';
    for (let i = 0; i < 3; i++) {
        partA += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
        partB += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    return `${partA}-${partB}`;
};

export const normalizeRoomCode = (raw: string): string => {
    const cleaned = raw
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8);

    if (cleaned.length === 6) {
        return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
    }
    return raw.trim().toUpperCase().replace(/\s+/g, '-');
};

export const isValidRoomCode = (raw: string): boolean => {
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return cleaned.length >= 4 && cleaned.length <= 10;
};

export const getShareableRoomUrl = (roomCode: string): string => {
    const normalized = normalizeRoomCode(roomCode);
    if (typeof window === 'undefined') {
        return `/studio?room=${encodeURIComponent(normalized)}`;
    }
    return `${window.location.origin}/studio?room=${encodeURIComponent(normalized)}`;
};

export const generateDefaultDisplayName = (): string => {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const num = Math.floor(10 + Math.random() * 89);
    return `${adj} ${noun} ${num}`;
};

export const pickRandomAvatarColor = (): string => {
    return COLLAB_AVATAR_COLORS[
        Math.floor(Math.random() * COLLAB_AVATAR_COLORS.length)
    ];
};

const PROFILE_STORAGE_KEY = 'zynerdx_collab_profile_v1';

export interface CollabProfile {
    displayName: string;
    color: string;
    peerId: string;
}

export const loadStoredProfile = (): CollabProfile => {
    try {
        const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as Partial<CollabProfile>;
            if (parsed.displayName && parsed.color && parsed.peerId) {
                return {
                    displayName: parsed.displayName,
                    color: parsed.color,
                    peerId: parsed.peerId,
                };
            }
        }
    } catch {
        // Ignore storage errors
    }

    const fresh: CollabProfile = {
        displayName: generateDefaultDisplayName(),
        color: pickRandomAvatarColor(),
        peerId: `peer_${Math.random().toString(36).slice(2, 10)}`,
    };
    saveStoredProfile(fresh);
    return fresh;
};

export const saveStoredProfile = (profile: CollabProfile): void => {
    try {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
        // Ignore storage errors
    }
};
