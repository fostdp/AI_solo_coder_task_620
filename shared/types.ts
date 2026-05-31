export interface PlatingParams {
  currentDensity: number;
  acceleratorConcentration: number;
  suppressorConcentration: number;
  diffusionCoefficient: number;
  viaDiameter: number;
  viaDepth: number;
  temperature: number;
}

export interface FillMetrics {
  totalViaCells: number;
  filledCells: number;
  voidCells: number;
  voidPercent: number;
  voidVolume: number;
  bottomFillRatio: number;
  mouthFillRatio: number;
  avgDepositRate: number;
  maxDepositRate: number;
  depositionEfficiency: number;
  thruSiliconResistance: number;
  frontHeight: number[];
  frontRoughness: number;
}

export interface SnapshotRecord {
  id: number;
  userId?: number;
  name: string;
  createdAt: string;
  params: PlatingParams;
  fillPercent: number;
  hasVoid: boolean;
  voidPercent: number;
  voidVolume?: number;
  crossSection: number[];
  metrics: FillMetrics | null;
}

export interface User {
  id: number;
  username: string;
  email: string;
  createdAt: string;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
