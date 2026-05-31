import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import paramsRoutes from './routes/params.js';
import snapshotsRoutes from './routes/snapshots.js';
import { getPool } from './db_postgres.js';

dotenv.config();

const app: express.Application = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/params', paramsRoutes);
app.use('/api/snapshots', snapshotsRoutes);

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    const pool = await getPool();
    const result = await pool.query('SELECT NOW() as server_time');
    res.status(200).json({
      success: true,
      message: 'ok',
      dbStatus: 'connected',
      serverTime: result.rows[0].server_time,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Database connection failed',
      dbStatus: 'disconnected',
    });
  }
});

app.get('/api/db-init', async (_req: Request, res: Response) => {
  try {
    await getPool();
    res.json({ success: true, message: 'PostgreSQL initialized' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('服务器错误:', error);
  res.status(500).json({ success: false, error: 'Server internal error', detail: error.message });
});

app.use((_req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'API not found' });
});

export default app;
