export interface TestResult {
  name: string;
  passed: boolean;
  assertion: string;
  actual?: any;
  expected?: any;
  message?: string;
  details?: any;
}

export class TestRunner {
  results: TestResult[] = [];
  suiteName: string;

  constructor(suiteName: string) {
    this.suiteName = suiteName;
  }

  assert(
    name: string,
    condition: boolean,
    assertion: string,
    opts: { actual?: any; expected?: any; message?: string; details?: any } = {},
  ) {
    this.results.push({
      name,
      passed: condition,
      assertion,
      ...opts,
    });
  }

  assertTrue(name: string, value: boolean, assertion: string, opts?: any) {
    this.assert(name, value === true, assertion, opts);
  }

  assertFalse(name: string, value: boolean, assertion: string, opts?: any) {
    this.assert(name, value === false, assertion, opts);
  }

  assertGreaterThan(name: string, actual: number, min: number, assertion: string, opts?: any) {
    this.assert(name, actual > min, assertion, { actual, expected: `> ${min}`, ...opts });
  }

  assertLessThan(name: string, actual: number, max: number, assertion: string, opts?: any) {
    this.assert(name, actual < max, assertion, { actual, expected: `< ${max}`, ...opts });
  }

  assertLessThanOrEqual(name: string, actual: number, max: number, assertion: string, opts?: any) {
    this.assert(name, actual <= max, assertion, { actual, expected: `<= ${max}`, ...opts });
  }

  assertCloseTo(name: string, actual: number, expected: number, epsilon: number, assertion: string, opts?: any) {
    const diff = Math.abs(actual - expected);
    this.assert(name, diff <= epsilon, assertion, { actual, expected, epsilon, diff, ...opts });
  }

  assertObjectHasKey(name: string, obj: any, key: string, assertion: string, opts?: any) {
    this.assert(name, obj != null && key in obj, assertion, { obj, key, ...opts });
  }

  summary(): string {
    const passed = this.results.filter((r) => r.passed).length;
    const total = this.results.length;
    const failed = this.results.filter((r) => !r.passed);
    const lines: string[] = [];
    lines.push(`\n=== ${this.suiteName} ===`);
    lines.push(`Passed: ${passed} / ${total}`);
    for (const r of this.results) {
      const icon = r.passed ? '✓' : '✗';
      lines.push(`  ${icon} ${r.name}`);
      lines.push(`    断言: ${r.assertion}`);
      if (!r.passed) {
        if (r.expected !== undefined) lines.push(`    期望: ${JSON.stringify(r.expected)}`);
        if (r.actual !== undefined) lines.push(`    实际: ${JSON.stringify(r.actual)}`);
        if (r.message) lines.push(`    说明: ${r.message}`);
      }
    }
    if (failed.length > 0) {
      lines.push(`\n--- 失败用例明细 (${failed.length}):`);
      for (const r of failed) {
        lines.push(`  ✗ ${r.name}`);
        lines.push(`    断言: ${r.assertion}`);
        if (r.expected !== undefined) lines.push(`    期望: ${JSON.stringify(r.expected)}`);
        if (r.actual !== undefined) lines.push(`    实际: ${JSON.stringify(r.actual)}`);
        if (r.message) lines.push(`    说明: ${r.message}`);
        if (r.details) lines.push(`    详情: ${JSON.stringify(r.details, null, 2)}`);
      }
    }
    return lines.join('\n');
  }

  allPassed(): boolean {
    return this.results.every((r) => r.passed);
  }
}

export function ppmToMolL(ppm: number, molarMass = 500, density = 1000): number {
  return (ppm * 1e-6 * density) / molarMass;
}

export function APerDm2ToMaPerCm2(a: number): number {
  return a * 10;
}
