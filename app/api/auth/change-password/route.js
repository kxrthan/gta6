import { NextResponse } from 'next/server'
import { requireAdmin, findAdminUser, verifyPassword, hashPassword } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const auth = requireAdmin(request)
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    }
    const payload = auth.session

    const body = await request.json()
    const { currentPassword, newPassword, newUsername } = body

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'Current password and new password are required' },
        { status: 400 }
      )
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 6 characters long' },
        { status: 400 }
      )
    }

    const user = await findAdminUser(payload.username)
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found in database' }, { status: 404 })
    }

    const isMatch = verifyPassword(currentPassword, user.password_hash)
    if (!isMatch) {
      return NextResponse.json({ success: false, error: 'Current password is incorrect' }, { status: 400 })
    }

    const newHash = hashPassword(newPassword)
    const targetUsername = newUsername && newUsername.trim() ? newUsername.trim().toLowerCase() : user.username

    const supabase = getSupabaseAdmin()
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: 'Database admin client is not configured.' },
        { status: 503 }
      )
    }

    const { error: updateErr } = await supabase
      .from('admin_users')
      .update({
        password_hash: newHash,
        username: targetUsername,
      })
      .eq('id', user.id)

    if (updateErr) {
      throw new Error(updateErr.message)
    }

    return NextResponse.json({
      success: true,
      message: 'Admin credentials updated successfully in Supabase database!',
      username: targetUsername,
    })
  } catch (error) {
    console.error('Change password error:', error)
    return NextResponse.json(
      { success: false, error: 'Database error while updating password: ' + error.message },
      { status: 500 }
    )
  }
}
