import type { Diagram } from '@/lib/domain/diagram';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { resolveFkEdge } from './schema-lineage';

export type OrmTarget = 'prisma' | 'drizzle' | 'typescript';

export const topologicalSortTables = (
    tables: DBTable[],
    relationships: DBRelationship[]
): DBTable[] => {
    const dataTables = tables.filter((t) => !t.isView);
    const tableById = new Map(dataTables.map((t) => [t.id, t]));
    const inDegree = new Map<string, number>(dataTables.map((t) => [t.id, 0]));
    const childrenOf = new Map<string, Set<string>>();

    for (const rel of relationships) {
        const edge = resolveFkEdge(rel, tableById);
        if (!edge || edge.parentTable.id === edge.childTable.id) continue;

        const children = childrenOf.get(edge.parentTable.id) ?? new Set();
        if (!children.has(edge.childTable.id)) {
            children.add(edge.childTable.id);
            childrenOf.set(edge.parentTable.id, children);
            inDegree.set(
                edge.childTable.id,
                (inDegree.get(edge.childTable.id) ?? 0) + 1
            );
        }
    }

    const queue: DBTable[] = dataTables.filter(
        (t) => (inDegree.get(t.id) ?? 0) === 0
    );
    const sorted: DBTable[] = [];
    const seen = new Set<string>();

    while (queue.length > 0) {
        const current = queue.shift()!;
        sorted.push(current);
        seen.add(current.id);

        for (const childId of childrenOf.get(current.id) ?? []) {
            const nextDeg = (inDegree.get(childId) ?? 1) - 1;
            inDegree.set(childId, nextDeg);
            if (nextDeg === 0 && !seen.has(childId)) {
                const childTable = tableById.get(childId);
                if (childTable) queue.push(childTable);
            }
        }
    }

    // Append any remaining cyclic tables deterministically
    for (const table of dataTables) {
        if (!seen.has(table.id)) {
            sorted.push(table);
        }
    }

    return sorted;
};

const pad2 = (n: number) => String(n).padStart(2, '0');

const generateSampleLiteral = (
    table: DBTable,
    field: DBField,
    rowIndex: number
): string => {
    const col = field.name.toLowerCase();
    const typeName = field.type.name.toLowerCase();
    const n = rowIndex + 1;

    if (
        typeName.includes('uuid') ||
        (field.primaryKey &&
            (col === 'id' || col.endsWith('_id')) &&
            !typeName.includes('int') &&
            !typeName.includes('serial'))
    ) {
        const tableHex = Array.from(table.name)
            .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 0xffff, 0x1000)
            .toString(16)
            .padStart(4, '0');
        return `'00000000-0000-4000-8${tableHex.slice(0, 3)}-0000000000${pad2(n)}'`;
    }

    if (typeName.includes('bool')) {
        return rowIndex % 2 === 0 ? 'true' : 'false';
    }

    if (
        typeName.includes('int') ||
        typeName.includes('serial') ||
        typeName.includes('numeric') ||
        typeName.includes('decimal') ||
        typeName.includes('float') ||
        typeName.includes('double')
    ) {
        if (
            col.includes('amount') ||
            col.includes('balance') ||
            col.includes('price')
        ) {
            return ((rowIndex + 1) * 245.5).toFixed(2);
        }
        if (col.includes('port') || col.includes('limit')) {
            return String(n * 100);
        }
        return String(n);
    }

    if (typeName.includes('timestamp') || typeName.includes('date')) {
        return `'2026-03-${pad2(10 + n)}T10:15:00Z'`;
    }

    if (typeName.includes('json')) {
        return `'{"source":"zynerdx","seq":${n}}'`;
    }

    if (col.includes('email')) {
        return `'engineer${n}@zynerdx.dev'`;
    }
    if (col.includes('phone')) {
        return `'+91987654321${rowIndex}'`;
    }
    if (col.includes('vpa') || col.includes('handle')) {
        return `'user${n}@okaxis'`;
    }
    if (col.includes('utr') || col.includes('ref')) {
        return `'UTR20260310000${n}'`;
    }
    if (col.includes('slug') || col.includes('code')) {
        return `'${table.name.slice(0, 4)}_${pad2(n)}'`;
    }
    if (col.includes('status') || col.includes('state')) {
        const statuses = ['ACTIVE', 'COMPLETED', 'VERIFIED'];
        return `'${statuses[rowIndex % statuses.length]}'`;
    }
    if (col.includes('currency')) {
        return `'INR'`;
    }
    if (col.includes('ip')) {
        return `'10.24.8.${10 + n}'`;
    }

    return `'${table.name}_${col}_${n}'`;
};

