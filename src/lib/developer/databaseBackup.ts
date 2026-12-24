import { pool, queryDb } from 'src/lib/database/db';

export interface TableColumnMeta {
  columnName: string;
  dataType: string;
  udtName: string;
  isNullable: boolean;
  isGenerated: boolean;
  isIdentity: boolean;
  isSerial: boolean;
  isEncryptedCiphertext: boolean;
}

export interface TableForeignKeyEdge {
  constraintName: string;
  childTable: string;
  childColumn: string;
  parentTable: string;
  parentColumn: string;
  isNullable: boolean;
}

export interface TableBackupSummary {
  tableName: string;
  orderIndex: number;
  rowCount: number;
  columnsCount: number;
  primaryKeyColumns: string[];
  parentTables: string[];
  encryptedColumns: string[];
  hasSerialId: boolean;
}

export interface DatabaseBackupManifest {
  generatedAt: string;
  databaseEngine: 'postgresql';
  totalTables: number;
  totalRows: number;
  cyclicEdgesBroken: Array<{ childTable: string; childColumn: string; parentTable: string }>;
  encryptedColumnsPreserved: Array<{ tableName: string; columnName: string; encryption: string }>;
  tables: TableBackupSummary[];
}

interface InternalTableMeta {
  tableName: string;
  columns: TableColumnMeta[];
  primaryKeyColumns: string[];
  parentTables: string[];
  rowCount: number;
  serialColumns: string[];
}

const ENCRYPTED_CIPHER_COLUMN_PATTERNS: Array<{ tablePattern: RegExp; columnPattern: RegExp; label: string }> = [
  { tablePattern: /^website_payment_gateway_accounts$/i, columnPattern: /^credentials$/i, label: 'AES-256-GCM' },
  { tablePattern: /^website_mailer_accounts$/i, columnPattern: /^credentials$/i, label: 'AES-256-GCM' },
  { tablePattern: /^website_sms_accounts$/i, columnPattern: /^credentials$/i, label: 'AES-256-GCM' },
  { tablePattern: /^website_zoom_credentials$/i, columnPattern: /_encrypted$/i, label: 'AES-256-GCM' },
  { tablePattern: /.*/i, columnPattern: /_encrypted$/i, label: 'AES-256-GCM' },
];

function isEncryptedColumn(tableName: string, columnName: string): string | null {
  for (const rule of ENCRYPTED_CIPHER_COLUMN_PATTERNS) {
    if (rule.tablePattern.test(tableName) && rule.columnPattern.test(columnName)) {
      return rule.label;
    }
  }
  return null;
}

function quoteIdent(ident: string): string {
  return `"${String(ident).replace(/"/g, '""')}"`;
}

function escapeSqlString(value: string): string {
  if (/[\x00-\x1f\\]/.test(value)) {
    const escaped = value
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "''")
      .replace(/\0/g, '')
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
      .replace(/\t/g, '\\t');
    return `E'${escaped}'`;
  }
  return `'${value.replace(/'/g, "''")}'`;
}

