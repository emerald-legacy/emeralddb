import { UserDeck } from '@5rdb/api'
import { Box, Chip, ListItemButton, Stack, Tooltip, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import type { JSX, ReactNode } from 'react'
import { Link } from 'react-router'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { CardFactionIcon } from '../card/CardFactionIcon'
import { getFactionName } from '../../utils/factionUtils'
import { isIllegal, isPublished, latestVersion } from './deckListFilters'

export function DeckRow(props: {
  name: ReactNode
  primaryClan: string | null | undefined
  secondaryClan: string | null | undefined
  details: string
  // Below the details on phones, before the trailing text otherwise
  badges: ReactNode
  trailing: ReactNode
  compact: boolean
  selected?: boolean
  onSelect?: () => void
  href?: string
}): JSX.Element {
  const clanNames = [props.primaryClan, props.secondaryClan]
    .map((clan) => getFactionName(clan))
    .filter(Boolean)
  const badges = props.badges && (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: props.compact ? 0.5 : 0 }}>
      {props.badges}
    </Stack>
  )
  const link = props.href ? { component: Link, to: props.href } : {}
  return (
    <ListItemButton
      {...link}
      selected={props.selected}
      onClick={props.onSelect}
      divider
      sx={{
        gap: 1.5,
        alignItems: 'center',
        py: 1,
        // As a link: not the site's link color and underline
        '&, &:hover': { color: 'inherit', textDecoration: 'none' },
        '&.Mui-selected, &.Mui-selected:hover': {
          bgcolor: (theme) => alpha(theme.palette.secondary.main, 0.12),
        },
      }}
    >
      <Tooltip title={clanNames.join(' / ')}>
        <Box sx={{ width: 64, flex: 'none', fontSize: 20, whiteSpace: 'nowrap' }}>
          {props.primaryClan && <CardFactionIcon faction={props.primaryClan} colored />}
          {props.secondaryClan && (
            <Box component="span" sx={{ fontSize: 14, ml: 0.75 }}>
              <CardFactionIcon faction={props.secondaryClan} colored />
            </Box>
          )}
        </Box>
      </Tooltip>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: props.selected ? 500 : 400 }}>
          {props.name}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {props.details}
        </Typography>
        {props.compact && badges}
      </Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flex: 'none' }}>
        {!props.compact && badges}
        {props.trailing}
      </Stack>
    </ListItemButton>
  )
}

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
  return (
    <DeckRow
      name={latest?.name || 'Empty Deck'}
      primaryClan={latest?.primary_clan}
      secondaryClan={latest?.secondary_clan}
      details={details.length > 0 ? details.join(', ') : 'No stronghold or role'}
      badges={
        (illegal || published) && (
          <>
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
            {published && (
              <Chip size="small" color="secondary" variant="outlined" label="Published" />
            )}
          </>
        )
      }
      trailing={
        <Typography variant="body2" color="text.secondary" sx={{ width: 40, textAlign: 'right' }}>
          {latest?.version_number}
        </Typography>
      }
      compact={props.compact}
      selected={props.selected}
      onSelect={props.onSelect}
    />
  )
}
