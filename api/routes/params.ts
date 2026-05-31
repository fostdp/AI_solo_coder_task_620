import { Router, type Request, type Response } from 'express';
import type { PlatingParams } from '../../shared/types.js';

const DEFAULT_PARAMS: PlatingParams = {
  currentDensity: 15,
  acceleratorConcentration: 0.001,
  suppressorConcentration: 0.005,
  diffusionCoefficient: 6e-6,
  viaDiameter: 20,
  viaDepth: 60,
  temperature: 298,
};

const router = Router();

router.get('/default', (_req: Request, res: Response) => {
  res.json({ success: true, data: DEFAULT_PARAMS });
});

export default router;
