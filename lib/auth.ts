import { cookies } from 'next/headers'

export function isAdminAuthed(): boolean {
  const cookie = cookies().get('swipedebt_admin')?.value
  return cookie === 'authenticated'
}
