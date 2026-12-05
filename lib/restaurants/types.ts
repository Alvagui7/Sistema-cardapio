export type Restaurant = {
  id: string
  name: string
  slug: string
  description: string | null
  brandColor: string
  isActive: boolean
}

export type PublicRestaurant = Omit<Restaurant, 'id'>
