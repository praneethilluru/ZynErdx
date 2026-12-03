import React from 'react';
import { Button } from '@/components/button/button';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { CheckCircle2, MonitorDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface InstallAppButtonProps {
    className?: string;
    compact?: boolean;
}

export const InstallAppButton: React.FC<InstallAppButtonProps> = ({
    className,
    compact = false,
}) => {
    const { isInstalled, canNativeInstall, promptInstall } = usePwaInstall();

    if (isInstalled) {
        return (
            <span
                className={cn(
                    'inline-flex h-7 items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 text-xs font-medium text-emerald-600 dark:text-emerald-300',
                    className
                )}
            >
                <CheckCircle2 className="size-3.5" />
                {!compact && <span>Installed</span>}
            </span>
        );
    }

    const handleInstall = async () => {
        if (canNativeInstall) {
            await promptInstall();
            return;
        }
        // If browser hasn't fired beforeinstallprompt yet, trigger a reload-free check
        // or open the standalone app view if prompted directly by Chrome's PWA handler
        const win = window as unknown as {
            chrome?: { webstore?: unknown };
        };
        if (win && 'navigator' in window && navigator.serviceWorker) {
            try {
                await navigator.serviceWorker.ready;
                await promptInstall();
            } catch {
                // Browser will show native address-bar install badge once criteria settle
            }
        }
    };

    return (
        <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleInstall()}
            className={cn('gap-1.5', className)}
            title="Install ZynErdx as a standalone app"
        >
            <MonitorDown className="size-3.5 text-cyan-500" />
            {!compact && <span>Install</span>}
        </Button>
    );
};
