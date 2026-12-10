/** @file Entry point: the whole app is one page, and React Router picks Welcome (/) or Chat (/chat). */
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './styles/index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  // useTransitions off: page changes render straight away, so the view transition in App
  // (withPageTransition) captures the new page rather than the old one.
  <BrowserRouter useTransitions={false}>
    <App />
  </BrowserRouter>
)
