import React from 'react';
import { Button } from '@/components/button/button';
import { useTheme } from '@/hooks/use-theme';
import { Moon, Sun } from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';

export const ThemeToggleButton: React.FC = () => {
    const { effectiveTheme, setTheme } = useTheme();
    const isDark = effectiveTheme === 'dark';

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setTheme(isDark ? 'light' : 'dark')}
                    aria-label={
                        isDark ? 'Switch to light mode' : 'Switch to dark mode'
                    }
                    className="size-7 p-0"
                >
                    {isDark ? (
                        <Sun className="size-3.5 text-amber-400" />
                    ) : (
                        <Moon className="size-3.5 text-slate-600" />
                    )}
                </Button>
            </TooltipTrigger>
            <TooltipContent>
                {isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            </TooltipContent>
        </Tooltip>
    );
};