export const generateSeedSql = (
    diagram: Pick<Diagram, 'name' | 'tables' | 'relationships'>,
    rowsPerTable = 3
): string => {
    const tables = diagram.tables ?? [];
    const relationships = diagram.relationships ?? [];
    const sorted = topologicalSortTables(tables, relationships);

    if (sorted.length === 0) {
        return '-- Add tables to your ER diagram to generate topological seed SQL.\n';
    }

    const tableById = new Map(sorted.map((t) => [t.id, t]));
    // Map childTableId -> (childFieldId -> { parentTableId, parentFieldId })
    const fkLookup = new Map<
        string,
        Map<string, { parentTableId: string; parentFieldId: string }>
    >();

    for (const rel of relationships) {
        const edge = resolveFkEdge(rel, tableById);
        if (!edge || !edge.childField || !edge.parentField) continue;
        const map = fkLookup.get(edge.childTable.id) ?? new Map();
        map.set(edge.childField.id, {
            parentTableId: edge.parentTable.id,
            parentFieldId: edge.parentField.id,
        });
        fkLookup.set(edge.childTable.id, map);
    }

    // Track generated values per tableId:fieldId so child FKs match parent PKs
    const generatedValues = new Map<string, string[]>();
    const count = Math.max(1, Math.min(20, rowsPerTable));
    const blocks: string[] = [
        `-- ZynErdx Topological Seed Data for "${diagram.name}"`,
        `-- Ordered parent-first across ${sorted.length} table(s), ${count} row(s) each`,
        '',
    ];

    for (const table of sorted) {
        if (table.fields.length === 0) continue;

        const colNames = table.fields.map((f) => f.name);
        const rows: string[] = [];

        for (let rowIdx = 0; rowIdx < count; rowIdx++) {
            const values = table.fields.map((field) => {
                const fk = fkLookup.get(table.id)?.get(field.id);
                let val: string;
                if (fk && fk.parentTableId !== table.id) {
                    const parentPool = generatedValues.get(
                        `${fk.parentTableId}:${fk.parentFieldId}`
                    );
                    val =
                        parentPool && parentPool.length > 0
                            ? parentPool[rowIdx % parentPool.length]
                            : generateSampleLiteral(table, field, rowIdx);
                } else {
                    val = generateSampleLiteral(table, field, rowIdx);
                }

                const key = `${table.id}:${field.id}`;
                const arr = generatedValues.get(key) ?? [];
                arr.push(val);
                generatedValues.set(key, arr);
                return val;
            });

            rows.push(`  (${values.join(', ')})`);
        }

        blocks.push(
            `INSERT INTO ${table.name} (${colNames.join(', ')})\nVALUES\n${rows.join(',\n')};`
        );
        blocks.push('');
    }

    return blocks.join('\n');
};

const toPascalCase = (raw: string): string =>
    raw
        .replace(/[^a-zA-Z0-9]+/g, ' ')
        .trim()
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join('') || 'Entity';

const toCamelCase = (raw: string): string => {
    const pascal = toPascalCase(raw);
    return pascal.charAt(0).toLowerCase() + pascal.slice(1);
};

const mapSqlTypeToTs = (typeName: string): string => {
    const t = typeName.toLowerCase();
    if (
        t.includes('int') ||
        t.includes('serial') ||
        t.includes('numeric') ||
        t.includes('decimal') ||
        t.includes('float') ||
        t.includes('double') ||
        t.includes('real')
    ) {
        return 'number';
    }
    if (t.includes('bool')) return 'boolean';
    if (t.includes('timestamp') || t.includes('date')) return 'string';
    if (t.includes('json')) return 'Record<string, unknown>';
    return 'string';
};

const mapSqlTypeToPrisma = (typeName: string): string => {
    const t = typeName.toLowerCase();
    if (t.includes('bigint')) return 'BigInt';
    if (t.includes('int') || t.includes('serial')) return 'Int';
    if (t.includes('numeric') || t.includes('decimal')) return 'Decimal';
    if (t.includes('float') || t.includes('double') || t.includes('real'))
        return 'Float';
    if (t.includes('bool')) return 'Boolean';
    if (t.includes('timestamp') || t.includes('date')) return 'DateTime';
    if (t.includes('json')) return 'Json';
    return 'String';
};

const mapSqlTypeToDrizzle = (field: DBField): string => {
    const t = field.type.name.toLowerCase();
    const col = field.name;
    if (t.includes('uuid')) return `uuid('${col}')`;
    if (t.includes('bigint')) return `bigint('${col}', { mode: 'number' })`;
    if (t.includes('serial')) return `serial('${col}')`;
    if (t.includes('int')) return `integer('${col}')`;
    if (t.includes('numeric') || t.includes('decimal'))
        return `numeric('${col}')`;
    if (t.includes('bool')) return `boolean('${col}')`;
    if (t.includes('timestamp') || t.includes('date'))
        return `timestamp('${col}', { withTimezone: true })`;
    if (t.includes('json')) return `jsonb('${col}')`;
    if (t.includes('text')) return `text('${col}')`;
    return `varchar('${col}', { length: ${field.characterMaximumLength || 255} })`;
};

