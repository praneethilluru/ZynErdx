import type { Diagram } from '@/lib/domain/diagram';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBRelationship } from '@/lib/domain/db-relationship';

export type SchemaIssueSeverity = 'error' | 'warning' | 'info';

export interface SchemaIssue {
    id: string;
    severity: SchemaIssueSeverity;
    category: 'primary_key' | 'foreign_key_index' | 'naming' | 'structure';
    tableId: string;
    tableName: string;
    title: string;
    description: string;
    suggestedNote: string;
}

export interface SchemaAnalysisReport {
    score: number;
    tableCount: number;
    viewCount: number;
    columnCount: number;
    relationshipCount: number;
    indexCount: number;
    issues: SchemaIssue[];
}

export const analyzeDiagramSchema = (
    diagram: Pick<
        Diagram,
        'tables' | 'relationships' | 'dependencies' | 'areas'
    >
): SchemaAnalysisReport => {
    const allTables = diagram.tables ?? [];
    const tables = allTables.filter((t) => !t.isView);
    const views = allTables.filter((t) => t.isView);
    const relationships = diagram.relationships ?? [];

    const columnCount = allTables.reduce(
        (sum, t) => sum + (t.fields?.length ?? 0),
        0
    );
    const indexCount = allTables.reduce(
        (sum, t) => sum + (t.indexes?.length ?? 0),
        0
    );

    const issues: SchemaIssue[] = [];
    const tableById = new Map<string, DBTable>(tables.map((t) => [t.id, t]));

    // 1. Check for tables missing a primary key
    for (const table of tables) {
        const hasPk = table.fields.some((f) => f.primaryKey);
        if (!hasPk) {
            issues.push({
                id: `pk_${table.id}`,
                severity: 'error',
                category: 'primary_key',
                tableId: table.id,
                tableName: table.name,
                title: 'Missing Primary Key',
                description: `Table "${table.name}" has no primary key column, which can hurt replication and row-level lookups.`,
                suggestedNote: `Add a primary key column to ${table.name}`,
            });
        }

        // Check for duplicate field names
        const seenNames = new Set<string>();
        for (const field of table.fields) {
            const lower = field.name.trim().toLowerCase();
            if (lower && seenNames.has(lower)) {
                issues.push({
                    id: `dup_${table.id}_${field.id}`,
                    severity: 'error',
                    category: 'naming',
                    tableId: table.id,
                    tableName: table.name,
                    title: `Duplicate Column "${field.name}"`,
                    description: `Table "${table.name}" defines "${field.name}" more than once.`,
                    suggestedNote: `Resolve duplicate column "${field.name}" in ${table.name}`,
                });
            }
            seenNames.add(lower);
        }

        // Check wide tables
        if (table.fields.length >= 18) {
            issues.push({
                id: `wide_${table.id}`,
                severity: 'info',
                category: 'structure',
                tableId: table.id,
                tableName: table.name,
                title: `Wide Table (${table.fields.length} columns)`,
                description: `Consider splitting infrequently accessed attributes from "${table.name}" into a satellite table.`,
                suggestedNote: `Review normalization for ${table.name} (${table.fields.length} cols)`,
            });
        }
    }

    // 2. Check for foreign keys without a supporting index
    // In DBRelationship, targetTableId/targetFieldId holds the FK column (source is the referenced PK)
    const checkedFkPairs = new Set<string>();
    relationships.forEach((rel: DBRelationship) => {
        const fkTable = tableById.get(rel.targetTableId);
        if (!fkTable) return;

        const fkField = fkTable.fields.find((f) => f.id === rel.targetFieldId);
        if (!fkField) return;

        const pairKey = `${fkTable.id}:${fkField.id}`;
        if (checkedFkPairs.has(pairKey)) return;
        checkedFkPairs.add(pairKey);

        const isCoveredByPkOrUnique = fkField.primaryKey || fkField.unique;
        const isCoveredByIndex = (fkTable.indexes ?? []).some(
            (idx) => idx.fieldIds?.[0] === fkField.id
        );

        if (!isCoveredByPkOrUnique && !isCoveredByIndex) {
            issues.push({
                id: `fk_idx_${fkTable.id}_${fkField.id}`,
                severity: 'warning',
                category: 'foreign_key_index',
                tableId: fkTable.id,
                tableName: fkTable.name,
                title: `Unindexed Foreign Key "${fkField.name}"`,
                description: `Column "${fkTable.name}.${fkField.name}" references another table without a leading index, risking slow joins and deletes.`,
                suggestedNote: `Add index on ${fkTable.name}(${fkField.name})`,
            });
        }
    });

    // Calculate health score (100 base minus weighted deductions)
    let penalty = 0;
    for (const issue of issues) {
        if (issue.severity === 'error') penalty += 14;
        else if (issue.severity === 'warning') penalty += 6;
        else penalty += 2;
    }

    const score =
        allTables.length === 0
            ? 100
            : Math.max(15, Math.min(100, 100 - penalty));

    return {
        score,
        tableCount: tables.length,
        viewCount: views.length,
        columnCount,
        relationshipCount: relationships.length,
        indexCount,
        issues,
    };
};
