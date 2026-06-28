// src/lib/neon.js
import { neon } from '@neondatabase/serverless';

const connectionString = 
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_NEON_DATABASE_URL) || 
  (typeof process !== 'undefined' && process.env && process.env.VITE_NEON_DATABASE_URL) || 
  '';

export const db = connectionString ? neon(connectionString) : null;

// Simple helper to run a query and return rows or throw
export async function query(sql, params = []) {
  if (!db) throw new Error('Neon DB not initialized');
  if (typeof db.query === 'function') {
    return await db.query(sql, params);
  }
  return await db(sql, params);
}
