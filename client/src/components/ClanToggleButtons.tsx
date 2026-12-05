import { Box, ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material'
import type { JSX } from 'react'
import { CardFactionIcon } from './card/CardFactionIcon'
import { clans } from '../utils/enums'
import { getColorForFactionId } from '../utils/factionUtils'

export function ClanToggleButtons(props: {
  selected: string[]
  onChange: (selected: string[]) => void
  exclusive?: boolean
  // The card filter also offers Neutral and Shadowlands
  options?: { id: string; name: string }[]
  fullWidth?: boolean
}): JSX.Element {
  return (
    <ToggleButtonGroup
      value={props.exclusive ? (props.selected[0] ?? null) : props.selected}
      exclusive={props.exclusive}
      onChange={(_, value: string[] | string | null) =>
        props.onChange(Array.isArray(value) ? value : value ? [value] : [])
      }
      size="small"
      fullWidth={props.fullWidth}
      sx={props.fullWidth ? undefined : { flexWrap: 'wrap' }}
    >
      {(props.options ?? clans).map((clan) => {
        const selected = props.selected.includes(clan.id)
        return (
          <ToggleButton
            key={clan.id}
            value={clan.id}
            aria-label={clan.name}
            sx={{
              px: props.fullWidth ? 0.5 : 1.25,
              '&.Mui-selected, &.Mui-selected:hover': {
                bgcolor: getColorForFactionId(clan.id),
                color: 'common.white',
              },
            }}
          >
            <Tooltip title={clan.name}>
              <Box component="span" sx={{ fontSize: 22, lineHeight: 1 }}>
                <CardFactionIcon faction={clan.id} colored={!selected} />
              </Box>
            </Tooltip>
          </ToggleButton>
        )
      })}
    </ToggleButtonGroup>
  )
}
