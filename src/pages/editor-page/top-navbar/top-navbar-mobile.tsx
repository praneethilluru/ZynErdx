import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '@/components/logo/logo';
import { DiagramName } from './diagram-name';
import { LanguageNav } from './language-nav/language-nav';
import { Menu } from './menu/menu';
import { Button } from '@/components/button/button';
import { useSidebar } from '@/components/sidebar/use-sidebar';
import { MenuIcon } from 'lucide-react';
import { TeamRoomNavbarWidget } from '@/components/collab/team-room-navbar-widget';
import { SchemaInsightsButton } from '@/components/collab/schema-insights-button';
import { InstallAppButton } from '@/components/pwa/install-app-button';

export interface TopNavbarMobileProps {}

export const TopNavbarMobile: React.FC<TopNavbarMobileProps> = () => {
    const { toggleSidebar } = useSidebar();

    return (
        <nav className="flex flex-col justify-between border-b px-3 md:h-12 md:flex-row md:items-center md:px-4">
            <div className="flex flex-1 flex-col justify-between gap-x-1 md:flex-row md:justify-normal">
                <div className="flex items-center justify-between pt-[8px] font-primary md:py-[10px]">
                    <div className="flex items-center gap-2">
                        <Button
                            size={'icon'}
                            variant="ghost"
                            onClick={toggleSidebar}
                        >
                            <MenuIcon className="size-5" />
                        </Button>
                        <Link to="/" className="cursor-pointer">
                            <Logo size="sm" />
                        </Link>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <SchemaInsightsButton />
                        <TeamRoomNavbarWidget />
                        <InstallAppButton compact className="h-7 px-2" />
                        <LanguageNav />
                    </div>
                </div>
                <Menu />
            </div>

            <div className="flex flex-1 justify-center pb-2 pt-1">
                <DiagramName />
            </div>
        </nav>
    );
};
