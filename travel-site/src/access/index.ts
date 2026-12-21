import type { Access, FieldAccess } from 'payload'

type Role = 'admin' | 'editor' | 'sales'

const hasRole =
  (...roles: Role[]) =>
  (user: unknown): boolean => {
    const role = (user as { role?: Role } | null)?.role
    return Boolean(role && roles.includes(role))
  }

export const isAdmin: Access = ({ req }) => hasRole('admin')(req.user)
export const isAdminField: FieldAccess = ({ req }) => hasRole('admin')(req.user)
export const isLoggedIn: Access = ({ req }) => Boolean(req.user)
export const canEditContent: Access = ({ req }) => hasRole('admin', 'editor')(req.user)
export const canHandleInquiries: Access = ({ req }) => hasRole('admin', 'sales')(req.user)

/** Public visitors only see published documents; staff see everything. */
export const publishedOrLoggedIn: Access = ({ req }) => {
  if (req.user) return true
  return { published: { equals: true } }
}
