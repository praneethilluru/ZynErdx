import type { Diagram } from '@/lib/domain/diagram';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';

export interface ResolvedFkEdge {
    relationship: DBRelationship;
    parentTable: DBTable;
    parentField?: DBField;
    childTable: DBTable;
    childField?: DBField;
}

export interface LineageHopNode {
    tableId: string;
    tableName: string;
    schema?: string | null;
    distance: number;
    viaColumn: string;
    referencesColumn: string;
}

export interface TableBlastRadiusReport {
    table: DBTable;
    directParents: LineageHopNode[];
    directChildren: LineageHopNode[];
    upstreamHops: LineageHopNode[];
    downstreamHops: LineageHopNode[];
    totalReachableTables: number;
    impactLevel: 'isolated' | 'low' | 'medium' | 'high';
}

export interface JoinPathStep {
    fromTable: DBTable;
    toTable: DBTable;
    fromColumn: string;
    toColumn: string;
    relationshipName: string;
}

export interface JoinPathResult {
    found: boolean;
    steps: JoinPathStep[];
    tableChain: DBTable[];
    sqlQuery: string;
}

export const resolveFkEdge = (
    rel: DBRelationship,
    tableById: Map<string, DBTable>
): ResolvedFkEdge | null => {
    const sourceTable = tableById.get(rel.sourceTableId);
    const targetTable = tableById.get(rel.targetTableId);
    if (!sourceTable || !targetTable) return null;

    const isReversed =
        rel.sourceCardinality === 'many' && rel.targetCardinality === 'one';

    const parentTable = isReversed ? targetTable : sourceTable;
    const childTable = isReversed ? sourceTable : targetTable;
    const parentFieldId = isReversed ? rel.targetFieldId : rel.sourceFieldId;
    const childFieldId = isReversed ? rel.sourceFieldId : rel.targetFieldId;

    return {
        relationship: rel,
        parentTable,
        parentField: parentTable.fields.find((f) => f.id === parentFieldId),
        childTable,
        childField: childTable.fields.find((f) => f.id === childFieldId),
    };
};

export const computeTableBlastRadius = (
    diagram: Pick<Diagram, 'tables' | 'relationships'>,
    tableId: string
): TableBlastRadiusReport | null => {
    const tables = diagram.tables ?? [];
    const tableById = new Map(tables.map((t) => [t.id, t]));
    const rootTable = tableById.get(tableId);
    if (!rootTable) return null;

    const edges = (diagram.relationships ?? [])
        .map((rel) => resolveFkEdge(rel, tableById))
        .filter((e): e is ResolvedFkEdge => e !== null);

    // Adjacency lists ignoring self-loops for hop traversal
    const childrenOf = new Map<string, ResolvedFkEdge[]>();
    const parentsOf = new Map<string, ResolvedFkEdge[]>();

    for (const edge of edges) {
        if (edge.parentTable.id === edge.childTable.id) continue;
        const cList = childrenOf.get(edge.parentTable.id) ?? [];
        cList.push(edge);
        childrenOf.set(edge.parentTable.id, cList);

        const pList = parentsOf.get(edge.childTable.id) ?? [];
        pList.push(edge);
        parentsOf.set(edge.childTable.id, pList);
    }

    const traverse = (
        adjacency: Map<string, ResolvedFkEdge[]>,
        direction: 'downstream' | 'upstream'
    ): LineageHopNode[] => {
        const visited = new Set<string>([tableId]);
        const queue: Array<{ id: string; distance: number }> = [
            { id: tableId, distance: 0 },
        ];
        const result: LineageHopNode[] = [];

        while (queue.length > 0) {
            const current = queue.shift()!;
            const nextEdges = adjacency.get(current.id) ?? [];
            for (const edge of nextEdges) {
                const nextTable =
                    direction === 'downstream'
                        ? edge.childTable
                        : edge.parentTable;
                if (visited.has(nextTable.id)) continue;
                visited.add(nextTable.id);

                const distance = current.distance + 1;
                result.push({
                    tableId: nextTable.id,
                    tableName: nextTable.name,
                    schema: nextTable.schema,
                    distance,
                    viaColumn: edge.childField?.name ?? 'id',
                    referencesColumn: edge.parentField?.name ?? 'id',
                });
                queue.push({ id: nextTable.id, distance });
            }
        }

        return result;
    };

    const downstreamHops = traverse(childrenOf, 'downstream');
    const upstreamHops = traverse(parentsOf, 'upstream');

    const directChildren = downstreamHops.filter((h) => h.distance === 1);
    const directParents = upstreamHops.filter((h) => h.distance === 1);

    const uniqueReachable = new Set([
        ...downstreamHops.map((h) => h.tableId),
        ...upstreamHops.map((h) => h.tableId),
    ]);
    const totalReachableTables = uniqueReachable.size;

    let impactLevel: TableBlastRadiusReport['impactLevel'] = 'isolated';
    if (downstreamHops.length >= 4 || totalReachableTables >= 5) {
        impactLevel = 'high';
    } else if (downstreamHops.length >= 2 || totalReachableTables >= 2) {
        impactLevel = 'medium';
    } else if (totalReachableTables >= 1) {
        impactLevel = 'low';
    }

    return {
        table: rootTable,
        directParents,
        directChildren,
        upstreamHops,
        downstreamHops,
        totalReachableTables,
        impactLevel,
    };
};

