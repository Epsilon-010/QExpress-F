import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App.tsx'

/** Renders the whole app as if the browser had opened `path`. */
export function renderApp(path: string) {
  window.history.pushState(null, '', path)
  return { user: userEvent.setup(), ...render(<App />) }
}
