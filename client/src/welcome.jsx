/** @file Entry point for the Welcome page (index.html, served at /). */
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App page="welcome" />)