function formatSqlValue(value: any, col: TableColumnMeta): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }

  const udt = col.udtName.toLowerCase();
  const dt = col.dataType.toLowerCase();

  if (Buffer.isBuffer(value)) {
    return `'\\x${value.toString('hex')}'::bytea`;
  }

  if (udt === 'jsonb' || udt === 'json' || dt === 'jsonb' || dt === 'json') {
    const rawJson = typeof value === 'string' ? value : JSON.stringify(value);
    return `${escapeSqlString(rawJson)}::${udt === 'json' ? 'json' : 'jsonb'}`;
  }

  if (dt === 'array' || udt.startsWith('_')) {
    if (Array.isArray(value)) {
      const elemUdt = udt.startsWith('_') ? udt.slice(1) : 'text';
      if (value.length === 0) {
        return `'{}'::${elemUdt}[]`;
      }
      if (elemUdt === 'jsonb' || elemUdt === 'json') {
        const items = value.map((item) => {
          const s = typeof item === 'string' ? item : JSON.stringify(item ?? null);
          return `${escapeSqlString(s)}::${elemUdt}`;
        });
        return `ARRAY[${items.join(', ')}]::${elemUdt}[]`;
      }
      if (['int2', 'int4', 'int8', 'float4', 'float8', 'numeric', 'bool'].includes(elemUdt)) {
        const items = value.map((item) => (item === null || item === undefined ? 'NULL' : String(item)));
        return `ARRAY[${items.join(', ')}]::${elemUdt}[]`;
      }
      const items = value.map((item) => (item === null || item === undefined ? 'NULL' : escapeSqlString(String(item))));
      return `ARRAY[${items.join(', ')}]::${elemUdt}[]`;
    }
    return escapeSqlString(String(value));
  }

  if (typeof value === 'boolean') {
    return value ? 'TRUE' : 'FALSE';
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'NULL';
    return String(value);
  }

  if (value instanceof Date) {
    if (dt === 'date') {
      return `${escapeSqlString(value.toISOString().slice(0, 10))}::date`;
    }
    return `${escapeSqlString(value.toISOString())}::${udt === 'timestamp' ? 'timestamp' : 'timestamptz'}`;
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'object') {
    return `${escapeSqlString(JSON.stringify(value))}::jsonb`;
  }

  return escapeSqlString(String(value));
}

