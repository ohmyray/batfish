import React from 'react';
import type { FeatureIconName } from '../i18n';

interface IconProps {
  size?: number;
  className?: string;
}

function BaseIcon(
  props: IconProps & { children: React.ReactNode; viewBox?: string }
) {
  const {
    size = 16,
    className = 'icon',
    children,
    viewBox = '0 0 16 16'
  } = props;
  return (
    <svg
      className={className}
      viewBox={viewBox}
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle
        cx="7"
        cy="7"
        r="4.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="m10.6 10.6 3.2 3.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </BaseIcon>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle
        cx="8"
        cy="8"
        r="3.1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M8 1.4v1.8M8 12.8v1.8M1.4 8h1.8M12.8 8h1.8M3.34 3.34l1.27 1.27M11.39 11.39l1.27 1.27M12.66 3.34l-1.27 1.27M4.61 11.39l-1.27 1.27"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </BaseIcon>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        d="M13.4 9.7A5.7 5.7 0 0 1 6.3 2.6a5.9 5.9 0 1 0 7.1 7.1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BaseIcon>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        d="M2.5 4h11M2.5 8h11M2.5 12h11"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </BaseIcon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        d="m3.5 3.5 9 9M12.5 3.5l-9 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </BaseIcon>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        d="M3 8h10M9 4l4 4-4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BaseIcon>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        d="M13 8H3M7 4 3 8l4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BaseIcon>
  );
}

export function GitHubIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        fill="currentColor"
        d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.33c-2.23.49-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.34.67.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
      />
    </BaseIcon>
  );
}

export function GlobeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle
        cx="8"
        cy="8"
        r="5.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M2.6 8h10.8M8 2.2c1.8 1.8 2.7 3.7 2.7 5.8S9.8 12 8 13.8C6.2 12 5.3 10.1 5.3 8S6.2 4 8 2.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </BaseIcon>
  );
}

function CodeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        d="m5.5 4.2-3.3 3.8 3.3 3.8M10.5 4.2l3.3 3.8-3.3 3.8M9.2 2.8 6.8 13.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BaseIcon>
  );
}

function ReactIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="8" cy="8" r="1.35" fill="currentColor" />
      <ellipse
        cx="8"
        cy="8"
        rx="6"
        ry="2.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <ellipse
        cx="8"
        cy="8"
        rx="6"
        ry="2.3"
        transform="rotate(60 8 8)"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <ellipse
        cx="8"
        cy="8"
        rx="6"
        ry="2.3"
        transform="rotate(120 8 8)"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
    </BaseIcon>
  );
}

function MarkdownIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        d="M4 1.75h4.8L12.25 5.1v9.15H4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 1.75V5.1h3.45M7.2 7.6 6 8.75l1.2 1.15M9.4 7.6 10.6 8.75 9.4 9.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BaseIcon>
  );
}

function RouteIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle
        cx="3.6"
        cy="11.4"
        r="1.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle
        cx="12.4"
        cy="4.6"
        r="1.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M5.3 11.4c3.7 0 1.7-5.4 5.4-5.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray="1.6 2"
      />
    </BaseIcon>
  );
}

function PlugIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path
        d="M6 2.2v3M10 2.2v3M4.6 5.2h6.8v2.4a3.4 3.4 0 0 1-6.8 0zM8 11v3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BaseIcon>
  );
}

function CheckBadgeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle
        cx="8"
        cy="8"
        r="5.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="m5.4 8.1 1.8 1.8 3.4-3.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BaseIcon>
  );
}

export function FeatureIcon(props: { name: FeatureIconName; size?: number }) {
  const iconProps = { size: props.size || 20, className: 'icon' };
  switch (props.name) {
    case 'code':
      return <CodeIcon {...iconProps} />;
    case 'react':
      return <ReactIcon {...iconProps} />;
    case 'markdown':
      return <MarkdownIcon {...iconProps} />;
    case 'route':
      return <RouteIcon {...iconProps} />;
    case 'plugin':
      return <PlugIcon {...iconProps} />;
    case 'check':
      return <CheckBadgeIcon {...iconProps} />;
  }
}
