import React from 'react';
import type { BatfishLocation } from '@israyyo/batfish-types';
import HomePage from '../../components/home-page';

interface ZhIndexPageProps {
  location?: BatfishLocation;
}

export default function ZhIndexPage(props: ZhIndexPageProps) {
  return <HomePage location={props.location} />;
}