async function introspectDatabaseSchema() {
  const [tablesRes, colsRes, pkRes, fkRes, approxRes] = await Promise.all([
    queryDb<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
       ORDER BY table_name ASC`
    ),
    queryDb<{
      table_name: string;
      column_name: string;
      data_type: string;
      udt_name: string;
      is_nullable: string;
      column_default: string | null;
      is_generated: string;
      is_identity: string;
    }>(
      `SELECT table_name, column_name, data_type, udt_name, is_nullable,
              column_default, is_generated, is_identity
       FROM information_schema.columns
       WHERE table_schema = 'public'
       ORDER BY table_name ASC, ordinal_position ASC`
    ),
    queryDb<{ table_name: string; column_name: string }>(
      `SELECT tc.table_name, kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
       WHERE tc.table_schema = 'public'
         AND tc.constraint_type = 'PRIMARY KEY'
       ORDER BY tc.table_name ASC, kcu.ordinal_position ASC`
    ),
    queryDb<{
      constraint_name: string;
      child_table: string;
      child_column: string;
      parent_table: string;
      parent_column: string;
    }>(
      `SELECT tc.constraint_name,
              kcu.table_name AS child_table,
              kcu.column_name AS child_column,
              ccu.table_name AS parent_table,
              ccu.column_name AS parent_column
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
       JOIN information_schema.constraint_column_usage ccu
         ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
       WHERE tc.table_schema = 'public'
         AND tc.constraint_type = 'FOREIGN KEY'
       ORDER BY kcu.table_name ASC, tc.constraint_name ASC`
    ),
    queryDb<{ table_name: string; approx_rows: string }>(
      `SELECT c.relname AS table_name,
              GREATEST(c.reltuples::bigint, 0)::text AS approx_rows
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind = 'r'`
    ),
  ]);

  const tableNames = (tablesRes.rows || []).map((r) => r.table_name);
  const tableSet = new Set(tableNames);

  const colsByTable = new Map<string, TableColumnMeta[]>();
  const serialColsByTable = new Map<string, string[]>();
  const nullableColLookup = new Map<string, boolean>();

  for (const row of colsRes.rows || []) {
    if (!tableSet.has(row.table_name)) continue;
    const isSerial =
      Boolean(row.column_default && /nextval\(/i.test(row.column_default)) || row.is_identity === 'YES';
    const isEncryptedCiphertext = Boolean(isEncryptedColumn(row.table_name, row.column_name));
    const isNullable = row.is_nullable === 'YES';
    nullableColLookup.set(`${row.table_name}.${row.column_name}`, isNullable);

    const meta: TableColumnMeta = {
      columnName: row.column_name,
      dataType: row.data_type,
      udtName: row.udt_name,
      isNullable,
      isGenerated: row.is_generated === 'ALWAYS',
      isIdentity: row.is_identity === 'YES',
      isSerial,
      isEncryptedCiphertext,
    };
    const arr = colsByTable.get(row.table_name) || [];
    arr.push(meta);
    colsByTable.set(row.table_name, arr);

    if (isSerial) {
      const sArr = serialColsByTable.get(row.table_name) || [];
      sArr.push(row.column_name);
      serialColsByTable.set(row.table_name, sArr);
    }
  }

  const pkByTable = new Map<string, string[]>();
  for (const row of pkRes.rows || []) {
    const arr = pkByTable.get(row.table_name) || [];
    arr.push(row.column_name);
    pkByTable.set(row.table_name, arr);
  }

  const approxMap = new Map<string, number>();
  for (const row of approxRes.rows || []) {
    approxMap.set(row.table_name, Number(row.approx_rows || 0));
  }

  const fkEdges: TableForeignKeyEdge[] = [];
  const parentsByTable = new Map<string, Set<string>>();
  const childrenByTable = new Map<string, Set<string>>();

  for (const t of tableNames) {
    parentsByTable.set(t, new Set());
    childrenByTable.set(t, new Set());
  }

  for (const row of fkRes.rows || []) {
    if (!tableSet.has(row.child_table) || !tableSet.has(row.parent_table)) continue;
    if (row.child_table === row.parent_table) continue; // Self-FK handled in row ordering
    const isNullable = nullableColLookup.get(`${row.child_table}.${row.child_column}`) ?? true;
    fkEdges.push({
      constraintName: row.constraint_name,
      childTable: row.child_table,
      childColumn: row.child_column,
      parentTable: row.parent_table,
      parentColumn: row.parent_column,
      isNullable,
    });
    parentsByTable.get(row.child_table)!.add(row.parent_table);
    childrenByTable.get(row.parent_table)!.add(row.child_table);
  }

  // Kahn topological sort: parents before children
  const inDegree = new Map<string, number>();
  for (const t of tableNames) {
    inDegree.set(t, parentsByTable.get(t)!.size);
  }

  const queue: string[] = tableNames.filter((t) => (inDegree.get(t) || 0) === 0).sort();
  const orderedTables: string[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    orderedTables.push(current);
    visited.add(current);

    for (const child of Array.from(childrenByTable.get(current) || []).sort()) {
      const nextDeg = (inDegree.get(child) || 0) - 1;
      inDegree.set(child, nextDeg);
      if (nextDeg === 0) {
        queue.push(child);
        queue.sort();
      }
    }
  }

  const cyclicEdgesBroken: Array<{ childTable: string; childColumn: string; parentTable: string }> = [];
  if (orderedTables.length < tableNames.length) {
    const remaining = tableNames.filter((t) => !visited.has(t)).sort();
    for (const r of remaining) {
      orderedTables.push(r);
      visited.add(r);
    }
    const orderPos = new Map<string, number>(orderedTables.map((t, idx) => [t, idx]));
    for (const edge of fkEdges) {
      if ((orderPos.get(edge.childTable) || 0) < (orderPos.get(edge.parentTable) || 0)) {
        cyclicEdgesBroken.push({
          childTable: edge.childTable,
          childColumn: edge.childColumn,
          parentTable: edge.parentTable,
        });
      }
    }
  }

  return {
    orderedTables,
    colsByTable,
    pkByTable,
    serialColsByTable,
    parentsByTable,
    approxMap,
    cyclicEdgesBroken,
  };
}

export async function getDatabaseBackupManifest(exactCounts = false): Promise<DatabaseBackupManifest> {
  const schema = await introspectDatabaseSchema();
  const encryptedColumnsPreserved: DatabaseBackupManifest['encryptedColumnsPreserved'] = [];
  const tableSummaries: TableBackupSummary[] = [];

  let exactCountMap = new Map<string, number>();
  if (exactCounts) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      for (const tableName of schema.orderedTables) {
        const res = await client.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt FROM "public".${quoteIdent(tableName)}`
        );
        exactCountMap.set(tableName, Number(res.rows[0]?.cnt || 0));
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  let totalRows = 0;

  schema.orderedTables.forEach((tableName, idx) => {
    const cols = schema.colsByTable.get(tableName) || [];
    const encryptedCols = cols.filter((c) => c.isEncryptedCiphertext).map((c) => c.columnName);
    for (const colName of encryptedCols) {
      encryptedColumnsPreserved.push({
        tableName,
        columnName: colName,
        encryption: 'AES-256-GCM (ciphertext preserved verbatim)',
      });
    }
    const rowCount = exactCounts
      ? exactCountMap.get(tableName) || 0
      : schema.approxMap.get(tableName) || 0;
    totalRows += rowCount;

    tableSummaries.push({
      tableName,
      orderIndex: idx + 1,
      rowCount,
      columnsCount: cols.length,
      primaryKeyColumns: schema.pkByTable.get(tableName) || [],
      parentTables: Array.from(schema.parentsByTable.get(tableName) || []).sort(),
      encryptedColumns: encryptedCols,
      hasSerialId: (schema.serialColsByTable.get(tableName) || []).length > 0,
    });
  });

  return {
    generatedAt: new Date().toISOString(),
    databaseEngine: 'postgresql',
    totalTables: schema.orderedTables.length,
    totalRows,
    cyclicEdgesBroken: schema.cyclicEdgesBroken,
    encryptedColumnsPreserved,
    tables: tableSummaries,
  };
}

export interface StreamBackupOptions {
  format: 'sql' | 'json';
  includeEmptyTables?: boolean;
  includeSessionTables?: boolean;
}

const EPHEMERAL_SESSION_TABLES = new Set([
  'developer_login_sessions',
  'creator_login_sessions',
  'user_login_sessions',
  'website_admin_login_activities',
  'website_teacher_login_activities',
  'website_student_login_activities',
  'website_applicant_login_activities',
  'website_officer_login_activities',
  'website_learner_login_activities',
]);

export async function createDatabaseBackupStream(options: StreamBackupOptions): Promise<{
  stream: ReadableStream<Uint8Array>;
  filename: string;
  contentType: string;
}> {
  const schema = await introspectDatabaseSchema();
  const includeEmpty = options.includeEmptyTables !== false;
  const includeSessions = options.includeSessionTables !== false;
  const timestampSlug = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const encoder = new TextEncoder();

  const tablesToExport = schema.orderedTables.filter(
    (name) => includeSessions || !EPHEMERAL_SESSION_TABLES.has(name)
  );

  // Lookup any deferred cyclic FK updates (e.g., if table A references table B placed later)
  const deferredColumnUpdatesByTable = new Map<string, string[]>();
  for (const edge of schema.cyclicEdgesBroken) {
    const arr = deferredColumnUpdatesByTable.get(edge.childTable) || [];
    arr.push(edge.childColumn);
    deferredColumnUpdatesByTable.set(edge.childTable, arr);
  }

  if (options.format === 'json') {
    const filename = `cricen-seed-backup-${timestampSlug}.json`;
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
          const exportedAt = new Date().toISOString();
          const rowCounts: Record<string, number> = {};
          const sequences: Record<string, string[]> = {};
          for (const t of tablesToExport) {
            const seqCols = schema.serialColsByTable.get(t) || [];
            if (seqCols.length > 0) sequences[t] = seqCols;
          }

          controller.enqueue(
            encoder.encode(
              `{\n  "format": "cricen-seed-backup-v1",\n  "exported_at": ${JSON.stringify(exportedAt)},\n  "database_engine": "postgresql",\n  "note": "AES-256-GCM encrypted columns are preserved verbatim without decryption. Restore via seed/restore.ts or PostgreSQL.",\n  "tables_order": ${JSON.stringify(tablesToExport)},\n  "sequences": ${JSON.stringify(sequences)},\n  "data": {\n`
            )
          );

          let firstTableWritten = true;
          const BATCH_SIZE = 500;

          for (const tableName of tablesToExport) {
            const cols = (schema.colsByTable.get(tableName) || []).filter((c) => !c.isGenerated);
            const pks = schema.pkByTable.get(tableName) || [];
            const orderClause =
              pks.length > 0
                ? pks.map((c) => `${quoteIdent(c)} ASC`).join(', ')
                : 'ctid ASC';
            const colList = cols.map((c) => quoteIdent(c.columnName)).join(', ');

            const countRes = await client.query<{ cnt: string }>(
              `SELECT COUNT(*)::text AS cnt FROM "public".${quoteIdent(tableName)}`
            );
            const tableRowCount = Number(countRes.rows[0]?.cnt || 0);
            if (!includeEmpty && tableRowCount === 0) {
              continue;
            }
            rowCounts[tableName] = tableRowCount;

            if (!firstTableWritten) {
              controller.enqueue(encoder.encode(',\n'));
            }
            firstTableWritten = false;
            controller.enqueue(encoder.encode(`    ${JSON.stringify(tableName)}: [`));

            if (tableRowCount > 0 && cols.length > 0) {
              let offset = 0;
              let firstRow = true;
              while (offset < tableRowCount) {
                const batch = await client.query(
                  `SELECT ${colList}
                   FROM "public".${quoteIdent(tableName)}
                   ORDER BY ${orderClause}
                   LIMIT $1 OFFSET $2`,
                  [BATCH_SIZE, offset]
                );
                if (!batch.rows || batch.rows.length === 0) break;

                for (const row of batch.rows) {
                  const normalizedRow: Record<string, any> = {};
                  for (const col of cols) {
                    const v = row[col.columnName];
                    normalizedRow[col.columnName] = Buffer.isBuffer(v)
                      ? `\\x${v.toString('hex')}`
                      : v instanceof Date
                      ? v.toISOString()
                      : typeof v === 'bigint'
                      ? v.toString()
                      : v;
                  }
                  controller.enqueue(
                    encoder.encode(`${firstRow ? '\n      ' : ',\n      '}${JSON.stringify(normalizedRow)}`)
                  );
                  firstRow = false;
                }
                offset += batch.rows.length;
              }
              controller.enqueue(encoder.encode('\n    ]'));
            } else {
              controller.enqueue(encoder.encode(']'));
            }
          }

          controller.enqueue(
            encoder.encode(
              `\n  },\n  "table_counts": ${JSON.stringify(rowCounts, null, 2).replace(/\n/g, '\n  ')}\n}\n`
            )
          );
          await client.query('COMMIT');
          controller.close();
        } catch (err) {
          await client.query('ROLLBACK').catch(() => {});
          controller.error(err);
        } finally {
          client.release();
        }
      },
    });

    return {
      stream,
      filename,
      contentType: 'application/json; charset=utf-8',
    };
  }

  // Default: Seed-compatible FK-ordered PostgreSQL .sql dump
  const filename = `cricen-db-backup-${timestampSlug}.sql`;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
        const exportedAt = new Date().toISOString();
        const deferredUpdates: string[] = [];

        controller.enqueue(
          encoder.encode(
            [
              '-- ============================================================================',
              '-- CRICEN LTD — SEED-COMPATIBLE POSTGRESQL DATABASE BACKUP',
              `-- Exported At: ${exportedAt}`,
              `-- Tables Included: ${tablesToExport.length} (FK-dependency sorted)`,
              '-- Security: AES-256-GCM encrypted columns preserved verbatim as ciphertext.',
              '-- Usage: First apply psql/schema.psql and psql/website_tables.psql, then run this file.',
              '-- ============================================================================',
              '',
              'BEGIN;',
              "SET client_encoding = 'UTF8';",
              "SET standard_conforming_strings = on;",
              '',
            ].join('\n')
          )
        );

        const FETCH_BATCH = 500;
        const INSERT_CHUNK = 50;

        for (const tableName of tablesToExport) {
          const allCols = (schema.colsByTable.get(tableName) || []).filter((c) => !c.isGenerated);
          if (allCols.length === 0) continue;

          const pks = schema.pkByTable.get(tableName) || [];
          const orderClause =
            pks.length > 0 ? pks.map((c) => `${quoteIdent(c)} ASC`).join(', ') : 'ctid ASC';
          const countRes = await client.query<{ cnt: string }>(
            `SELECT COUNT(*)::text AS cnt FROM "public".${quoteIdent(tableName)}`
          );
          const rowCount = Number(countRes.rows[0]?.cnt || 0);

          if (rowCount === 0) {
            if (includeEmpty) {
              controller.enqueue(encoder.encode(`-- Table "${tableName}": 0 rows\n`));
            }
            continue;
          }

          const deferredCols = new Set(deferredColumnUpdatesByTable.get(tableName) || []);
          const insertCols = deferredCols.size > 0
            ? allCols.filter((c) => !(deferredCols.has(c.columnName) && c.isNullable))
            : allCols;

          controller.enqueue(
            encoder.encode(`\n-- Table: public.${tableName} (${rowCount} rows)\n`)
          );

          const colSqlList = insertCols.map((c) => quoteIdent(c.columnName)).join(', ');
          const selectSqlList = allCols.map((c) => quoteIdent(c.columnName)).join(', ');

          let offset = 0;
          while (offset < rowCount) {
            const batch = await client.query(
              `SELECT ${selectSqlList}
               FROM "public".${quoteIdent(tableName)}
               ORDER BY ${orderClause}
               LIMIT $1 OFFSET $2`,
              [FETCH_BATCH, offset]
            );
            if (!batch.rows || batch.rows.length === 0) break;

            for (let i = 0; i < batch.rows.length; i += INSERT_CHUNK) {
              const slice = batch.rows.slice(i, i + INSERT_CHUNK);
              const valueTuples = slice.map((row) => {
                const formatted = insertCols.map((col) => formatSqlValue(row[col.columnName], col));
                return `(${formatted.join(', ')})`;
              });
              controller.enqueue(
                encoder.encode(
                  `INSERT INTO "public".${quoteIdent(tableName)} (${colSqlList}) VALUES\n${valueTuples.join(',\n')}\nON CONFLICT DO NOTHING;\n`
                )
              );

              if (deferredCols.size > 0 && pks.length > 0) {
                for (const row of slice) {
                  const sets: string[] = [];
                  for (const col of allCols) {
                    if (deferredCols.has(col.columnName) && col.isNullable && row[col.columnName] !== null && row[col.columnName] !== undefined) {
                      sets.push(`${quoteIdent(col.columnName)} = ${formatSqlValue(row[col.columnName], col)}`);
                    }
                  }
                  if (sets.length > 0) {
                    const where = pks
                      .map((pkName) => {
                        const pkMeta = allCols.find((c) => c.columnName === pkName)!;
                        return `${quoteIdent(pkName)} = ${formatSqlValue(row[pkName], pkMeta)}`;
                      })
                      .join(' AND ');
                    deferredUpdates.push(
                      `UPDATE "public".${quoteIdent(tableName)} SET ${sets.join(', ')} WHERE ${where};`
                    );
                  }
                }
              }
            }

            offset += batch.rows.length;
          }

          const seqCols = schema.serialColsByTable.get(tableName) || [];
          for (const seqCol of seqCols) {
            controller.enqueue(
              encoder.encode(
                `SELECT setval(pg_get_serial_sequence('"public".${tableName.replace(/'/g, "''")}', '${seqCol.replace(/'/g, "''")}'), COALESCE((SELECT MAX(${quoteIdent(seqCol)}) FROM "public".${quoteIdent(tableName)}), 1), EXISTS(SELECT 1 FROM "public".${quoteIdent(tableName)}));\n`
              )
            );
          }
        }

        if (deferredUpdates.length > 0) {
          controller.enqueue(
            encoder.encode('\n-- Deferred cyclic foreign-key assignments\n' + deferredUpdates.join('\n') + '\n')
          );
        }

        controller.enqueue(encoder.encode('\nCOMMIT;\n'));
        await client.query('COMMIT');
        controller.close();
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        controller.error(err);
      } finally {
        client.release();
      }
    },
  });

  return {
    stream,
    filename,
    contentType: 'application/sql; charset=utf-8',
  };
}
