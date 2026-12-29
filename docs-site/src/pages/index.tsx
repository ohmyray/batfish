import React from 'react';
import type { BatfishLocation } from '@israyyo/batfish-types';
import HomePage from '../components/home-page';

interface IndexPageProps {
  location?: BatfishLocation;
}

export default function IndexPage(props: IndexPageProps) {
  return <HomePage location={props.location} />;
}
