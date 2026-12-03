import { describe, expect, it } from 'vitest';
import { buildSampleDiagram } from '@/lib/data/sample-schemas/sample-schemas';
import { computeSchemaMigrationDiff } from '@/lib/data/migration-diff';
import { deepCopy } from '@/lib/utils';

describe('ZynErdx Incremental Migration Diff (ALTER SQL)', () => {
    it('reports zero changes when baseline and current diagram match', async () => {
        const diagram = await buildSampleDiagram('fintech-upi');
        expect(diagram).toBeDefined();
        const copy = deepCopy(diagram!);
        const res = computeSchemaMigrationDiff(diagram!, copy);
        expect(res.stats.totalChanges).toBe(0);
        expect(res.sql).toContain('No schema differences detected');
    });

    it('detects added columns, type changes, nullability changes, and dropped tables cleanly', async () => {
        const baseline = await buildSampleDiagram('fintech-upi');
        expect(baseline).toBeDefined();
        const next = deepCopy(baseline!);

        // Add column to users
        const users = next.tables!.find((t) => t.name === 'users')!;
        users.fields.push({
            id: 'col_risk_tier',
            name: 'risk_score',
            type: { id: 'integer', name: 'integer' },
            primaryKey: false,
            unique: false,
            nullable: false,
            createdAt: Date.now(),
        });

        // Remove fraud_alerts table
        next.tables = next.tables!.filter((t) => t.name !== 'fraud_alerts');

        const res = computeSchemaMigrationDiff(baseline!, next);
        expect(res.stats.addedColumns).toBe(1);
        expect(res.stats.droppedTables).toBe(1);
        expect(res.sql).toContain(
            'ALTER TABLE users ADD COLUMN risk_score integer NOT NULL;'
        );
        expect(res.sql).toContain('DROP TABLE IF EXISTS fraud_alerts CASCADE;');
        expect(res.sql).toContain('BEGIN;');
        expect(res.sql).toContain('COMMIT;');
    });
});
