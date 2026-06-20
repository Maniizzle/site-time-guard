import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Blocked from './BlockedPage'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Blocked />
  </StrictMode>,
)
