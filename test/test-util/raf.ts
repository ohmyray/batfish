'use strict';

global.requestAnimationFrame = function (callback) {
  return setTimeout(callback, 0) as unknown as number;
};
