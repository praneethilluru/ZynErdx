import React from 'react';
import { Helmet } from 'react-helmet-async';

export const HelmetData: React.FC = () => (
    <Helmet>
        <meta
            name="description"
            content="ZynErdx is a collaborative database reverse-engineering and ER visualization studio. Run a single Smart Query, visualize interactive ER diagrams, and collaborate live in zero-login team rooms."
        />
        <meta property="og:type" content="website" />
        <meta
            property="og:title"
            content="ZynErdx — Collaborative Database Reverse-Engineering & ER Studio"
        />
        <meta
            property="og:description"
            content="Reverse-engineer any database in seconds with a single Smart Query, visualize interactive ER diagrams, and collaborate live with zero-login team rooms."
        />
        <meta property="og:image" content="/logo.svg" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta
            name="twitter:title"
            content="ZynErdx — Collaborative Database Reverse-Engineering & ER Studio"
        />
        <meta
            name="twitter:description"
            content="Reverse-engineer any database in seconds with a single Smart Query, visualize interactive ER diagrams, and collaborate live with zero-login team rooms."
        />
        <meta name="twitter:image" content="/logo.svg" />
        <title>
            ZynErdx — Collaborative Database Reverse-Engineering & ER Studio
        </title>
    </Helmet>
);
