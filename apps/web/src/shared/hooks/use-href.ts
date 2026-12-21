import type { LinkProps } from '@tanstack/react-router'

export type RouteTarget = Pick<LinkProps, 'to' | 'params' | 'search'>
