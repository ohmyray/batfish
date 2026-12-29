/*---
title: Home
description: Redirects to the documentation overview.
navigation: false
---*/

import React from 'react';
import Redirect from '../components/redirect';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';

export default function Home() {
  return (
    <Redirect
      to={() => prefixUrl('/overview/')}
      fallbackHref={prefixUrl('/overview/')}
    />
  );
}
