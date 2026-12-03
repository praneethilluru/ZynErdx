import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
    interface Window {
        __zynerdxInstallPrompt?: BeforeInstallPromptEvent | null;
    }
}

const listeners = new Set<() => void>();

const notifyListeners = () => {
    listeners.forEach((fn) => fn());
};

if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        window.__zynerdxInstallPrompt = e as BeforeInstallPromptEvent;
        notifyListeners();
    });

    window.addEventListener('appinstalled', () => {
        window.__zynerdxInstallPrompt = null;
        notifyListeners();
    });

    window.addEventListener('zynerdx-install-ready', notifyListeners);
}

export const usePwaInstall = () => {
    const [, setTick] = useState(0);
    const [isInstalled, setIsInstalled] = useState(() => {
        if (typeof window === 'undefined') return false;
        return window.matchMedia('(display-mode: standalone)').matches;
    });

    useEffect(() => {
        const update = () => setTick((t) => t + 1);
        listeners.add(update);

        const media = window.matchMedia('(display-mode: standalone)');
        const onMediaChange = (e: MediaQueryListEvent) =>
            setIsInstalled(e.matches);
        media.addEventListener('change', onMediaChange);

        return () => {
            listeners.delete(update);
            media.removeEventListener('change', onMediaChange);
        };
    }, []);

    const capturedPrompt =
        typeof window !== 'undefined'
            ? (window.__zynerdxInstallPrompt ?? null)
            : null;
    const canNativeInstall = Boolean(capturedPrompt);

    const promptInstall = useCallback(async (): Promise<boolean> => {
        const deferred = window.__zynerdxInstallPrompt;
        if (!deferred) {
            return false;
        }
        try {
            await deferred.prompt();
            const result = await deferred.userChoice;
            window.__zynerdxInstallPrompt = null;
            if (result.outcome === 'accepted') {
                setIsInstalled(true);
            }
            notifyListeners();
            return result.outcome === 'accepted';
        } catch {
            return false;
        }
    }, []);

    return {
        isInstalled,
        canNativeInstall,
        promptInstall,
    };
};
