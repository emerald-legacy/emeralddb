import { DecklistViewModel, Format } from '@5rdb/api'
import {
  Box,
  Button,
  FormControlLabel,
  Grid,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Switch,
  Typography,
} from '@mui/material'
import { useState, type JSX, type ReactNode } from 'react'
import { useUiStore } from '../../providers/UiStoreProvider'
import { allowsCardType } from '../../utils/formatRules'
import { clans } from '../../utils/enums'
import { CardLink } from '../card/CardLink'
import { JigokuImportButton } from './JigokuImportButton'
import { EmeraldDBImportButton } from './EmeraldDBImportButton'
import { CardFactionIcon } from '../card/CardFactionIcon'
import { FormatWithInfo } from '../format/FormatWithInfo'
import type { CardPool } from '../../hooks/useCardPool'

function PoolSwitch(props: { pool: CardPool }): JSX.Element | null {
  if (!props.pool.available) {
    return null
  }
  return (
    <FormControlLabel
      control={
        <Switch
          checked={props.pool.onlyCollection}
          onChange={(event) => props.pool.setOnlyCollection(event.target.checked)}
        />
      }
      label="Only my collection"
    />
  )
}

function StartChoice(props: {
  title: string
  text: string
  choices: number
  children: ReactNode
}): JSX.Element {
  return (
    <Grid size={{ xs: 12, sm: 12 / props.choices }}>
      <Paper variant="outlined" sx={{ p: 2, height: '100%', boxSizing: 'border-box' }}>
        <Stack spacing={2} sx={{ height: '100%', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="h6">{props.title}</Typography>
            <Typography color="text.secondary">{props.text}</Typography>
          </Box>
          {props.children}
        </Stack>
      </Paper>
    </Grid>
  )
}

export function DeckBuilderWizard(props: {
  pool: CardPool
  onComplete: (
    format: string,
    primaryClan: string,
    strongholdAndRole: Record<string, number>
  ) => void
  onImport: (decklist: DecklistViewModel) => void
}): JSX.Element {
  const { cards, relevantFormats } = useUiStore()

  const [step, setStep] = useState(-1)
  const [format, setFormat] = useState('')
  const [primaryClan, setPrimaryClan] = useState('')
  const [stronghold, setStronghold] = useState('')
  const [role, setRole] = useState('')
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null)

  const chosenFormat = format && relevantFormats.find((f) => f.id === format)
  const strongholds = cards
    .filter((c) => c.faction === primaryClan && c.type === 'stronghold')
    .filter((c) => props.pool.inPool(c.id))
    .filter((c) => {
      if (!chosenFormat) {
        return true
      }
      if (!chosenFormat.legal_packs || chosenFormat.legal_packs.length === 0) {
        return true
      }
      return chosenFormat.legal_packs.some((packId) => c.versions.some((v) => v.pack_id === packId))
    })
  const roles = cards.filter(
    (c) => c.type === 'role' && !c.text?.includes('Draft format only.') && props.pool.inPool(c.id)
  )

  // A choice that the collection switch hid doesn't count
  const chosenStronghold = strongholds.some((c) => c.id === stronghold) ? stronghold : ''
  const chosenRole = roles.some((c) => c.id === role) ? role : ''

  const host = window.location.host
  const isProduction = !host.includes('localhost') && !host.includes('beta-')

  const isButtonDisabled = () => {
    if (
      (step === 0 && format === '') ||
      (step === 1 && primaryClan === '') ||
      (step === 2 && chosenStronghold === '') ||
      (step === 3 && chosenRole === '')
    ) {
      return true
    }
    return false
  }
  const hasStrongholdAndRole = allowsCardType(
    relevantFormats.find((f) => f.id === format),
    'stronghold'
  )
  const lastStep = hasStrongholdAndRole ? 3 : 1

  const completeWizard = () => {
    const strongholdAndRole: Record<string, number> = {}
    if (chosenStronghold !== '') {
      strongholdAndRole[chosenStronghold] = 1
    }
    if (chosenRole !== '') {
      strongholdAndRole[chosenRole] = 1
    }
    props.onComplete(format, primaryClan, strongholdAndRole)
  }

  const handleBack = () => {
    const newStep = step - 1
    setStep(newStep)

    // Clear the selection from the step we're leaving
    if (step === 0) {
      setFormat('')
    } else if (step === 1) {
      setPrimaryClan('')
    } else if (step === 2) {
      setStronghold('')
    } else if (step === 3) {
      setRole('')
    }
  }

  const choiceCount = isProduction ? 2 : 3

  function sortFormats(a: Format, b: Format): number {
    return a.position - b.position || a.id.localeCompare(b.id)
  }

  return (
    <Stack spacing={2} sx={{ justifyContent: 'center', alignItems: 'center' }}>
      <Box hidden={step > -1} sx={{ width: '100%', maxWidth: 960 }}>
        <Typography variant="h4" align="center" sx={{ mb: 2 }}>
          Create New Deck
        </Typography>
        <Grid container spacing={2}>
          <StartChoice
            title="Start From Scratch"
            text="Pick a format, clan, stronghold and role, then add cards."
            choices={choiceCount}
          >
            <Button fullWidth variant="contained" color="secondary" onClick={() => setStep(0)}>
              Start From Scratch
            </Button>
          </StartChoice>
          <StartChoice
            title="Import From Jigoku"
            text="Paste a deck that you exported from Jigoku."
            choices={choiceCount}
          >
            <JigokuImportButton
              onImport={(decklist: DecklistViewModel) => props.onImport(decklist)}
            />
          </StartChoice>
          {!isProduction && (
            <StartChoice
              title="Import From EmeraldDB"
              text="Copy a deck from emeralddb.org by its link."
              choices={choiceCount}
            >
              <EmeraldDBImportButton
                onImport={(decklist: DecklistViewModel) => props.onImport(decklist)}
              />
            </StartChoice>
          )}
        </Grid>
      </Box>
      <Box hidden={step < 0} sx={{ width: '100%' }}>
        <Typography variant="h4" align="center" sx={{ mb: 2 }}>
          Create New Deck
        </Typography>
        {step === 0 && (
          <Stack sx={{ alignItems: 'center' }}>
            <Typography variant="h6" align="center">
              Choose Format
            </Typography>
            <RadioGroup
              value={format}
              onChange={(e) => setFormat((e.target as HTMLInputElement).value)}
            >
              {relevantFormats.sort(sortFormats).map((format) => (
                <FormControlLabel
                  key={format.id}
                  value={format.id}
                  control={<Radio />}
                  label={
                    <div onClick={() => setFormat(format.id)} style={{ cursor: 'pointer' }}>
                      <FormatWithInfo format={format} />
                    </div>
                  }
                  onClick={() => setFormat(format.id)}
                />
              ))}
            </RadioGroup>
          </Stack>
        )}
        {step === 1 && (
          <Stack sx={{ alignItems: 'center' }}>
            <Typography variant="h6" align="center">
              Choose Clan
            </Typography>
            <RadioGroup
              value={primaryClan}
              onChange={(e) => setPrimaryClan((e.target as HTMLInputElement).value)}
            >
              {clans.map((clan) => (
                <FormControlLabel
                  key={clan.id}
                  value={clan.id}
                  control={<Radio />}
                  label={
                    <span
                      onClick={() => setPrimaryClan(clan.id)}
                      style={{ fontSize: 18, cursor: 'pointer' }}
                    >
                      <CardFactionIcon faction={clan.id} colored /> {clan.name}
                    </span>
                  }
                  onClick={() => setPrimaryClan(clan.id)}
                />
              ))}
            </RadioGroup>
          </Stack>
        )}
        {step === 2 && (
          <Stack sx={{ alignItems: 'center' }}>
            <Typography variant="h6" align="center">
              Choose Stronghold
            </Typography>
            <PoolSwitch pool={props.pool} />
            {strongholds.length === 0 && props.pool.onlyCollection && (
              <Stack sx={{ alignItems: 'center', gap: 1, my: 2 }}>
                <Typography>
                  Your collection has no stronghold of this clan for this format.
                </Typography>
                <Button
                  variant="outlined"
                  color="secondary"
                  onClick={() => props.pool.setOnlyCollection(false)}
                >
                  Use All Cards
                </Button>
              </Stack>
            )}
            <RadioGroup
              value={chosenStronghold}
              onChange={(e) => setStronghold((e.target as HTMLInputElement).value)}
              onMouseLeave={() => setHoveredCardId(null)}
            >
              {strongholds.map((thisStronghold) => (
                <FormControlLabel
                  key={thisStronghold.id}
                  value={thisStronghold.id}
                  control={<Radio />}
                  label={
                    <div
                      onMouseEnter={() => setHoveredCardId(thisStronghold.id)}
                      onMouseLeave={() => setHoveredCardId(null)}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setStronghold(thisStronghold.id)
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <CardLink
                        cardId={thisStronghold.id}
                        format={format}
                        notClickable
                        sameTab
                        hoveredCardId={hoveredCardId}
                      />
                    </div>
                  }
                  onClick={() => setStronghold(thisStronghold.id)}
                />
              ))}
            </RadioGroup>
          </Stack>
        )}
        {step === 3 && (
          <Stack sx={{ alignItems: 'center' }}>
            <Typography variant="h6" align="center">
              Choose Role
            </Typography>
            <PoolSwitch pool={props.pool} />
            <Grid
              container
              spacing={{ xs: 0, sm: 2 }}
              onMouseLeave={() => setHoveredCardId(null)}
              sx={{
                justifyContent: { xs: 'center', sm: 'flex-start' },
              }}
            >
              <Grid
                size={{ xs: 12, sm: 6 }}
                sx={{
                  display: 'flex',
                  justifyContent: { xs: 'center', sm: 'flex-start' },
                }}
              >
                <RadioGroup
                  value={chosenRole}
                  onChange={(e) => setRole((e.target as HTMLInputElement).value)}
                  sx={{ width: 320 }}
                >
                  {roles.slice(0, 10).map((thisRole) => (
                    <FormControlLabel
                      key={thisRole.id}
                      value={thisRole.id}
                      control={<Radio />}
                      sx={{
                        marginBottom: 1,
                        marginLeft: 0,
                        marginRight: 0,
                        '& .MuiFormControlLabel-label': { paddingLeft: 0 },
                      }}
                      label={
                        <div
                          onMouseEnter={() => setHoveredCardId(thisRole.id)}
                          onMouseLeave={() => setHoveredCardId(null)}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            setRole(thisRole.id)
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <CardLink
                            cardId={thisRole.id}
                            format={format}
                            notClickable
                            sameTab
                            hoveredCardId={hoveredCardId}
                          />
                        </div>
                      }
                      onClick={() => setRole(thisRole.id)}
                    />
                  ))}
                </RadioGroup>
              </Grid>
              <Grid
                size={{ xs: 12, sm: 6 }}
                sx={{
                  display: 'flex',
                  justifyContent: { xs: 'center', sm: 'flex-start' },
                }}
              >
                <RadioGroup
                  value={chosenRole}
                  onChange={(e) => setRole((e.target as HTMLInputElement).value)}
                  sx={{ width: 320 }}
                >
                  {roles.slice(10).map((thisRole) => (
                    <FormControlLabel
                      key={thisRole.id}
                      value={thisRole.id}
                      control={<Radio />}
                      sx={{
                        marginBottom: 1,
                        marginLeft: 0,
                        marginRight: 0,
                        '& .MuiFormControlLabel-label': { paddingLeft: 0 },
                      }}
                      label={
                        <div
                          onMouseEnter={() => setHoveredCardId(thisRole.id)}
                          onMouseLeave={() => setHoveredCardId(null)}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            setRole(thisRole.id)
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <CardLink
                            cardId={thisRole.id}
                            format={format}
                            notClickable
                            sameTab
                            hoveredCardId={hoveredCardId}
                          />
                        </div>
                      }
                      onClick={() => setRole(thisRole.id)}
                    />
                  ))}
                </RadioGroup>
              </Grid>
            </Grid>
          </Stack>
        )}
      </Box>
      {step >= 0 && (
        <Stack direction="row" sx={{ width: '100%', justifyContent: 'center' }}>
          <Stepper connector={null} sx={{ gap: 1 }}>
            <Step completed={format !== ''}>
              <StepLabel>Format</StepLabel>
            </Step>
            <Step completed={primaryClan !== ''}>
              <StepLabel>Clan</StepLabel>
            </Step>
            {lastStep > 1 && (
              <Step completed={stronghold !== ''}>
                <StepLabel>Stronghold</StepLabel>
              </Step>
            )}
            {lastStep > 1 && (
              <Step completed={role !== ''}>
                <StepLabel>Role</StepLabel>
              </Step>
            )}
          </Stepper>
        </Stack>
      )}
      <Box hidden={step < 0} sx={{ width: { xs: '100%', md: 'calc((100% - 16px) / 2)' } }}>
        <Stack direction="row" spacing={2} sx={{ justifyContent: 'center' }}>
          {step >= 0 && (
            <Button variant="contained" onClick={handleBack}>
              Back
            </Button>
          )}
          {step < lastStep && (
            <Button
              variant="contained"
              color="secondary"
              onClick={() => setStep(step + 1)}
              disabled={isButtonDisabled()}
            >
              Next
            </Button>
          )}
          {step === lastStep && (
            <Button
              variant="contained"
              color="secondary"
              onClick={() => completeWizard()}
              disabled={isButtonDisabled()}
            >
              Finish
            </Button>
          )}
        </Stack>
      </Box>
    </Stack>
  )
}
