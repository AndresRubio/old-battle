import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { handleAndroidBack } from './state/androidBack'
import './styles/fonts.css'
import './styles/index.css'

handleAndroidBack()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
