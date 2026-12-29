'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import writeFileIfChanged from '../packages/core/src/build/write-file-if-changed';

describe('writeFileIfChanged', () => {
  test('writes new files and skips unchanged content', async () => {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-write-if-changed-test-')
    );
    try {
      const filePath = path.join(dir, 'generated.js');
      await writeFileIfChanged(filePath, 'module.exports = 1;');
      expect(fs.readFileSync(filePath, 'utf8')).toBe('module.exports = 1;');

      const oldTime = new Date(2000, 0, 1);
      fs.utimesSync(filePath, oldTime, oldTime);
      await writeFileIfChanged(filePath, 'module.exports = 1;');
      expect(fs.statSync(filePath).mtime.getTime()).toBe(oldTime.getTime());

      await writeFileIfChanged(filePath, 'module.exports = 2;');
      expect(fs.readFileSync(filePath, 'utf8')).toBe('module.exports = 2;');
      expect(fs.statSync(filePath).mtime.getTime()).not.toBe(oldTime.getTime());
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
