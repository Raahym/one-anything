import { Slot } from 'one'
import '../lib/today.web.css'

export default function Layout() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="description" content="Your day, one task at a time." />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5f3ee" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f1013" />
      </head>
      <body>
        <Slot />
      </body>
    </html>
  )
}
