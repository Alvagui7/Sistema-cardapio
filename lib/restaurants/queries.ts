import 'server-only'

import { eq } from 'drizzle-orm'
import { cache } from 'react'

import { db } from '@/lib/db'
import { restaurants } from '@/lib/db/schema'
import { hasPublishedMenu } from '@/menus/registry'

import { isValidSlug } from './slug'
import type { PublicRestaurant, Restaurant } from './types'

export async function listRestaurants(): Promise<Restaurant[]> {
  const rows = await db
    .select({
      id: restaurants.id,
      name: restaurants.name,
      slug: restaurants.slug,
      description: restaurants.description,
      brandColor: restaurants.brandColor,
      isActive: restaurants.isActive,
    })
    .from(restaurants)

  return rows
    .map((row) => ({ ...row, hasMenu: hasPublishedMenu(row.slug) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))
}

export const getPublicRestaurant = cache(
  async (slug: string): Promise<PublicRestaurant | null> => {
    if (!isValidSlug(slug)) return null

    const [restaurant] = await db
      .select({
        name: restaurants.name,
        slug: restaurants.slug,
        description: restaurants.description,
        brandColor: restaurants.brandColor,
        isActive: restaurants.isActive,
      })
      .from(restaurants)
      .where(eq(restaurants.slug, slug))
      .limit(1)

    return restaurant ?? null
  },
)
