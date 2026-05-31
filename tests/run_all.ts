import { TestRunner } from './shared';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const testFiles = [
  'test1_suppressor_rate.ts',
  'test2_high_current_void.ts',
  'test3_backend_metrics.ts',
];

const results: { test: string; output: string; passed: number; total: number }[] = [];

for (const testFile of testFiles) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`运行测试: ${testFile}`);
  console.log('='.repeat(60));

  try {
    const output = execSync(`npx tsx tests\\${testFile} 2>&1`, {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    console.log(output);
    const passedMatch = output.match(/Passed:\s+(\d+)\s*\/\s*(\d+)/);
    const passed = passedMatch ? parseInt(passedMatch[1]) : 0;
    const total = passedMatch ? parseInt(passedMatch[2]) : 0;
    results.push({ test: testFile, output, passed, total });
  } catch (e: any) {
    const output = e.stdout || e.toString();
    console.log(output);
    const passedMatch = output.match(/Passed:\s+(\d+)\s*\/\s*(\d+)/);
    const passed = passedMatch ? parseInt(passedMatch[1]) : 0;
    const total = passedMatch ? parseInt(passedMatch[2]) : 0;
    results.push({ test: testFile, output, passed, total });
  }
}

console.log(`\n${'='.repeat(60)}`);
console.log('测试汇总报告');
console.log('='.repeat(60));

let totalPassed = 0;
let totalTests = 0;

for (const r of results) {
  const percent = r.total > 0 ? ((r.passed / r.total) * 100).toFixed(1) : '0';
  console.log(`${r.test}: ${r.passed}/${r.total} (${percent}%)`);
  totalPassed += r.passed;
  totalTests += r.total;
}

console.log('-'.repeat(60));
console.log(`总计: ${totalPassed}/${totalTests} (${((totalPassed / totalTests) * 100).toFixed(1)}%)`);
console.log('='.repeat(60));

process.exit(totalPassed === totalTests ? 0 : 1);