export const findJoinPath = (
    diagram: Pick<Diagram, 'tables' | 'relationships'>,
    fromTableId: string,
    toTableId: string
): JoinPathResult => {
    const tables = diagram.tables ?? [];
    const tableById = new Map(tables.map((t) => [t.id, t]));
    const start = tableById.get(fromTableId);
    const end = tableById.get(toTableId);

    if (!start || !end) {
        return { found: false, steps: [], tableChain: [], sqlQuery: '' };
    }

    if (fromTableId === toTableId) {
        const previewCols = start.fields
            .slice(0, 4)
            .map((f) => `t0.${f.name}`)
            .join(', ');
        return {
            found: true,
            steps: [],
            tableChain: [start],
            sqlQuery: `SELECT ${previewCols || '*'}\nFROM ${start.name} AS t0\nLIMIT 50;`,
        };
    }

    const adj = new Map<string, JoinPathStep[]>();
    for (const rel of diagram.relationships ?? []) {
        const edge = resolveFkEdge(rel, tableById);
        if (!edge || edge.parentTable.id === edge.childTable.id) continue;

        const parentCol = edge.parentField?.name ?? 'id';
        const childCol = edge.childField?.name ?? 'id';

        const fwd = adj.get(edge.parentTable.id) ?? [];
        fwd.push({
            fromTable: edge.parentTable,
            toTable: edge.childTable,
            fromColumn: parentCol,
            toColumn: childCol,
            relationshipName: rel.name,
        });
        adj.set(edge.parentTable.id, fwd);

        const rev = adj.get(edge.childTable.id) ?? [];
        rev.push({
            fromTable: edge.childTable,
            toTable: edge.parentTable,
            fromColumn: childCol,
            toColumn: parentCol,
            relationshipName: rel.name,
        });
        adj.set(edge.childTable.id, rev);
    }

    const visited = new Set<string>([fromTableId]);
    const queue: Array<{ id: string; steps: JoinPathStep[] }> = [
        { id: fromTableId, steps: [] },
    ];

    while (queue.length > 0) {
        const { id, steps } = queue.shift()!;
        for (const step of adj.get(id) ?? []) {
            if (visited.has(step.toTable.id)) continue;
            const nextSteps = [...steps, step];
            if (step.toTable.id === toTableId) {
                const tableChain = [start, ...nextSteps.map((s) => s.toTable)];
                const sqlQuery = buildJoinSqlQuery(tableChain, nextSteps);
                return {
                    found: true,
                    steps: nextSteps,
                    tableChain,
                    sqlQuery,
                };
            }
            visited.add(step.toTable.id);
            queue.push({ id: step.toTable.id, steps: nextSteps });
        }
    }

    return { found: false, steps: [], tableChain: [], sqlQuery: '' };
};

const buildJoinSqlQuery = (
    tableChain: DBTable[],
    steps: JoinPathStep[]
): string => {
    const aliasFor = (idx: number) => `t${idx}`;
    const firstCols = tableChain[0].fields
        .slice(0, 2)
        .map((f) => `${aliasFor(0)}.${f.name}`);
    const lastIdx = tableChain.length - 1;
    const lastCols = tableChain[lastIdx].fields
        .slice(0, 2)
        .map((f) => `${aliasFor(lastIdx)}.${f.name}`);

    const selectCols = [...new Set([...firstCols, ...lastCols])];
    const lines = [
        `SELECT ${selectCols.length > 0 ? selectCols.join(', ') : '*'}`,
        `FROM ${tableChain[0].name} AS ${aliasFor(0)}`,
    ];

    steps.forEach((step, idx) => {
        const leftAlias = aliasFor(idx);
        const rightAlias = aliasFor(idx + 1);
        lines.push(
            `INNER JOIN ${step.toTable.name} AS ${rightAlias} ON ${rightAlias}.${step.toColumn} = ${leftAlias}.${step.fromColumn}`
        );
    });

    lines.push('LIMIT 50;');
    return lines.join('\n');
};
