import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const TYPE_ROLES = [
  'display', 'title', 'heading', 'item', 'body', 'lead', 'meta', 'label', 'button', 'nav', 'stat', 'input', 'tab', 'logo',
  'card-word-hero', 'card-word-session', 'card-word-small', 'card-meaning', 'object-word', 'object-word-lg', 'object-word-hero', 'object-title', 'object-code', 'book-meta',
  'cover-word',
  'score',
  'key',
]

const mergeClasses = extendTailwindMerge<'text-scaled' | 'type-role' | 'stage-glow'>({
  extend: {
    theme: {
      radius: ['box'],
      shadow: ['card-rest', 'card-hover', 'paper-lift', 'popover-elevated', 'segment-on'],
      'inset-shadow': ['field', 'groove'],
    },
    classGroups: {
      'text-scaled': [{ 'text-scaled': ['sm', 'base', 'lg', 'xl', 'card-word'] }],
      'type-role': [{ type: TYPE_ROLES }],
      'stage-glow': [{ 'bg-stage': ['exam', 'story', 'class'] }],
    },
    conflictingClassGroups: {
      'text-scaled': ['font-size'],
      'font-size': ['text-scaled'],
      'type-role': ['font-size', 'font-weight', 'leading', 'tracking'],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return mergeClasses(clsx(inputs))
}
