import { useEffect, useState, type JSX } from 'react'
import { convert } from '@asciidoctor/core'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Fab,
  Grid,
  Typography,
  useMediaQuery,
} from '@mui/material'
import TocIcon from '@mui/icons-material/Toc'

export function ELRulesReferenceGuideNew(): JSX.Element {
  const [content, setContent] = useState('Loading')
  const [toc, setToc] = useState('Loading')
  const [showTable, setShowTable] = useState(false)
  const isSmOrBigger = useMediaQuery('(min-width:600px)')
  const asciiDocUrl =
    'https://raw.githubusercontent.com/Emerald-Legacy/rules-documents/main/docs/Rules%20Reference%20Guide.adoc'

  async function reformatContent(asciiDoc: string) {
    const convertedHtml = (await convert(asciiDoc))
      .toString()
      .replaceAll('[Air]', '<span class="icon icon-element-air"></span>')
      .replaceAll('[Earth]', '<span class="icon icon-element-earth"></span>')
      .replaceAll('[Fire]', '<span class="icon icon-element-fire"></span>')
      .replaceAll('[Void]', '<span class="icon icon-element-void"></span>')
      .replaceAll('[Water]', '<span class="icon icon-element-water"></span>')
      .replaceAll('class="emeralddbsm">&#59648;', 'class="icon icon-conflict-military">')
      .replaceAll('class="emeralddbsm">&#59649;', 'class="icon icon-conflict-political">')
      .replaceAll('class="emeralddb">&#59655;', 'class="icon icon-clan-crab"')
      .replaceAll('class="emeralddb">&#59656;', 'class="icon icon-clan-crane"')
      .replaceAll('class="emeralddb">&#59657;', 'class="icon icon-clan-dragon"')
      .replaceAll('class="emeralddb">&#59658;', 'class="icon icon-clan-lion"')
      .replaceAll('class="emeralddb">&#59659;', 'class="icon icon-clan-phoenix"')
      .replaceAll('class="emeralddb">&#59660;', 'class="icon icon-clan-scorpion"')
      .replaceAll('class="emeralddb">&#59661;', 'class="icon icon-clan-unicorn"')

    const splitted = convertedHtml.split('<div id="preamble">')
    const tableOfContents = splitted[0]
    const document = splitted[1]
    setToc(tableOfContents)
    setContent(document)
  }

  useEffect(() => {
    const myRequest = new Request(asciiDocUrl)
    fetch(myRequest)
      .then((resp) => {
        if (!resp.ok) {
          throw new Error(`The rules answered ${resp.status}`)
        }
        return resp.text()
      })
      .then((text) => reformatContent(text))
      .catch(() => {
        setToc('')
        setContent("The rules couldn't be loaded. Please use the PDF version.")
      })
  }, [])

  const TableOfContents = () => <div dangerouslySetInnerHTML={{ __html: toc }} />

  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, sm: 8 }} sx={{ order: { xs: 2, sm: 1 } }}>
        <Box
          style={{ maxHeight: isSmOrBigger ? '93vh' : '85vh', overflow: 'auto' }}
          sx={{
            p: 1,
          }}
        >
          <Typography variant="h4">Emerald Legacy: Rules Reference</Typography>
          <p>
            PDF Version available{' '}
            <a
              href={
                'https://emerald-legacy.github.io/rules-documents/Rules%20Reference%20Guide.pdf'
              }
              target={'_blank'}
            >
              here
            </a>
            .
          </p>
          <div dangerouslySetInnerHTML={{ __html: content }} />
        </Box>
      </Grid>
      <Grid size={{ xs: 12, sm: 4 }} sx={{ order: { xs: 1, sm: 2 } }}>
        <Box
          sx={{
            p: 1,
          }}
        >
          {!isSmOrBigger ? (
            <>
              <Fab
                variant="extended"
                color={'secondary'}
                onClick={() => setShowTable(true)}
                sx={{ position: 'fixed', bottom: 16, right: 16 }}
              >
                <TocIcon style={{ marginRight: '10px' }} />
                Table of Contents
              </Fab>
              <Dialog open={showTable} keepMounted onClose={() => setShowTable(false)}>
                <DialogContent>
                  <TableOfContents />
                </DialogContent>
                <DialogActions>
                  <Button variant="outlined" color="secondary" onClick={() => setShowTable(false)}>
                    Close
                  </Button>
                </DialogActions>
              </Dialog>
            </>
          ) : (
            <Box style={{ maxHeight: '93vh', overflow: 'auto' }}>
              <TableOfContents />
            </Box>
          )}
        </Box>
      </Grid>
    </Grid>
  )
}
