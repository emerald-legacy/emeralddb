import DOMPurify from 'dompurify'
import { formatText } from '../../utils/cardTextUtils'

import type { JSX } from 'react'

// What card texts use, plus the icon spans formatText adds
const ALLOWED_TAGS = ['b', 'em', 'i', 'br', 'span']
const ALLOWED_ATTR = ['class']

export function CardText(props: { text?: string }): JSX.Element {
  // Card texts are imported from beta: sanitized before they become HTML
  const formattedText = props.text
    ? DOMPurify.sanitize(formatText(props.text), { ALLOWED_TAGS, ALLOWED_ATTR })
    : ''

  return <span dangerouslySetInnerHTML={{ __html: formattedText }} />
}
