import { ButtonGroup, Button } from '@mui/material'

import { styled } from '@mui/material/styles'
import type { JSX } from 'react'
const PREFIX = 'CardQuantitySelector'

const classes = {
  buttonGroup: `${PREFIX}-buttonGroup`,
  buttonSelected: `${PREFIX}-buttonSelected`,
  buttonUnselected: `${PREFIX}-buttonUnselected`,
  buttonOverLimit: `${PREFIX}-buttonOverLimit`,
  button: `${PREFIX}-button`,
}

const StyledButtonGroup = styled(ButtonGroup)(({ theme }) => ({
  [`&.${classes.buttonGroup}`]: {
    margin: 1,
  },

  [`& .${classes.buttonSelected}`]: {
    backgroundColor: 'gray',
    color: 'white',
    borderColor: 'gray',
  },

  [`& .${classes.buttonUnselected}`]: {
    backgroundColor: 'white',
    color: 'gray',
  },

  [`& .${classes.buttonOverLimit}.${classes.buttonSelected}`]: {
    backgroundColor: theme.palette.warning.main,
    borderColor: theme.palette.warning.main,
  },

  [`& .${classes.button}`]: {
    height: 24,
    width: 18,
    minWidth: 18,
    padding: 3,
  },
}))

// A quantity above the limit (an older deck, or fewer owned copies) stays visible, so a
// click on a lower button can fix it
export function CardQuantitySelector(props: {
  deckLimit: number
  quantity: number
  onQuantityChange: (newQuantity: number) => void
  title?: string
}): JSX.Element {
  const quantity = props.quantity
  const choices = Array.from({ length: Math.max(props.deckLimit, quantity) + 1 }, (_, i) => i)

  return (
    <StyledButtonGroup
      size="small"
      variant="outlined"
      color="inherit"
      className={classes.buttonGroup}
      title={props.title}
    >
      {choices.map((choice) => (
        <Button
          key={choice}
          disableTouchRipple
          className={`${classes.button} ${
            quantity === choice ? classes.buttonSelected : classes.buttonUnselected
          } ${choice > props.deckLimit ? classes.buttonOverLimit : ''}`}
          onClick={() => props.onQuantityChange(choice)}
          variant="outlined"
        >
          {choice}
        </Button>
      ))}
    </StyledButtonGroup>
  )
}
