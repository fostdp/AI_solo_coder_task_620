# 芯片电镀铜填充模拟 — 技术架构

## 1. 架构设计
```mermaid
flowchart LR
  subgraph 前端
    A["React 18 + Vite"] --> B["Canvas 2D 渲染"]
    A --> C["参数/播放控制 UI"]
    A --> D["Zustand 状态"]
  end
  subgraph 后端
    E["Express 4"] --> F["电镀参数 CRUD 路由"]
    E --> G["快照路由"]
  end
  subgraph 数据
    H["SQLite (better-sqlite3)"]
  end
  D --> E
  F --> H
  G --> H
```

## 2. 技术说明
- **前端**：React@18 + TypeScript + Vite + TailwindCSS + Zustand + lucide-react
- **后端**：Express@4 + TypeScript + better-sqlite3
- **数据库**：SQLite 本地文件，单库两张表 `simulation_runs` 与 `snapshots`
- **初始化**：`vite-init --template react-express-ts`

## 3. 路由定义
| 路由 | 用途 |
|------|------|
| `/` | 模拟主页（默认） |

## 4. API 定义

### 4.1 类型定义
```ts
interface PlatingParams {
  currentDensity: number;       // mA/cm²
  acceleratorConcentration: number; // mol/L
  suppressorConcentration: number;  // mol/L
  diffusionCoefficient: number;     // cm²/s
  viaDiameter: number;              // μm
  viaDepth: number;                 // μm
  temperature: number;              // K
}

interface Snapshot {
  id: number;
  name: string;
  createdAt: string;
  params: PlatingParams;
  fillPercent: number;
  hasVoid: boolean;
  crossSection: number[]; // 0/1 一维阵列表示铜填充截面
}
```

### 4.2 接口列表
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/params/default` | 获取默认电镀参数 |
| POST | `/api/snapshots` | 保存快照（请求体 Snapshot） |
| GET | `/api/snapshots` | 查询所有快照 |
| GET | `/api/snapshots/:id` | 按 id 读取快照 |
| DELETE | `/api/snapshots/:id` | 删除指定快照 |

## 5. 服务端架构
```mermaid
flowchart TD
  A["Express Router"] --> B["Controller"]
  B --> C["Service (platingService)"]
  C --> D["Repository (db 封装)"]
  D --> E["SQLite (better-sqlite3)"]
```

## 6. 数据模型

### 6.1 ER 图
```mermaid
erDiagram
  SIMULATION_RUNS ||--o{ SNAPSHOTS : contains
  SIMULATION_RUNS {
    INTEGER id PK
    TEXT name
    TEXT params_json
    TEXT created_at
  }
  SNAPSHOTS {
    INTEGER id PK
    TEXT name
    TEXT params_json
    REAL fill_percent
    INTEGER has_void
    TEXT cross_section_json
    TEXT created_at
  }
```

### 6.2 DDL
```sql
CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  params_json TEXT NOT NULL,
  fill_percent REAL NOT NULL,
  has_void INTEGER NOT NULL DEFAULT 0,
  cross_section_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_snapshots_created ON snapshots(created_at DESC);
```

## 7. 前端模拟模型（简化版）
- **电沉积速率**：`v_dep = k * J * (1 - exp(-C_supp/C0)) / (1 + C_acc/C1)`，其中 `J` 为电流密度，`C_acc`、`C_supp` 为添加剂浓度。
- **传质（扩散）**：一维扩散方程显式差分 `C[t+1, x] = C[t,x] + D·dt/dx²·(C[t,x+1]+C[t,x-1]-2C[t,x])`。
- **空洞判定**：若 TSV 底部两侧前沿合拢速度 < 中部生长速度，且中心铜层不连续，则标记空洞。
- **数值步进**：默认 dt=0.01s，30fps 渲染。
