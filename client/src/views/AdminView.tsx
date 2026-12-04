import { Box, Button, Card, CardContent, Grid, Stack, TextField, Typography } from '@mui/material'
import { useNavigate } from 'react-router'
import { privateApi } from '../api'
import type { Pack$export } from '@5rdb/api'
import React, { useState, type JSX } from 'react'
import { useSnackbar } from 'notistack'
import { useConfirm } from 'material-ui-confirm'
import { errorMessage } from '../apiError'
import { useBetaEnvironment } from '../hooks/useBetaEnvironment'
import { useUiStore } from '../providers/UiStoreProvider'
import { parsePackFile, type PackFile } from '../utils/packFile'

export function AdminView(): JSX.Element {
  const navigate = useNavigate()
  const [packId, setPackId] = useState('')
  const { enqueueSnackbar } = useSnackbar()
  const betaEnvironment = useBetaEnvironment()
  const { packs, cycles, invalidateData } = useUiStore()
  const confirm = useConfirm()

  if (betaEnvironment.isPending) {
    return <Typography>Loading ...</Typography>
  }
  const betaUrl: string = betaEnvironment.data?.betaUrl || 'undefined'

  const runImport = (body: PackFile) =>
    privateApi.Pack.import({ body })
      .then(() => invalidateData())
      .then(() =>
        enqueueSnackbar(`Successfully imported ${body.pack.name}!`, { variant: 'success' })
      )

  const showImportError = (error: unknown) =>
    enqueueSnackbar(`Couldn't import pack: ${errorMessage(error)}`, { variant: 'error' })

  const importPack = () => {
    const enteredPackId = packId
    setPackId('')
    // Unique per request, so a pack just fixed on beta isn't served from the browser cache
    fetch(`${betaUrl}api/packs/export/${enteredPackId}?_t=${Date.now()}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Request failed with status code ${response.status}`)
        }
        return response.json() as Promise<Pack$export['response']>
      })
      .then(runImport)
      .catch(showImportError)
  }

  const importPackFile = async (file: File) => {
    let packFile: PackFile
    try {
      packFile = parsePackFile(await file.text())
    } catch (error) {
      showImportError(error)
      return
    }
    const { pack, cards, cardsInPack, traits = [] } = packFile
    if (!cycles.some((cycle) => cycle.id === pack.cycle_id)) {
      showImportError(
        new Error(
          `Its cycle ${pack.cycle_id} doesn't exist yet. Create it under Manage Cycles And Packs first.`
        )
      )
      return
    }
    const existing = packs.find((p) => p.id === pack.id)
    const { confirmed } = await confirm({
      title: `Import ${pack.name} (${pack.id})?`,
      description:
        `${cards.length} cards, ${cardsInPack.length} printings, ${traits.length} traits. ` +
        (existing
          ? `Updates the existing pack ${existing.name}. Cards and printings that aren't in the file stay as they are.`
          : 'Creates a new pack.'),
      confirmationText: 'Import',
    })
    if (confirmed) {
      runImport(packFile).catch(showImportError)
    }
  }

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto', mt: 4, pb: 4 }}>
      <Typography variant="h4" gutterBottom>
        Admin View
      </Typography>

      <Grid container spacing={3}>
        {/* Content Management Section */}
        <Grid size={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Content Management
              </Typography>
              <Grid container spacing={2}>
                <Grid size={6}>
                  <Button
                    variant="contained"
                    color="secondary"
                    onClick={() => navigate('/card/create/new')}
                    fullWidth
                  >
                    Create a New Card
                  </Button>
                </Grid>
                <Grid size={6}>
                  <Button
                    variant="contained"
                    color="secondary"
                    onClick={() => navigate('/admin/cycles')}
                    fullWidth
                  >
                    Manage Cycles And Packs
                  </Button>
                </Grid>
                <Grid size={6}>
                  <Button
                    variant="contained"
                    color="secondary"
                    onClick={() => navigate('/admin/traits')}
                    fullWidth
                  >
                    Manage Traits
                  </Button>
                </Grid>
                <Grid size={6}>
                  <Button
                    variant="contained"
                    color="secondary"
                    onClick={() => navigate('/admin/formats')}
                    fullWidth
                  >
                    Manage Formats
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Import Section */}
        <Grid size={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Import Tools
              </Typography>
              <Stack spacing={2}>
                <Box
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1,
                    p: 1,
                    bgcolor: 'action.hover',
                  }}
                >
                  <Stack spacing={2}>
                    <TextField
                      value={packId}
                      onChange={(event) => setPackId(event.target.value)}
                      label="Pack ID"
                      variant="outlined"
                      size="small"
                      fullWidth
                    />
                    <Button
                      disabled={packId === ''}
                      variant="contained"
                      color="secondary"
                      onClick={importPack}
                      fullWidth
                    >
                      Import A Pack From BETA
                    </Button>
                  </Stack>
                </Box>
                <Box
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1,
                    p: 1,
                    bgcolor: 'action.hover',
                  }}
                >
                  <Button component="label" variant="contained" color="secondary" fullWidth>
                    Import A Pack From File
                    <input
                      type="file"
                      accept=".json,application/json"
                      hidden
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        // Lets the same file be chosen again after fixing it
                        event.target.value = ''
                        if (file) {
                          void importPackFile(file)
                        }
                      }}
                    />
                  </Button>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}
