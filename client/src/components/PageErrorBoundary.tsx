import { Component, type ErrorInfo, type JSX, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { Box, Typography } from '@mui/material'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | undefined
}

class ErrorBoundary extends Component<Props, State> {
  state: State = { error: undefined }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('A page failed to render', error, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            Something went wrong on this page
          </Typography>
          <Typography>{this.state.error.message}</Typography>
        </Box>
      )
    }
    return this.props.children
  }
}

// Keyed by the path, so going to another page clears the error
export function PageErrorBoundary(props: Props): JSX.Element {
  const location = useLocation()
  return <ErrorBoundary key={location.pathname}>{props.children}</ErrorBoundary>
}
