import React from 'react';
import { Link } from 'react-router-dom';
import { Github } from 'lucide-react';
import { Logo } from '@/components/logo/logo';
import { DiagramName } from './diagram-name';
import { LastSaved } from './last-saved';
import { Menu } from './menu/menu';
import { TeamRoomNavbarWidget } from '@/components/collab/team-room-navbar-widget';
import { SchemaInsightsButton } from '@/components/collab/schema-insights-button';
import { LineageExplorerButton } from '@/components/collab/lineage-explorer-button';
import { CodegenButton } from '@/components/collab/codegen-button';
import { MigrationDiffButton } from '@/components/collab/migration-diff-button';
import { ThemeToggleButton } from '@/components/collab/theme-toggle-button';
import { InstallAppButton } from '@/components/pwa/install-app-button';
import { CommandPalette } from '@/components/collab/command-palette';

export interface TopNavbarProps {}

export const TopNavbar: React.FC<TopNavbarProps> = () => {
    return (
        <nav className="flex flex-col justify-between gap-2 overflow-hidden border-b px-3 md:h-12 md:flex-row md:items-center md:px-4">
            <div className="flex shrink-0 flex-col justify-between gap-x-2 md:flex-row md:justify-normal">
                <div className="flex items-center justify-between pt-[8px] font-primary md:py-[10px]">
                    <Link to="/" className="cursor-pointer">
                        <Logo size="sm" />
                    </Link>
                </div>
                <Menu />
            </div>
            <div className="flex min-w-0 flex-1 justify-center overflow-hidden">
                <DiagramName />
            </div>
            <div className="hidden shrink-0 items-center justify-end gap-1.5 sm:flex">
                <div className="hidden 2xl:flex">
                    <LastSaved />
                </div>
                <CommandPalette />
                <SchemaInsightsButton />
                <LineageExplorerButton />
                <CodegenButton />
                <MigrationDiffButton />
                <TeamRoomNavbarWidget />
                <InstallAppButton className="h-7 px-2 text-xs" />
                <ThemeToggleButton />
                <a
                    href="https://github.com/praneethilluru/ZynErdx"
                    target="_blank"
                    rel="noreferrer"
                    className="hidden h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:inline-flex"
                    title="ZynErdx on GitHub"
                >
                    <Github className="size-3.5" />
                    <span className="hidden 2xl:inline">ZynErdx</span>
                </a>
            </div>
        </nav>
    );
};
