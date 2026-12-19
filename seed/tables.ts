import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, query } from './db.ts';

export async function uploadTables(): Promise<{
  success: boolean;
  total_tables: number;
  schema_executed: boolean;
  website_tables_executed: boolean;
}> {
  console.log('\n======================================================');
  console.log('1. CREATING & VERIFYING ALL DATABASE TABLES');
  console.log('======================================================');

  const schemaPath = path.resolve(process.cwd(), 'psql/schema.psql');
  const websiteTablesPath = path.resolve(process.cwd(), 'psql/website_tables.psql');
  const modularThemesPath = path.resolve(process.cwd(), 'psql/website_modular_themes.psql');

  if (!fs.existsSync(schemaPath)) {
    throw new Error(`schema.psql not found at: ${schemaPath}`);
  }
  if (!fs.existsSync(websiteTablesPath)) {
    throw new Error(`website_tables.psql not found at: ${websiteTablesPath}`);
  }

  console.log('-> Executing psql/schema.psql (Platform & SaaS tables)...');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await query(schemaSql);
  console.log('✓ psql/schema.psql executed successfully.');

  console.log('-> Executing psql/website_tables.psql (Multi-Tenant Website & Campus tables)...');
  const websiteTablesSql = fs.readFileSync(websiteTablesPath, 'utf8');
  await query(websiteTablesSql);
  console.log('✓ psql/website_tables.psql executed successfully.');

  if (fs.existsSync(modularThemesPath)) {
    console.log('-> Executing psql/website_modular_themes.psql (Virtual Modular Theme File System)...');
    const modularSql = fs.readFileSync(modularThemesPath, 'utf8');
    await query(modularSql);
    console.log('✓ psql/website_modular_themes.psql executed successfully.');
  }

  const res = await query(`
    SELECT count(*)::int AS count
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  `);

  const totalTables = Number(res.rows[0]?.count || 0);
  console.log(`✓ Total base tables verified in PostgreSQL: ${totalTables}`);

  return {
    success: true,
    total_tables: totalTables,
    schema_executed: true,
    website_tables_executed: true,
  };
}

const isMain =
  (typeof require !== 'undefined' && require.main === module) ||
  (typeof process !== 'undefined' &&
    Boolean(process.argv[1]) &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url)));

if (isMain) {
  uploadTables()
    .then((result) => {
      console.log(`\nAll database tables successfully created/verified (${result.total_tables} tables)!`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('\n✗ Error creating database tables:', err);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
