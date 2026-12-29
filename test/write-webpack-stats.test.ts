'use strict';
import type { BatfishCompilerStats } from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import writeWebpackStats from '../packages/core/src/webpack/write-webpack-stats';

describe('writeWebpackStats', () => {
  test('writes detailed stats instead of a summary', async () => {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-write-stats-test-')
    );
    try {
      const stats = {
        toJson: vi.fn(() => ({
          assets: [{ name: 'app.js' }],
          chunks: [{ id: 'app' }],
          modules: [{ name: './app.js' }]
        }))
      } as unknown as BatfishCompilerStats;
      await writeWebpackStats(dir, stats);
      expect(stats.toJson).toHaveBeenCalledWith(
        expect.objectContaining({
          all: false,
          assets: true,
          chunks: true,
          modules: true
        })
      );
      const written = JSON.parse(
        fs.readFileSync(path.join(dir, 'stats.json'), 'utf8')
      );
      expect(written.assets).toHaveLength(1);
      expect(written.chunks).toHaveLength(1);
      expect(written.modules).toHaveLength(1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
