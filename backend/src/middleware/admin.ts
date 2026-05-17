import { Response, NextFunction } from 'express';
import { pool } from '../db';
import { AuthRequest } from './auth';

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [req.userId]
    );
    if (result.rows[0]?.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    next();
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
}
