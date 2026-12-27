import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import Day from './routes/Day'
import NotFound from './routes/NotFound'
import TaskPage from './routes/TaskPage'
import Week from './routes/Week'
import './styles.css'

const router = createBrowserRouter([
  { path: '/', Component: Day },
  { path: '/task/:id', Component: TaskPage },
  { path: '/week', Component: Week },
  { path: '*', Component: NotFound },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
