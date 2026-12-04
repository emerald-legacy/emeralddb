import { Box, ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material'
import type { JSX } from 'react'
import { CardFactionIcon } from './card/CardFactionIcon'
import { clans } from '../utils/enums'

export function ClanToggleButtons(props: {
  selected: string[]
  onChange: (selected: string[]) => void
  exclusive?: boolean
}): JSX.Element {
  return (
    <ToggleButtonGroup
      value={props.exclusive ? (props.selected[0] ?? null) : props.selected}
      exclusive={props.exclusive}
      onChange={(_, value: string[] | string | null) =>
        props.onChange(Array.isArray(value) ? value : value ? [value] : [])
      }
      size="small"
      sx={{ flexWrap: 'wrap' }}
    >
      {clans.map((clan) => (
        <ToggleButton key={clan.id} value={clan.id} aria-label={clan.name} sx={{ px: 1.25 }}>
          <Tooltip title={clan.name}>
            <Box component="span" sx={{ fontSize: 22, lineHeight: 1 }}>
              <CardFactionIcon faction={clan.id} colored />
            </Box>
          </Tooltip>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
