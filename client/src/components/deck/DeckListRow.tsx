import { UserDeck } from '@5rdb/api'
import { Box, Chip, ListItemButton, Stack, Tooltip, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import type { JSX } from 'react'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { CardFactionIcon } from '../card/CardFactionIcon'
import { getFactionName } from '../../utils/factionUtils'
import { isIllegal, isPublished, latestVersion } from './deckListFilters'

export function DeckListRow(props: {
  deck: UserDeck
  selected: boolean
  // Shown in the details when the list isn't grouped by format
  formatName: string | undefined
  compact: boolean
  onSelect: () => void
}): JSX.Element {
  const { deck } = props
  const latest = latestVersion(deck)
  const illegal = isIllegal(deck)
  const published = isPublished(deck)
  const details = [props.formatName, latest?.stronghold?.name, latest?.role?.name].filter(Boolean)
  const clanNames = [latest?.primary_clan, latest?.secondary_clan]
    .map((clan) => getFactionName(clan))
    .filter(Boolean)
  const badges = (illegal || published) && (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: props.compact ? 0.5 : 0 }}>
      {illegal && (
        <Tooltip title={deck.latest_validation?.errors.join(' ')}>
          <Chip
            size="small"
            color="warning"
            variant="outlined"
            icon={<WarningAmberIcon />}
            label="Illegal"
          />
        </Tooltip>
      )}
      {published && <Chip size="small" color="secondary" variant="outlined" label="Published" />}
    </Stack>
  )
  return (
    <ListItemButton
      selected={props.selected}
      onClick={props.onSelect}
      divider
      sx={{
        gap: 1.5,
        alignItems: 'center',
        py: 1,
        '&.Mui-selected, &.Mui-selected:hover': {
          bgcolor: (theme) => alpha(theme.palette.secondary.main, 0.12),
        },
      }}
    >
      <Tooltip title={clanNames.join(' / ')}>
        <Box sx={{ width: 64, flex: 'none', fontSize: 20, whiteSpace: 'nowrap' }}>
          {latest?.primary_clan && <CardFactionIcon faction={latest.primary_clan} colored />}
          {latest?.secondary_clan && (
            <Box component="span" sx={{ fontSize: 14, ml: 0.75 }}>
              <CardFactionIcon faction={latest.secondary_clan} colored />
            </Box>
          )}
        </Box>
      </Tooltip>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: props.selected ? 500 : 400 }}>
          {latest?.name || 'Empty Deck'}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {details.length > 0 ? details.join(', ') : 'No stronghold or role'}
        </Typography>
        {props.compact && badges}
      </Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flex: 'none' }}>
        {!props.compact && badges}
        <Typography variant="body2" color="text.secondary" sx={{ width: 40, textAlign: 'right' }}>
          {latest?.version_number}
        </Typography>
      </Stack>
    </ListItemButton>
  )
}
