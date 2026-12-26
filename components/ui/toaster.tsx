'use client'

import { Toaster as SonnerToaster } from 'sonner'

export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      dir="rtl"
      theme="dark"
      toastOptions={{
        style: {
          background: '#111931',
          border: '1px solid rgba(255,255,255,0.12)',
          color: '#eef3ff',
        },
      }}
    />
  )
}
