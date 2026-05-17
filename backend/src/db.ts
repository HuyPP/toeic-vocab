import { Pool } from 'pg';
import dotenv from 'dotenv';
import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from '@aws-sdk/client-secrets-manager';

dotenv.config();

// Secret name phải khớp với tên đã tạo trên AWS Console
const SECRET_NAME = process.env.AWS_SECRET_NAME || 'toeic-vocab/dev/rds';
const AWS_REGION  = process.env.AWS_REGION || 'ap-southeast-1';

interface RdsSecret {
  username: string;
  password: string;
  host: string;
  port: number;
  dbname: string;
}

async function getDbConnectionString(): Promise<string> {
  // Nếu có DATABASE_URL (local dev) → dùng luôn, không gọi AWS
  if (process.env.DATABASE_URL) {
    console.log('[DB] Using DATABASE_URL from environment');
    return process.env.DATABASE_URL;
  }

  // Chạy trên AWS → lấy credentials từ Secrets Manager
  console.log(`[DB] Fetching credentials from Secrets Manager: ${SECRET_NAME}`);

  const client = new SecretsManagerClient({ region: AWS_REGION });

  const response = await client.send(
    new GetSecretValueCommand({ SecretId: SECRET_NAME })
  );

  if (!response.SecretString) {
    throw new Error('Secret value is empty');
  }

  const secret: RdsSecret = JSON.parse(response.SecretString);

  const connectionString = `postgresql://${secret.username}:${encodeURIComponent(secret.password)}@${secret.host}:${secret.port}/${secret.dbname}`;

  console.log(`[DB] Connected to: ${secret.host}:${secret.port}/${secret.dbname}`);
  return connectionString;
}

// Pool được khởi tạo async — export promise để main.ts await
let pool: Pool;

export async function initDb(): Promise<Pool> {
  if (pool) return pool; // Singleton — chỉ tạo 1 lần

  const connectionString = await getDbConnectionString();

  // Bật SSL khi chạy trên AWS (không dùng local dev)
  const sslConfig = process.env.DATABASE_URL
    ? undefined
    : { rejectUnauthorized: false }; // RDS dùng self-signed cert

  pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: sslConfig,
  });

  pool.on('error', (err) => {
    console.error('[DB] Unexpected error on idle client:', err);
    process.exit(-1);
  });

  // Test connection
  const client = await pool.connect();
  await client.query('SELECT 1');
  client.release();
  console.log('[DB] Database connection established');

  return pool;
}

// Hàm tiện ích để các route dùng
export function getPool(): Pool {
  if (!pool) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return pool;
}

// Giữ export pool cho backward compatibility với các file đang dùng
export { pool };
