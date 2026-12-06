import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Loading } from '../components/Loading'
import { useUiStore } from '../providers/UiStoreProvider'
import React, { useState, type JSX } from 'react'
import { Trait } from '@5rdb/api'
import { privateApi } from '../api'
import { useSnackbar } from 'notistack'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import SearchIcon from '@mui/icons-material/Search'

export function EditTraitsView(): JSX.Element {
  const { traits, invalidateData } = useUiStore()
  const [editIndex, setEditIndex] = useState(-1)
  const [query, setQuery] = useState('')
  const [traitId, setTraitId] = useState('')
  const [traitName, setTraitName] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [traitToDelete, setTraitToDelete] = useState<Trait | null>(null)
  const { enqueueSnackbar } = useSnackbar()

  if (!traits) {
    return <Loading />
  }

  function openEditModal(trait: Trait, index: number) {
    setEditIndex(index)
    setTraitId(trait.id)
    setTraitName(trait.name)
    setModalOpen(true)
  }

  function openCreateModal() {
    setEditIndex(-1)
    setTraitId('')
    setTraitName('')
    setModalOpen(true)
  }

  function saveTrait() {
    privateApi.Trait.update({ id: traitId, body: { name: traitName } })
      .then(() => invalidateData())
      .then(() => {
        setModalOpen(false)
        enqueueSnackbar('Successfully posted trait!', { variant: 'success' })
      })
      .catch((error) => {
        console.log(error)
        enqueueSnackbar("The trait couldn't be posted!", { variant: 'error' })
      })
  }

  function openDeleteDialog(trait: Trait) {
    setTraitToDelete(trait)
    setDeleteDialogOpen(true)
  }

  function closeDeleteDialog() {
    setDeleteDialogOpen(false)
    setTraitToDelete(null)
  }

  async function confirmDeleteTrait() {
    if (!traitToDelete) {
      return
    }
    try {
      await privateApi.Trait.delete({ id: traitToDelete.id })
      await invalidateData()
      enqueueSnackbar('Successfully deleted trait!', { variant: 'success' })
      closeDeleteDialog()
    } catch (error) {
      console.log(error)
      enqueueSnackbar("The trait couldn't be deleted!", { variant: 'error' })
    }
  }

  const sortedTraits = traits.sort((a, b) => a.id.localeCompare(b.id))
  const searched = query.trim().toLowerCase()
  const shownTraits = sortedTraits.filter(
    (trait) =>
      trait.id.toLowerCase().includes(searched) || trait.name.toLowerCase().includes(searched)
  )

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', mt: 2, px: 1, pb: 4 }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 2,
        }}
      >
        <Typography variant="h4">Traits</Typography>
        <Button variant="contained" color="secondary" onClick={() => openCreateModal()}>
          Add New Trait
        </Button>
      </Box>
      <Card>
        <CardContent>
          <TextField
            size="small"
            fullWidth
            placeholder="Search by id or name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            sx={{ mb: 1 }}
            slotProps={{
              htmlInput: { 'aria-label': 'Search traits' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              },
            }}
          />
          <Table size="small">
            <TableHead>
              <TableCell>Trait ID</TableCell>
              <TableCell>Trait Display Name</TableCell>
              <TableCell>Actions</TableCell>
            </TableHead>
            <TableBody>
              {shownTraits.map((trait, index) => (
                <TableRow key={trait.id}>
                  <TableCell>{trait.id}</TableCell>
                  <TableCell>{trait.name}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <IconButton
                      color="secondary"
                      onClick={() => openEditModal(trait, index)}
                      size="large"
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton onClick={() => openDeleteDialog(trait)} size="large">
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editIndex === -1 ? 'Create New Trait' : 'Edit Trait'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              value={traitId}
              variant="outlined"
              fullWidth
              onChange={(e) => setTraitId(e.target.value)}
              label="Trait ID"
              size="small"
            />
            <TextField
              value={traitName}
              variant="outlined"
              fullWidth
              onChange={(e) => setTraitName(e.target.value)}
              label="Trait Display Name"
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" color="secondary" onClick={() => setModalOpen(false)}>
            Close
          </Button>
          <Button variant="contained" color="secondary" onClick={() => saveTrait()}>
            Save Trait
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={deleteDialogOpen} onClose={closeDeleteDialog}>
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <Typography>
            Do you really want to delete the trait "{traitToDelete?.name}" ({traitToDelete?.id})?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeDeleteDialog} variant="outlined" autoFocus>
            Cancel
          </Button>
          <Button onClick={confirmDeleteTrait} variant="contained" color="error">
            Delete Trait
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
