<p align="center">
  <img src="./public/logo.svg" width="84" height="84" alt="ZynErdx Logo" />
</p>

<h1 align="center">ZynErdx</h1>

<p align="center">
  <strong>Collaborative database reverse-engineering, Smart Query ER visualizer, and real-time team schema studio.</strong>
</p>

<p align="center">
  <a href="https://github.com/praneethilluru/ZynErdx">GitHub</a> &bull;
  <a href="#smart-query-workflow">Smart Query</a> &bull;
  <a href="#zero-login-team-rooms">Team Rooms</a> &bull;
  <a href="#supported-databases">Supported Databases</a>
</p>

---

## Overview

**ZynErdx** lets engineering teams reverse-engineer any database into an interactive Entity-Relationship diagram in seconds — without installing desktop clients or handing over database credentials.

1. **Run a single read-only Smart Query** on your database (PostgreSQL, MySQL, MariaDB, SQLite, SQL Server, CockroachDB, Oracle, or ClickHouse) and paste the resulting JSON into ZynErdx.
2. **Explore & refactor** the auto-arranged ER canvas, inspect foreign keys, indexes, check constraints, and custom types, or import/export DDL & DBML.
3. **Collaborate live in zero-login Team Rooms** — share a 6-character room code (e.g. `ZYN-482`), direct URL (`?room=ZYN-482`), or scannable client-side QR code for real-time table layout sync, multiplayer cursors, viewport follow pings, and collaborative table review annotations.

## Key Features

- **1-Click Smart Query Import**: Reverse-engineer tables, columns, primary/foreign keys, indexes, views, and custom types from a single metadata query.
- **Zero-Login Real-Time Team Rooms**: Powered by `yjs` + `y-webrtc` with instant `BroadcastChannel` multi-tab sync. Share via 6-character Room Code, direct link, or client-side SVG QR code.
- **Multiplayer Cursors & Follow Pings**: See teammates' live colored cursor pointers and ping/follow their viewport in real time.
- **Collaborative Table Sticky Annotations**: Pin review notes directly onto any database table (e.g. index suggestions or migration notes) synced across the room.
- **Preloaded Sample Schemas**: Load realistic **FinTech UPI & Wallet Ledger** or **Enterprise SaaS Multi-Tenant RBAC** schemas in one click.
- **Multi-Dialect DDL & Visual Exports**: Import/export SQL DDL, DBML, JSON, PNG, JPG, and SVG.

## Supported Databases

- PostgreSQL (including Supabase & TimescaleDB)
- MySQL
- MariaDB
- SQLite (including Cloudflare D1)
- Microsoft SQL Server
- CockroachDB
- Oracle
- ClickHouse

## Development

```bash
npm install
npm run dev
```

Build for static deployment (Cloudflare Pages, Vercel, Nginx):

```bash
npm run build
```

## Author

Engineered by **Praneeth Reddy Illuru** &bull; [github.com/praneethilluru/ZynErdx](https://github.com/praneethilluru/ZynErdx)

## License

Released under the [GNU Affero General Public License v3.0](LICENSE).
