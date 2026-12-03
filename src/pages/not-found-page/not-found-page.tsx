import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '@/components/logo/logo';
import { Button } from '@/components/button/button';

export const NotFoundPage: React.FC = () => {
    return (
        <section className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-center">
            <Logo size="lg" className="mb-8" />
            <h1 className="mb-3 font-primary text-7xl font-extrabold tracking-tight text-foreground lg:text-8xl">
                404
            </h1>
            <p className="mb-2 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                Page not found
            </p>
            <p className="mb-8 max-w-md text-base text-muted-foreground">
                Sorry, we couldn&apos;t locate that route. Jump back to ZynErdx
                home or launch the diagram studio.
            </p>
            <div className="flex items-center gap-3">
                <Button asChild variant="outline">
                    <Link to="/">Back to Home</Link>
                </Button>
                <Button
                    asChild
                    className="bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:from-emerald-400 hover:to-cyan-400"
                >
                    <Link to="/studio">Open Diagram Studio</Link>
                </Button>
            </div>
        </section>
    );
};
