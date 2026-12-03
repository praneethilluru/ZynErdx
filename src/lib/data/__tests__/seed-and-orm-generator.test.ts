import { describe, expect, it } from 'vitest';
import { buildSampleDiagram } from '@/lib/data/sample-schemas/sample-schemas';
import {
    generateOrmCode,
    generateSeedSql,
    topologicalSortTables,
} from '@/lib/data/seed-and-orm-generator';

describe('ZynErdx Seed Data & ORM Code Generator', () => {
    it('topologically orders parent tables before child tables', async () => {
        const diagram = await buildSampleDiagram('fintech-upi');
        expect(diagram).toBeDefined();

        const sorted = topologicalSortTables(
            diagram!.tables ?? [],
            diagram!.relationships ?? []
        );
        const indexOf = (name: string) =>
            sorted.findIndex((t) => t.name === name);

        expect(indexOf('users')).toBeLessThan(indexOf('wallet_accounts'));
        expect(indexOf('wallet_accounts')).toBeLessThan(indexOf('upi_handles'));
        expect(indexOf('wallet_accounts')).toBeLessThan(
            indexOf('ledger_transactions')
        );
        expect(indexOf('ledger_transactions')).toBeLessThan(
            indexOf('ledger_entries')
        );
    });

    it('generates referentially consistent INSERT statements across FK parents and children', async () => {
        const diagram = await buildSampleDiagram('fintech-upi');
        expect(diagram).toBeDefined();

        const seedSql = generateSeedSql(diagram!, 2);
        expect(seedSql).toContain('INSERT INTO users');
        expect(seedSql).toContain('INSERT INTO wallet_accounts');
        expect(seedSql.indexOf('INSERT INTO users')).toBeLessThan(
            seedSql.indexOf('INSERT INTO wallet_accounts')
        );

        // Extract first users.id value and confirm wallet_accounts reuses it as user_id
        const usersInsertMatch = seedSql.match(
            /INSERT INTO users[\s\S]*?VALUES\s*\('([^']+)'/
        );
        expect(usersInsertMatch).not.toBeNull();
        const firstUserId = usersInsertMatch![1];
        const walletInsertBlock = seedSql.slice(
            seedSql.indexOf('INSERT INTO wallet_accounts'),
            seedSql.indexOf('INSERT INTO upi_handles')
        );
        expect(walletInsertBlock).toContain(firstUserId);
    });

    it('generates valid Prisma, Drizzle, and TypeScript schemas', async () => {
        const diagram = await buildSampleDiagram('saas-rbac');
        expect(diagram).toBeDefined();

        const prisma = generateOrmCode(diagram!, 'prisma');
        expect(prisma).toContain('model Tenants {');
        expect(prisma).toContain('@relation(');
        expect(prisma).toContain('@@map("tenants")');

        const drizzle = generateOrmCode(diagram!, 'drizzle');
        expect(drizzle).toContain("pgTable('tenants'");
        expect(drizzle).toContain('.primaryKey()');
        expect(drizzle).toContain('.references(() =>');

        const ts = generateOrmCode(diagram!, 'typescript');
        expect(ts).toContain('export interface Tenants {');
    });
});
