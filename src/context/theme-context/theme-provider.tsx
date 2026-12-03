import React, { useEffect, useState, useCallback } from 'react';
import { flushSync } from 'react-dom';
import type { EffectiveTheme, Theme } from './theme-context';
import { ThemeContext } from './theme-context';
import { useMediaQuery } from 'react-responsive';
import { useLocalConfig } from '@/hooks/use-local-config';
import { useHotkeys } from 'react-hotkeys-hook';
import {
    KeyboardShortcutAction,
    keyboardShortcutsForOS,
} from '../keyboard-shortcuts-context/keyboard-shortcuts';

export const ThemeProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const { theme, setTheme } = useLocalConfig();
    const isDarkSystemTheme = useMediaQuery({
        query: '(prefers-color-scheme: dark)',
    });

    const systemTheme = isDarkSystemTheme ? 'dark' : 'light';

    const [effectiveTheme, setEffectiveTheme] =
        useState<EffectiveTheme>(systemTheme);

    useEffect(() => {
        setEffectiveTheme(theme === 'system' ? systemTheme : theme);
    }, [theme, systemTheme]);

    useEffect(() => {
        if (effectiveTheme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [effectiveTheme]);

    const applyThemeSmoothly = useCallback(
        (nextTheme: Theme) => {
            const root = document.documentElement;
            const nextIsDark =
                nextTheme === 'dark' ||
                (nextTheme === 'system' &&
                    window.matchMedia('(prefers-color-scheme: dark)').matches);

            const commitTheme = () => {
                root.classList.toggle('dark', nextIsDark);
                flushSync(() => {
                    setTheme(nextTheme);
                });
            };

            const docWithVT = document as Document & {
                startViewTransition?: (cb: () => void) => {
                    finished?: Promise<void>;
                };
            };

            if (
                typeof docWithVT.startViewTransition === 'function' &&
                !window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ) {
                docWithVT.startViewTransition(() => {
                    commitTheme();
                });
                return;
            }

            root.classList.add('theme-transitioning');
            commitTheme();
            window.setTimeout(() => {
                root.classList.remove('theme-transitioning');
            }, 380);
        },
        [setTheme]
    );

    const handleThemeToggle = useCallback(() => {
        if (theme === 'system') {
            applyThemeSmoothly(effectiveTheme === 'dark' ? 'light' : 'dark');
        } else {
            applyThemeSmoothly(theme === 'dark' ? 'light' : 'dark');
        }
    }, [theme, effectiveTheme, applyThemeSmoothly]);

    useHotkeys(
        keyboardShortcutsForOS[KeyboardShortcutAction.TOGGLE_THEME]
            .keyCombination,
        handleThemeToggle,
        {
            preventDefault: true,
            enableOnFormTags: true,
        },
        [handleThemeToggle]
    );

    return (
        <ThemeContext.Provider
            value={{ theme, setTheme: applyThemeSmoothly, effectiveTheme }}
        >
            {children}
        </ThemeContext.Provider>
    );
};
