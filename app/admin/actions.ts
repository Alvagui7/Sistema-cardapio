'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { endSession, requireAdmin } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { restaurants } from '@/lib/db/schema'
import { getMenuPath } from '@/lib/restaurants/links'
import { parseRestaurantForm, type RestaurantFieldErrors } from '@/lib/restaurants/validation'

export type ActionResult =
  | { ok: true }
  | { ok: false; error?: string; fieldErrors?: RestaurantFieldErrors }

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const SLUG_TAKEN: ActionResult = {
  ok: false,
  fieldErrors: { slug: 'Este link já está em uso por outro restaurante.' },
}

const NOT_FOUND: ActionResult = {
  ok: false,
  error: 'Restaurante não encontrado. Atualize a página e tente novamente.',
}

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && UUID_PATTERN.test(id)
}

function isUniqueViolation(error: unknown) {
  const candidates = [error, (error as { cause?: unknown } | null)?.cause]
  return candidates.some(
    (candidate) =>
      typeof candidate === 'object' &&
      candidate !== null &&
      (candidate as { code?: unknown }).code === '23505',
  )
}

function revalidateRestaurantPages(...slugs: string[]) {
  revalidatePath('/admin')
  for (const slug of new Set(slugs)) {
    revalidatePath(getMenuPath(slug))
  }
}

export async function createRestaurant(formData: FormData): Promise<ActionResult> {
  await requireAdmin()

  const parsed = parseRestaurantForm(formData)
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.fieldErrors }

  try {
    await db.insert(restaurants).values(parsed.data)
  } catch (error) {
    if (isUniqueViolation(error)) return SLUG_TAKEN
    throw error
  }

  revalidateRestaurantPages(parsed.data.slug)
  return { ok: true }
}

export async function updateRestaurant(id: string, formData: FormData): Promise<ActionResult> {
  await requireAdmin()
  if (!isValidId(id)) return NOT_FOUND

  const parsed = parseRestaurantForm(formData)
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.fieldErrors }

  const [current] = await db
    .select({ slug: restaurants.slug })
    .from(restaurants)
    .where(eq(restaurants.id, id))
    .limit(1)
  if (!current) return NOT_FOUND

  try {
    await db
      .update(restaurants)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(restaurants.id, id))
  } catch (error) {
    if (isUniqueViolation(error)) return SLUG_TAKEN
    throw error
  }

  revalidateRestaurantPages(current.slug, parsed.data.slug)
  return { ok: true }
}

export async function setRestaurantActive(id: string, isActive: boolean): Promise<ActionResult> {
  await requireAdmin()
  if (!isValidId(id) || typeof isActive !== 'boolean') return NOT_FOUND

  const [updated] = await db
    .update(restaurants)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(restaurants.id, id))
    .returning({ slug: restaurants.slug })
  if (!updated) return NOT_FOUND

  revalidateRestaurantPages(updated.slug)
  return { ok: true }
}

export async function deleteRestaurant(id: string): Promise<ActionResult> {
  await requireAdmin()
  if (!isValidId(id)) return NOT_FOUND

  const [deleted] = await db
    .delete(restaurants)
    .where(eq(restaurants.id, id))
    .returning({ slug: restaurants.slug })
  if (!deleted) return NOT_FOUND

  revalidateRestaurantPages(deleted.slug)
  return { ok: true }
}

export async function logout() {
  await endSession()
  redirect('/admin/login')
}
