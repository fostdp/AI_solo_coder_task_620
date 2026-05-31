import bcrypt from 'bcryptjs';
import { getPool } from '../db_postgres.js';

export interface UserRecord {
  id: number;
  username: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

function rowToUser(row: any): UserRecord {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at instanceof Date
      ? row.created_at.toISOString()
      : String(row.created_at),
    updatedAt: row.updated_at instanceof Date
      ? row.updated_at.toISOString()
      : String(row.updated_at),
  };
}

export const userRepository = {
  async findById(id: number): Promise<UserRecord | null> {
    const pool = await getPool();
    const result = await pool.query(
      'SELECT id, username, email, password_hash, created_at, updated_at FROM users WHERE id = $1',
      [id]
    );
    if (result.rows.length === 0) return null;
    return rowToUser(result.rows[0]);
  },

  async findByUsername(username: string): Promise<UserRecord | null> {
    const pool = await getPool();
    const result = await pool.query(
      'SELECT id, username, email, password_hash, created_at, updated_at FROM users WHERE username = $1',
      [username]
    );
    if (result.rows.length === 0) return null;
    return rowToUser(result.rows[0]);
  },

  async findByEmail(email: string): Promise<UserRecord | null> {
    const pool = await getPool();
    const result = await pool.query(
      'SELECT id, username, email, password_hash, created_at, updated_at FROM users WHERE email = $1',
      [email]
    );
    if (result.rows.length === 0) return null;
    return rowToUser(result.rows[0]);
  },

  async create(userData: {
    username: string;
    email: string;
    password: string;
  }): Promise<UserRecord> {
    const pool = await getPool();
    const passwordHash = await bcrypt.hash(userData.password, 10);

    const result = await pool.query(
      `INSERT INTO users (username, email, password_hash, created_at, updated_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id, username, email, password_hash, created_at, updated_at`,
      [userData.username, userData.email, passwordHash]
    );

    return rowToUser(result.rows[0]);
  },

  async verifyPassword(user: UserRecord, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.passwordHash);
  },
};
