import { describe, expect, it } from 'vitest';
import { isDatabaseMetadata } from '@/lib/data/import-metadata/metadata-types/database-metadata';
import {
    buildSampleDiagram,
    SAMPLE_SCHEMAS,
} from '@/lib/data/sample-schemas/sample-schemas';
import {
    generateRoomCode,
    isValidRoomCode,
    normalizeRoomCode,
} from '@/lib/collab/room-utils';
import { analyzeDiagramSchema } from '@/lib/data/schema-analyzer';

describe('ZynErdx Sample Smart-Query Schemas & Room Utils', () => {
    it('validates all preloaded sample schemas against DatabaseMetadataSchema and builds ER diagrams', async () => {
        expect(SAMPLE_SCHEMAS.length).toBe(2);

        for (const sample of SAMPLE_SCHEMAS) {
            expect(isDatabaseMetadata(sample.metadata)).toBe(true);
            const diagram = await buildSampleDiagram(sample.id);
            expect(diagram).toBeDefined();
            expect(diagram?.name).toBe(sample.name);
            expect(diagram?.tables?.length).toBe(sample.tableCount);
            expect(diagram?.relationships?.length).toBe(
                sample.relationshipCount
            );
        }
    });

    it('generates and normalizes 6-character Team Room codes', () => {
        const code = generateRoomCode();
        expect(code).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
        expect(isValidRoomCode(code)).toBe(true);
        expect(normalizeRoomCode('zyn482')).toBe('ZYN-482');
        expect(normalizeRoomCode(' zyn-482 ')).toBe('ZYN-482');
    });

    it('analyzes schema health, missing primary keys, and unindexed foreign keys', async () => {
        const diagram = await buildSampleDiagram('fintech-upi');
        expect(diagram).toBeDefined();
        const report = analyzeDiagramSchema(diagram!);
        expect(report.tableCount).toBe(8);
        expect(report.relationshipCount).toBe(11);
        expect(report.score).toBeGreaterThan(0);
        expect(
            report.issues.some((i) => i.category === 'foreign_key_index')
        ).toBe(true);
    });
});
