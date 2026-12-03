import { describe, expect, it } from 'vitest';
import { buildSampleDiagram } from '@/lib/data/sample-schemas/sample-schemas';
import {
    computeTableBlastRadius,
    findJoinPath,
} from '@/lib/data/schema-lineage';

describe('ZynErdx Schema Lineage & Join Builder', () => {
    it('computes downstream and upstream FK blast radius accurately on FinTech UPI schema', async () => {
        const diagram = await buildSampleDiagram('fintech-upi');
        expect(diagram).toBeDefined();

        const usersTable = diagram!.tables!.find((t) => t.name === 'users')!;
        expect(usersTable).toBeDefined();

        const usersBlast = computeTableBlastRadius(diagram!, usersTable.id);
        expect(usersBlast).not.toBeNull();
        expect(usersBlast!.upstreamHops).toHaveLength(0);
        expect(usersBlast!.downstreamHops.length).toBeGreaterThanOrEqual(4);
        expect(usersBlast!.impactLevel).toBe('high');

        const ledgerEntriesTable = diagram!.tables!.find(
            (t) => t.name === 'ledger_entries'
        )!;
        const leafBlast = computeTableBlastRadius(
            diagram!,
            ledgerEntriesTable.id
        );
        expect(leafBlast).not.toBeNull();
        expect(leafBlast!.downstreamHops).toHaveLength(0);
        expect(leafBlast!.upstreamHops.length).toBeGreaterThanOrEqual(2);
    });

    it('finds shortest multi-hop FK join path and generates valid SQL JOIN query', async () => {
        const diagram = await buildSampleDiagram('fintech-upi');
        expect(diagram).toBeDefined();

        const usersTable = diagram!.tables!.find((t) => t.name === 'users')!;
        const entriesTable = diagram!.tables!.find(
            (t) => t.name === 'ledger_entries'
        )!;

        const join = findJoinPath(diagram!, usersTable.id, entriesTable.id);
        expect(join.found).toBe(true);
        expect(join.steps.length).toBe(2);
        expect(join.tableChain.map((t) => t.name)).toEqual([
            'users',
            'wallet_accounts',
            'ledger_entries',
        ]);
        expect(join.sqlQuery).toContain('FROM users AS t0');
        expect(join.sqlQuery).toContain(
            'INNER JOIN wallet_accounts AS t1 ON t1.user_id = t0.id'
        );
        expect(join.sqlQuery).toContain(
            'INNER JOIN ledger_entries AS t2 ON t2.wallet_id = t1.id'
        );
    });

    it('handles single-table self-join query and unknown table IDs gracefully', async () => {
        const diagram = await buildSampleDiagram('saas-rbac');
        expect(diagram).toBeDefined();

        const tenants = diagram!.tables!.find((t) => t.name === 'tenants')!;
        const same = findJoinPath(diagram!, tenants.id, tenants.id);
        expect(same.found).toBe(true);
        expect(same.steps).toHaveLength(0);
        expect(same.sqlQuery).toContain('FROM tenants AS t0');

        const missing = findJoinPath(diagram!, tenants.id, 'non_existent_id');
        expect(missing.found).toBe(false);
        expect(missing.sqlQuery).toBe('');
    });
});
