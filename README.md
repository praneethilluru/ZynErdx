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
  <a href="#supported-databases">Supported Databases</a> &bull;
  <a href="#local-development">Local Setup</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/License-AGPLv3-blue.svg" alt="License: AGPL v3" />
  <img src="https://img.shields.io/badge/TypeScript-99.8%25-3178C6.svg" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Sync-Yjs%20%2B%20WebRTC-emerald.svg" alt="Yjs + WebRTC" />
</p>

---

## Overview

**ZynErdx** lets engineering teams reverse-engineer any database into an interactive Entity-Relationship diagram in seconds — without installing desktop clients, configuring SSH tunnels, or handing over database credentials.

1. **Run a single read-only Smart Query** on your database (PostgreSQL, MySQL, MariaDB, SQLite, SQL Server, CockroachDB, Oracle, or ClickHouse) and paste the resulting JSON into ZynErdx.
2. **Inspect & refactor visually** on an auto-arranged ER canvas with full support for primary/foreign keys, indexes, views, check constraints, custom types, and SQL DDL / DBML round-tripping.
3. **Collaborate live** in zero-login peer-to-peer Team Rooms with live cursors, viewport follow pings, and table sticky notes.

---

## Smart Query Workflow

Instead of requiring direct database connections or storing sensitive connection strings, ZynErdx uses a **read-only metadata extraction workflow**:

1. **Select Dialect:** Choose your database engine inside ZynErdx to copy its tailored, read-only introspection query.
2. **Execute Locally:** Run the query in your preferred SQL client (`psql`, DBeaver, TablePlus, DataGrip, or cloud SQL console) and copy the JSON output.
3. **Render Instantly:** Paste the JSON payload into ZynErdx to generate a complete, interactive ER diagram with inferred relationships and layout.

---

## Zero-Login Team Rooms

Built on **Yjs** CRDTs, **y-webrtc**, and **BroadcastChannel**, ZynErdx enables instant multiplayer schema reviews without accounts or backend state:

- **Instant Room Sharing:** Create a session and invite teammates via a 6-character Room Code (e.g., `ZYN-482`), direct URL (`?room=ZYN-482`), or scannable client-side SVG QR code.
- **Multiplayer Cursors & Follow Pings:** See teammates' live coloured cursors on the canvas, ping collaborators to a specific table, or follow another user's viewport in real time.
- **Table Sticky Annotations:** Pin architecture notes, index recommendations, or migration reminders directly onto any table node, synced live across all peers.
- **Multi-Tab Sync:** Changes sync instantaneously across local browser tabs via `BroadcastChannel` even while offline.

---

## Supported Databases

| Database | Notes |
| :--- | :--- |
| **PostgreSQL** | Full support including Supabase & TimescaleDB extensions, views, and custom enums |
| **MySQL** | Tables, columns, foreign keys, composite indexes, and constraints |
| **MariaDB** | Full schema & relation introspection |
| **SQLite** | Local SQLite files & Cloudflare D1 |
| **Microsoft SQL Server** | T-SQL catalog introspection for tables, keys, and indexes |
| **CockroachDB** | PostgreSQL-compatible distributed schema introspection |
| **Oracle** | Data dictionary metadata extraction |
| **ClickHouse** | Analytical table & column structure visualization |

---

## Additional Capabilities

- **Preloaded Sample Schemas:** Explore ready-to-use architectures in one click, including a **FinTech UPI & Wallet Ledger** and an **Enterprise SaaS Multi-Tenant RBAC** schema.
- **Multi-Dialect DDL & DBML:** Import and export schemas in SQL DDL, DBML, and JSON formats.
- **High-Resolution Diagram Exports:** Export clean, publication-ready ER diagrams as **PNG**, **JPG**, or **SVG**.

---

## Local Development

### Prerequisites

- **Node.js** (see `.nvmrc` for the recommended version)
- **npm**

### Install & Run

```bash
# Clone the repository
git clone https://github.com/praneethilluru/ZynErdx.git
cd ZynErdx

# Install dependencies
npm install

# Start the development server
npm run dev
```

### Build for Production

```bash
# Generate static production assets
npm run build
```

### Docker Deployment

A `Dockerfile` and Nginx configuration (`default.conf.template`, `entrypoint.sh`) are included for self-hosted container deployments:

```bash
docker build -t zynerdx .
docker run -p 8080:80 zynerdx
```

---

## Contributing

Contributions, bug reports, and feature requests are welcome. Please read the Code of Conduct before opening an issue or submitting a pull request.

## License

This project is licensed under the **GNU Affero General Public License v3.0** — see the LICENSE file for details.

## Author

Engineered by **Praneeth Reddy Illuru** ([@praneethilluru](https://github.com/praneethilluru)).
