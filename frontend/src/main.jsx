import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { EventsProvider } from './context/EventsContext'
import { MeetingsProvider } from './context/MeetingsContext'
import { BadgesProvider } from './context/BadgesContext'
import { ToastProvider } from './context/ToastContext'
import { NotificationProvider } from './context/NotificationContext'
import { UnreadProvider } from './context/UnreadContext'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <NotificationProvider>
            <UnreadProvider>
              <EventsProvider>
                <MeetingsProvider>
                  <BadgesProvider>
                    <App />
                  </BadgesProvider>
                </MeetingsProvider>
              </EventsProvider>
            </UnreadProvider>
            </NotificationProvider>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
)
