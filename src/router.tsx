import { createBrowserRouter } from 'react-router'
import { PublicLayout } from '@/layouts/public-layout'
import { HomePage } from '@/pages/home-page'

export const router = createBrowserRouter([
  {
    Component: PublicLayout,
    children: [{ index: true, Component: HomePage }],
  },
])
