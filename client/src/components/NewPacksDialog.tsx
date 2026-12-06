import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material'
import { useSnackbar } from 'notistack'
import { useState, type JSX } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { errorMessage, privateApi } from '../api'
import { useCollection, useSetCollection } from '../hooks/useCollection'
import { useUiStore } from '../providers/UiStoreProvider'

// Saving the collection acknowledges the packs, so "Update My Collection" leaves them new
// until the player saves; the dialog then only waits for the next page load
export function NewPacksDialog(): JSX.Element | null {
  const collection = useCollection().data
  const setCollection = useSetCollection()
  const { packs } = useUiStore()
  const { enqueueSnackbar } = useSnackbar()
  const navigate = useNavigate()
  const location = useLocation()
  const [dismissed, setDismissed] = useState(false)

  const newPacks = collection?.packs.filter((pack) => pack.is_new) ?? []
  if (!collection || dismissed || newPacks.length === 0 || location.pathname === '/collection') {
    return null
  }
  const neverSaved = collection.updated_at === null
  const one = newPacks.length === 1
  const pronoun = one ? 'it' : 'them'
  const packNames = newPacks
    .flatMap((newPack) => packs.find((pack) => pack.id === newPack.pack_id)?.name ?? [])
    .join(', ')

  const later = () => {
    setDismissed(true)
    privateApi.Collection.acknowledge({
      body: { pack_ids: newPacks.map((pack) => pack.pack_id) },
    })
      .then((response) => setCollection(response.data()))
      .catch((error) => {
        enqueueSnackbar(`The packs couldn't be marked as seen: ${errorMessage(error)}`, {
          variant: 'error',
        })
      })
  }

  return (
    <Dialog open onClose={() => setDismissed(true)} maxWidth="xs">
      <DialogTitle>{neverSaved ? 'Set Up Your Collection' : 'New Cards Available'}</DialogTitle>
      <DialogContent>
        <Typography>
          {neverSaved
            ? 'Tick the packs you own, and the deck builder can show only the cards you have.'
            : `${packNames} ${one ? 'is' : 'are'} out. Add ${pronoun} to your collection if you own ${pronoun}.`}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="secondary" onClick={later}>
          Later
        </Button>
        <Button
          variant="contained"
          color="secondary"
          onClick={() => {
            setDismissed(true)
            void navigate('/collection')
          }}
        >
          {neverSaved ? 'Set Up My Collection' : 'Update My Collection'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