export const generateOrmCode = (
    diagram: Pick<Diagram, 'name' | 'tables' | 'relationships'>,
    target: OrmTarget
): string => {
    const tables = (diagram.tables ?? []).filter((t) => !t.isView);
    const relationships = diagram.relationships ?? [];
    if (tables.length === 0) {
        return '// Add tables to generate code.\n';
    }

    const tableById = new Map(tables.map((t) => [t.id, t]));
    const fkEdgesByChild = new Map<
        string,
        Array<{
            childCol: string;
            parentTable: DBTable;
            parentCol: string;
        }>
    >();

    for (const rel of relationships) {
        const edge = resolveFkEdge(rel, tableById);
        if (!edge || !edge.childField || !edge.parentField) continue;
        const list = fkEdgesByChild.get(edge.childTable.id) ?? [];
        list.push({
            childCol: edge.childField.name,
            parentTable: edge.parentTable,
            parentCol: edge.parentField.name,
        });
        fkEdgesByChild.set(edge.childTable.id, list);
    }

    if (target === 'typescript') {
        const blocks = [
            `// Generated TypeScript interfaces by ZynErdx (${diagram.name})`,
            '',
        ];
        for (const table of tables) {
            blocks.push(`export interface ${toPascalCase(table.name)} {`);
            for (const f of table.fields) {
                const tsType = mapSqlTypeToTs(f.type.name);
                const opt = f.nullable ? ' | null' : '';
                blocks.push(`  ${f.name}: ${tsType}${opt};`);
            }
            blocks.push('}', '');
        }
        return blocks.join('\n');
    }

    if (target === 'prisma') {
        const blocks = [
            `// Generated Prisma schema by ZynErdx (${diagram.name})`,
            'datasource db {',
            '  provider = "postgresql"',
            '  url      = env("DATABASE_URL")',
            '}',
            '',
            'generator client {',
            '  provider = "prisma-client-js"',
            '}',
            '',
        ];
        for (const table of tables) {
            const modelName = toPascalCase(table.name);
            blocks.push(`model ${modelName} {`);
            for (const f of table.fields) {
                const pType = mapSqlTypeToPrisma(f.type.name);
                const nullMark = f.nullable && !f.primaryKey ? '?' : '';
                const attrs: string[] = [];
                if (f.primaryKey) attrs.push('@id');
                if (f.unique && !f.primaryKey) attrs.push('@unique');
                if (
                    f.type.name.toLowerCase().includes('uuid') &&
                    f.primaryKey
                ) {
                    attrs.push('@default(uuid())');
                }
                blocks.push(
                    `  ${f.name} ${pType}${nullMark}${attrs.length ? ' ' + attrs.join(' ') : ''}`
                );
            }
            for (const fk of fkEdgesByChild.get(table.id) ?? []) {
                const parentModel = toPascalCase(fk.parentTable.name);
                const relField = `${toCamelCase(fk.parentTable.name)}_${fk.childCol}`;
                blocks.push(
                    `  ${relField} ${parentModel}? @relation(fields: [${fk.childCol}], references: [${fk.parentCol}])`
                );
            }
            blocks.push(`  @@map("${table.name}")`, '}', '');
        }
        return blocks.join('\n');
    }

    // Drizzle ORM (pg-core)
    const blocks = [
        `// Generated Drizzle ORM schema by ZynErdx (${diagram.name})`,
        `import { pgTable, uuid, varchar, text, integer, bigint, serial, numeric, boolean, timestamp, jsonb } from 'drizzle-orm/pg-core';`,
        '',
    ];
    const sorted = topologicalSortTables(tables, relationships);
    for (const table of sorted) {
        const varName = toCamelCase(table.name);
        const fks = fkEdgesByChild.get(table.id) ?? [];
        const fkByCol = new Map(fks.map((k) => [k.childCol, k]));

        blocks.push(`export const ${varName} = pgTable('${table.name}', {`);
        for (const f of table.fields) {
            let chain = mapSqlTypeToDrizzle(f);
            if (f.primaryKey) chain += '.primaryKey()';
            if (!f.nullable && !f.primaryKey) chain += '.notNull()';
            if (f.unique && !f.primaryKey) chain += '.unique()';
            const fk = fkByCol.get(f.name);
            if (fk && fk.parentTable.id !== table.id) {
                chain += `.references(() => ${toCamelCase(fk.parentTable.name)}.${fk.parentCol})`;
            }
            blocks.push(`  ${f.name}: ${chain},`);
        }
        blocks.push('});', '');
    }

    return blocks.join('\n');
};
