'use strict';

import prettyMs from 'pretty-ms';
import now from './now';

export default function appendTaskTime(message, startTime?, endTime?) {
  if (startTime === undefined) {
    return message;
  }
  endTime = endTime !== undefined ? endTime : now();
  return `${message} in ${prettyMs(endTime - startTime)}`;
}
