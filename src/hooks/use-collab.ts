import { useContext } from 'react';
import { collabContext } from '@/context/collab-context/collab-context';

export const useCollab = () => {
    const ctx = useContext(collabContext);
    if (!ctx) {
        throw new Error('useCollab must be used within a CollabProvider');
    }
    return ctx;
};

export const useCollabOptional = () => useContext(collabContext);
