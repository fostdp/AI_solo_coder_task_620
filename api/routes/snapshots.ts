import { Router, type Request, type Response } from 'express';
import { snapshotRepository } from '../repositories/snapshotRepository_postgres.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const limit = parseInt(String(req.query.limit || '100'), 10);
    const items = await snapshotRepository.listByUserId(userId, limit);
    res.json({ success: true, data: items });
  } catch (err: any) {
    console.error('获取快照列表错误:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/range', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { start, end, limit } = req.query;

    if (!start || !end) {
      res.status(400).json({ success: false, error: '请提供start和end时间参数' });
      return;
    }

    const startTime = new Date(String(start));
    const endTime = new Date(String(end));
    const limitNum = parseInt(String(limit || '1000'), 10);

    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
      res.status(400).json({ success: false, error: '无效的时间格式' });
      return;
    }

    const items = await snapshotRepository.getByTimeRange(userId, startTime, endTime, limitNum);
    res.json({ success: true, data: items });
  } catch (err: any) {
    console.error('按时间范围获取快照错误:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const id = Number(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的ID' });
      return;
    }

    const item = await snapshotRepository.getByIdAndUserId(id, userId);
    if (!item) {
      res.status(404).json({ success: false, error: '快照不存在或无权限访问' });
      return;
    }

    res.json({ success: true, data: item });
  } catch (err: any) {
    console.error('获取快照错误:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { name, params, fillPercent, hasVoid, voidPercent, voidVolume, crossSection, metrics } = req.body ?? {};

    if (!params) {
      res.status(400).json({ success: false, error: '缺少params参数' });
      return;
    }

    const created = await snapshotRepository.create({
      userId,
      name: name || 'Untitled',
      params,
      fillPercent: Number(fillPercent) || 0,
      hasVoid: !!hasVoid,
      voidPercent: Number(voidPercent) || 0,
      voidVolume: Number(voidVolume) || 0,
      crossSection: Array.isArray(crossSection) ? crossSection : [],
      metrics: metrics || null,
      createdAt: new Date().toISOString(),
    });

    res.json({ success: true, data: created });
  } catch (err: any) {
    console.error('创建快照错误:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const id = Number(req.params.id);

    if (isNaN(id)) {
      res.status(400).json({ success: false, error: '无效的ID' });
      return;
    }

    const deleted = await snapshotRepository.remove(id, userId);
    if (!deleted) {
      res.status(404).json({ success: false, error: '快照不存在或无权限删除' });
      return;
    }

    res.json({ success: true });
  } catch (err: any) {
    console.error('删除快照错误:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/stats/count', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const count = await snapshotRepository.countByUserId(userId);
    res.json({ success: true, data: { count } });
  } catch (err: any) {
    console.error('获取快照统计错误:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
