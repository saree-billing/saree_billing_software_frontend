import { FullScreenLoader } from './ui/GlobalApiLoader'

export function AuthLoading({ label = 'Checking your session…' }: { label?: string }) {
  return <FullScreenLoader label={label} />
}
