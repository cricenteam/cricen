import fs from 'fs';
import path from 'path';
import { query, closePool } from './db.ts';

interface SeedBackupPayload {
  format: string;
  exported_at?: string;
  tables_order: string[];
  sequences?: Record<string, string[]>;
  data: Record<string, Array<Record<string, any>>>;
}

function quoteIdent(ident: string): string {
  return `"${String(ident).replace(/"/g, '""')}"`;
}

async function restoreFromJson(filePath: string) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = JSON.parse(raw) as SeedBackupPayload;
  if (!parsed || parsed.format !== 'cricen-seed-backup-v1' || !Array.isArray(parsed.tables_order)) {
    throw new Error('Invalid JSON backup format. Expected format="cricen-seed-backup-v1".');
  }

  console.log(`-> Restoring JSON backup exported at ${parsed.exported_at || 'unknown'} (${parsed.tables_order.length} tables)...`);

  await query('BEGIN');
  try {
    for (const tableName of parsed.tables_order) {
      const rows = parsed.data?.[tableName];
      if (!Array.isArray(rows) || rows.length === 0) continue;

      const columns = Object.keys(rows[0]);
      if (columns.length === 0) continue;

      const colList = columns.map(quoteIdent).join(', ');
      for (const row of rows) {
        const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ');
        const values = columns.map((col) => {
          const v = row[col];
          if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
            return JSON.stringify(v);
          }
          return v;
        });
        await query(
          `INSERT INTO "public".${quoteIdent(tableName)} (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
          values
        );
      }

      const seqCols = parsed.sequences?.[tableName] || [];
      for (const seqCol of seqCols) {
        await query(
          `SELECT setval(pg_get_serial_sequence($1, $2), COALESCE((SELECT MAX(${quoteIdent(seqCol)}) FROM "public".${quoteIdent(tableName)}), 1), EXISTS(SELECT 1 FROM "public".${quoteIdent(tableName)}))`,
          [`"public".${tableName}`, seqCol]
        );
      }
      console.log(`   ✓ ${tableName}: restored ${rows.length} rows`);
    }
    await query('COMMIT');
  } catch (err) {
    await query('ROLLBACK').catch(() => {});
    throw err;
  }
}

async function restoreFromSql(filePath: string) {
  const sqlContent = fs.readFileSync(filePath, 'utf-8');
  console.log(`-> Executing SQL backup (${(Buffer.byteLength(sqlContent) / 1024).toFixed(1)} KB)...`);
  await query(sqlContent);
  console.log('✓ SQL backup restored cleanly.');
}

async function main() {
  const targetArg = process.argv[2];
  if (!targetArg) {
    console.error('Usage: node --experimental-strip-types seed/restore.ts <path-to-backup.sql|json>');
    process.exitCode = 1;
    return;
  }

  const resolvedPath = path.isAbsolute(targetArg) ? targetArg : path.resolve(process.cwd(), targetArg);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`Backup file not found: ${resolvedPath}`);
    process.exitCode = 1;
    return;
  }

  try {
    if (resolvedPath.toLowerCase().endsWith('.json')) {
      await restoreFromJson(resolvedPath);
    } else {
      await restoreFromSql(resolvedPath);
    }
    console.log('✅ Database backup restore completed successfully.');
  } finally {
    await closePool();
  }
}

main().catch((err) => {
  console.error('❌ Backup restore failed:', err);
  process.exit(1);
});
