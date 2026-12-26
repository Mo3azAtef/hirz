import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'

type Variant = 'white' | 'color' | 'black'

const SRC: Record<Variant, string> = {
  white: '/brand/hirz-logo-white.png',
  color: '/brand/hirz-logo-color.png',
  black: '/brand/hirz-logo-black.png',
}

export function LogoMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/brand/hirz-icon.png"
      alt="شعار حِرْز"
      width={size}
      height={size}
      className={cn('shrink-0 object-contain', className)}
      priority
    />
  )
}

export function Logo({
  variant = 'white',
  href = '/workspace',
  className,
  priority = false,
}: {
  variant?: Variant
  href?: string | null
  className?: string
  priority?: boolean
}) {
  const image = (
    <Image
      src={SRC[variant]}
      alt="شعار حِرْز HIRZ"
      width={713}
      height={334}
      className={cn('h-11 w-auto object-contain', className)}
      priority={priority}
    />
  )

  if (!href) return image
  return (
    <Link href={href} aria-label="حِرْز — الصفحة الرئيسية" className="inline-flex items-center">
      {image}
    </Link>
  )
}
