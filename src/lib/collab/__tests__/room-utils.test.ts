import { describe, expect, it } from 'vitest';
import {
    COLLAB_AVATAR_COLORS,
    generateDefaultDisplayName,
    generateRoomCode,
    getShareableRoomUrl,
    isValidRoomCode,
    loadStoredProfile,
    normalizeRoomCode,
    pickRandomAvatarColor,
    saveStoredProfile,
} from '@/lib/collab/room-utils';

describe('ZynErdx Team Room Utilities', () => {
    it('generates non-empty varied teammate display names and valid avatar colors', () => {
        const names = new Set<string>();
        for (let i = 0; i < 15; i++) {
            const name = generateDefaultDisplayName();
            expect(name.split(' ').length).toBe(3);
            names.add(name);
            const color = pickRandomAvatarColor();
            expect(COLLAB_AVATAR_COLORS).toContain(color);
        }
        expect(names.size).toBeGreaterThan(1);
    });

    it('validates, normalizes, and builds shareable URLs for room codes', () => {
        const code = generateRoomCode();
        expect(isValidRoomCode(code)).toBe(true);
        expect(normalizeRoomCode('ab-c123')).toBe('ABC-123');
        expect(isValidRoomCode('a')).toBe(false);
        expect(getShareableRoomUrl('abc123')).toContain('/studio?room=ABC-123');
    });

    it('persists and loads collab profile from localStorage', () => {
        const profile = {
            displayName: 'Nova Architect 42',
            color: '#06B6D4',
            peerId: 'peer_test42',
        };
        saveStoredProfile(profile);
        expect(loadStoredProfile()).toEqual(profile);
    });
});
