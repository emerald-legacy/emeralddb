import { CardLegality as CardLegalityInFormat, CardWithVersions } from '@5rdb/api'
import { Box, Chip } from '@mui/material'
import BlockIcon from '@mui/icons-material/Block'
import CachedIcon from '@mui/icons-material/Cached'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutlineOutlined'
import WarningIcon from '@mui/icons-material/Warning'
import { useUiStore } from '../../providers/UiStoreProvider'
import { useCardLegality } from '../../hooks/useCardLegality'
import { EmeraldDBLink } from '../EmeraldDBLink'

import type { JSX } from 'react'

const chipWidth = 104

type Legality = 'legal' | 'restricted' | 'banned' | 'rotated' | 'not-legal'

// The server's legality, as one chip
function chipLegality(legality: CardLegalityInFormat | undefined): Legality {
  if (legality?.legal) {
    return legality.restricted ? 'restricted' : 'legal'
  }
  if (legality?.reason === 'banned' || legality?.reason === 'rotated') {
    return legality.reason
  }
  return 'not-legal'
}

const legalityStyles: Record<Legality, { label: string; color: string; icon: JSX.Element }> = {
  legal: { label: 'Legal', color: '#2e7d32', icon: <CheckCircleIcon /> },
  restricted: { label: 'Restricted', color: '#b54a00', icon: <WarningIcon /> },
  banned: { label: 'Banned', color: '#c62828', icon: <BlockIcon /> },
  rotated: { label: 'Rotated', color: '#616161', icon: <CachedIcon /> },
  'not-legal': { label: 'Not legal', color: '#757575', icon: <RemoveCircleOutlineIcon /> },
}

function LegalityChip(props: { legality: Legality }): JSX.Element {
  const style = legalityStyles[props.legality]
  const isOutlined = props.legality === 'not-legal'
  return (
    <Chip
      size="small"
      icon={style.icon}
      label={style.label}
      variant={isOutlined ? 'outlined' : 'filled'}
      sx={{
        width: chipWidth,
        height: 22,
        justifyContent: 'flex-start',
        borderRadius: '3px',
        fontSize: '0.75rem',
        fontWeight: 500,
        ...(isOutlined
          ? { color: style.color, borderColor: '#bdbdbd' }
          : { color: '#fff', backgroundColor: style.color }),
        '& .MuiChip-icon': {
          color: 'inherit',
          fontSize: 14,
          marginLeft: '6px',
          marginRight: '-2px',
        },
      }}
    />
  )
}

export function CardLegality(props: { card: CardWithVersions; maxWidth: number }): JSX.Element {
  const { relevantFormats } = useUiStore()
  const cardLegality = useCardLegality(props.card.id)
  if (!cardLegality.data) {
    return <></>
  }
  const legalities = cardLegality.data.formats

  return (
    <Box
      component="section"
      aria-label="Legality"
      sx={{
        border: '1px solid',
        borderColor: 'lightgrey',
        borderRadius: '3px',
        padding: 1.5,
        marginTop: 2,
        width: '100%',
        maxWidth: props.maxWidth,
        boxSizing: 'border-box',
      }}
    >
      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'grid',
          gridTemplateColumns: `${chipWidth}px 1fr`,
          columnGap: '10px',
          rowGap: '6px',
          alignItems: 'center',
        }}
      >
        {[...relevantFormats]
          .sort((a, b) => a.position - b.position)
          .map((format) => {
            const legality = chipLegality(legalities[format.id])
            const isPlayable = legality !== 'not-legal' && legality !== 'rotated'
            return (
              <Box component="li" key={format.id} sx={{ display: 'contents' }}>
                <LegalityChip legality={legality} />
                <Box
                  component="span"
                  sx={{
                    fontSize: '1rem',
                    lineHeight: 1.5,
                    color: isPlayable ? 'inherit' : 'text.secondary',
                  }}
                >
                  {legality === 'not-legal' ? (
                    format.name
                  ) : (
                    <EmeraldDBLink href={`/rules/organized-play/${format.id}`}>
                      {format.name}
                    </EmeraldDBLink>
                  )}
                </Box>
              </Box>
            )
          })}
      </Box>
    </Box>
  )
}
