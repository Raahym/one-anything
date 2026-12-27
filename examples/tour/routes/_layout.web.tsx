import { Slot } from 'one'

export default function Layout() {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>Tour</title>
      </head>
      <body style={{ margin: 0 }}><Slot /></body>
    </html>
  )
}
