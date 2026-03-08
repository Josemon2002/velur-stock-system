import './globals.css'

export const metadata = {
  title: 'Stock Mail Sender',
  description: 'Ayurveda Medicine Stock Mailing Application',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
