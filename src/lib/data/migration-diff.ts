import type { Diagram } from '@/lib/domain/diagram';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import { resolveFkEdge } from './schema-lineage';

export interface MigrationDiffStats {
    addedTables: number;
    droppedTables: number;
    addedColumns: number;
    droppedColumns: number;
    modifiedColumns: number;
    addedForeignKeys: number;
    droppedForeignKeys: number;
    totalChanges: number;
}

export interface MigrationDiffResult {
    stats: MigrationDiffStats;
    sql: string;
}

const formatColumnType = (field: DBField): string => {
    const base = field.type.name || 'varchar';
    if (field.characterMaximumLength) {
        return `${base}(${field.characterMaximumLength})`;
    }
    if (field.precision && field.scale) {
        return `${base}(${field.precision}, ${field.scale})`;
    }
    return base;
};

const tableKey = (t: Pick<DBTable, 'schema' | 'name'>): string =>
    `${(t.schema || 'public').toLowerCase()}.${t.name.toLowerCase()}`;

export const computeSchemaMigrationDiff = (
    baseline: Pick<Diagram, 'name' | 'tables' | 'relationships'>,
    current: Pick<Diagram, 'name' | 'tables' | 'relationships'>
): MigrationDiffResult => {
    const oldTables = (baseline.tables ?? []).filter((t) => !t.isView);
    const newTables = (current.tables ?? []).filter((t) => !t.isView);

    const oldMap = new Map(oldTables.map((t) => [tableKey(t), t]));
    const newMap = new Map(newTables.map((t) => [tableKey(t), t]));

    const oldTableById = new Map(oldTables.map((t) => [t.id, t]));
    const newTableById = new Map(newTables.map((t) => [t.id, t]));

    const stats: MigrationDiffStats = {
        addedTables: 0,
        droppedTables: 0,
        addedColumns: 0,
        droppedColumns: 0,
        modifiedColumns: 0,
        addedForeignKeys: 0,
        droppedForeignKeys: 0,
        totalChanges: 0,
    };

    const statements: string[] = [];

    // 1. Added tables -> CREATE TABLE
    for (const [key, table] of newMap.entries()) {
        if (oldMap.has(key)) continue;
        stats.addedTables++;
        const cols = table.fields.map((f) => {
            const parts = [`  ${f.name} ${formatColumnType(f)}`];
            if (f.primaryKey) parts.push('PRIMARY KEY');
            else if (!f.nullable) parts.push('NOT NULL');
            if (f.unique && !f.primaryKey) parts.push('UNIQUE');
            return parts.join(' ');
        });
        statements.push(
            `-- + Added table ${table.name}\nCREATE TABLE ${table.name} (\n${cols.join(',\n')}\n);`
        );
    }

    // 2. Modified tables -> ADD / DROP / ALTER COLUMN
    for (const [key, newTable] of newMap.entries()) {
        const oldTable = oldMap.get(key);
        if (!oldTable) continue;

        const oldFields = new Map(
            oldTable.fields.map((f) => [f.name.toLowerCase(), f])
        );
        const newFields = new Map(
            newTable.fields.map((f) => [f.name.toLowerCase(), f])
        );

        for (const [fKey, nf] of newFields.entries()) {
            const of = oldFields.get(fKey);
            if (!of) {
                stats.addedColumns++;
                const nullClause = nf.nullable ? '' : ' NOT NULL';
                statements.push(
                    `ALTER TABLE ${newTable.name} ADD COLUMN ${nf.name} ${formatColumnType(nf)}${nullClause};`
                );
                continue;
            }

            const oldType = formatColumnType(of).toLowerCase();
            const newType = formatColumnType(nf).toLowerCase();
            if (oldType !== newType) {
                stats.modifiedColumns++;
                statements.push(
                    `ALTER TABLE ${newTable.name} ALTER COLUMN ${nf.name} TYPE ${formatColumnType(nf)};`
                );
            }
            if (of.nullable !== nf.nullable) {
                stats.modifiedColumns++;
                statements.push(
                    `ALTER TABLE ${newTable.name} ALTER COLUMN ${nf.name} ${nf.nullable ? 'DROP NOT NULL' : 'SET NOT NULL'};`
                );
            }
        }

        for (const [fKey, of] of oldFields.entries()) {
            if (!newFields.has(fKey)) {
                stats.droppedColumns++;
                statements.push(
                    `ALTER TABLE ${newTable.name} DROP COLUMN IF EXISTS ${of.name};`
                );
            }
        }
    }

    // 3. Dropped tables -> DROP TABLE
    for (const [key, oldTable] of oldMap.entries()) {
        if (newMap.has(key)) continue;
        stats.droppedTables++;
        statements.push(`DROP TABLE IF EXISTS ${oldTable.name} CASCADE;`);
    }

    // 4. Foreign Key diffs
    const serializeFk = (
        childName: string,
        childCol: string,
        parentName: string,
        parentCol: string
    ) =>
        `${childName.toLowerCase()}(${childCol.toLowerCase()})->${parentName.toLowerCase()}(${parentCol.toLowerCase()})`;

    const oldFks = new Map<
        string,
        {
            child: string;
            col: string;
            parent: string;
            pCol: string;
            name: string;
        }
    >();
    for (const rel of baseline.relationships ?? []) {
        const edge = resolveFkEdge(rel, oldTableById);
        if (!edge || !edge.childField || !edge.parentField) continue;
        const sig = serializeFk(
            edge.childTable.name,
            edge.childField.name,
            edge.parentTable.name,
            edge.parentField.name
        );
        oldFks.set(sig, {
            child: edge.childTable.name,
            col: edge.childField.name,
            parent: edge.parentTable.name,
            pCol: edge.parentField.name,
            name:
                rel.name ||
                `fk_${edge.childTable.name}_${edge.childField.name}`,
        });
    }

    const newFks = new Map<
        string,
        {
            child: string;
            col: string;
            parent: string;
            pCol: string;
            name: string;
        }
    >();
    for (const rel of current.relationships ?? []) {
        const edge = resolveFkEdge(rel, newTableById);
        if (!edge || !edge.childField || !edge.parentField) continue;
        const sig = serializeFk(
            edge.childTable.name,
            edge.childField.name,
            edge.parentTable.name,
            edge.parentField.name
        );
        newFks.set(sig, {
            child: edge.childTable.name,
            col: edge.childField.name,
            parent: edge.parentTable.name,
            pCol: edge.parentField.name,
            name:
                rel.name ||
                `fk_${edge.childTable.name}_${edge.childField.name}`,
        });
    }

    for (const [sig, fk] of newFks.entries()) {
        if (oldFks.has(sig)) continue;
        stats.addedForeignKeys++;
        statements.push(
            `ALTER TABLE ${fk.child} ADD CONSTRAINT ${fk.name} FOREIGN KEY (${fk.col}) REFERENCES ${fk.parent}(${fk.pCol});`
        );
    }

    for (const [sig, fk] of oldFks.entries()) {
        if (newFks.has(sig)) continue;
        if (
            !newMap.has(`public.${fk.child.toLowerCase()}`) &&
            !newTables.some(
                (t) => t.name.toLowerCase() === fk.child.toLowerCase()
            )
        ) {
            continue;
        }
        stats.droppedForeignKeys++;
        statements.push(
            `ALTER TABLE ${fk.child} DROP CONSTRAINT IF EXISTS ${fk.name};`
        );
    }

    stats.totalChanges =
        stats.addedTables +
        stats.droppedTables +
        stats.addedColumns +
        stats.droppedColumns +
        stats.modifiedColumns +
        stats.addedForeignKeys +
        stats.droppedForeignKeys;

    const header = [
        `-- ZynErdx Incremental SQL Migration`,
        `-- From baseline: "${baseline.name}"  ->  Target: "${current.name}"`,
        `-- Detected changes: ${stats.totalChanges} (${stats.addedTables} +tables, ${stats.addedColumns} +cols, ${stats.modifiedColumns} ~cols, ${stats.droppedColumns} -cols, ${stats.droppedTables} -tables)`,
        '',
    ];

    const sql =
        stats.totalChanges === 0
            ? `${header.join('\n')}-- No schema differences detected. Everything matches the baseline snapshot.\n`
            : `${header.join('\n')}BEGIN;\n\n${statements.join('\n\n')}\n\nCOMMIT;\n`;

    return { stats, sql };
};
