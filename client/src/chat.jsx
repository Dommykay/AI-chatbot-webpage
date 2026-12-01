/** @file Entry point for the Chat page (chat.html, served at /chat). */
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App page="chat" />)
