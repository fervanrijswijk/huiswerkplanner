import '@fontsource-variable/nunito'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './ui/App'
import { IndexedDbRepository } from './storage/indexedDbRepository'

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App repo={new IndexedDbRepository()} />
  </StrictMode>,
)
