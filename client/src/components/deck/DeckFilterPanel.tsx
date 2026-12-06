import {
  Button,
  Drawer,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useState, type JSX, type ReactNode } from 'react'
import SearchIcon from '@mui/icons-material/Search'
import FilterListIcon from '@mui/icons-material/FilterList'

export function DeckFilterPanel(props: {
  query: string
  onQueryChange: (query: string) => void
  placeholder: string
  // The filters without the search
  filterCount: number
  filterControls: ReactNode
  showFilters: boolean
  shownCount: number
  action?: ReactNode
}): JSX.Element {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const isSmOrBigger = useMediaQuery('(min-width:600px)')
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <TextField
            size="small"
            fullWidth
            placeholder={isSmOrBigger ? props.placeholder : 'Search'}
            value={props.query}
            onChange={(e) => props.onQueryChange(e.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': 'Search decks' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              },
            }}
          />
          {!isSmOrBigger && props.showFilters && (
            <Button
              variant="outlined"
              color="secondary"
              startIcon={<FilterListIcon />}
              onClick={() => setDrawerOpen(true)}
              sx={{ flex: 'none' }}
            >
              Filters{props.filterCount > 0 ? ` (${props.filterCount})` : ''}
            </Button>
          )}
          {props.action}
        </Stack>
        {isSmOrBigger && props.showFilters && props.filterControls}
      </Stack>
      <Drawer
        anchor="bottom"
        open={drawerOpen && !isSmOrBigger}
        onClose={() => setDrawerOpen(false)}
      >
        <Stack spacing={2} sx={{ p: 2 }}>
          <Typography variant="h6">Filters</Typography>
          {props.filterControls}
          <Button variant="contained" color="secondary" onClick={() => setDrawerOpen(false)}>
            Show {props.shownCount} {props.shownCount === 1 ? 'Deck' : 'Decks'}
          </Button>
        </Stack>
      </Drawer>
    </Paper>
  )
}
