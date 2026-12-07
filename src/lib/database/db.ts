import { Pool, QueryResult, QueryResultRow } from 'pg';
import { PG_USER, PG_PASSWORD, PG_HOST, PG_PORT, PG_DATABASE } from './secret';

declare global {
  var _postgresPool: Pool | undefined;
}

if (!global._postgresPool) {
  global._postgresPool = new Pool({
    user: PG_USER,
    password: PG_PASSWORD,
    host: PG_HOST,
    port: PG_PORT ? parseInt(PG_PORT, 10) : 5432,
    database: PG_DATABASE,
    ssl: { rejectUnauthorized: false },
    max: 20,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 15000,
    query_timeout: 15000,
    statement_timeout: 15000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });

  global._postgresPool.on('error', (err: Error) => {
    console.error('[Postgres Pool Error]:', err?.message || err);
  });
}

export const pool: Pool = global._postgresPool;

export const query = <T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> => pool.query<T>(text, params);

export const queryDb = <T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> => pool.query<T>(text, params);

export type TxQueryFn = <T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: any[]
) => Promise<QueryResult<T>>;

export async function withTransaction<R>(fn: (txQuery: TxQueryFn) => Promise<R>): Promise<R> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const txQuery: TxQueryFn = (text, params) => client.query(text, params);
    const result = await fn(txQuery);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export default pool;
