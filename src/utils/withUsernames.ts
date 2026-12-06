import { getUserNames } from '../gateways/storage'

const UNKNOWN_USER = 'Unknown user'

export async function withUsernames<
  PublicIdField extends string,
  Item extends Record<PublicIdField, string>,
>(items: Item[], publicIdField: PublicIdField): Promise<(Item & { username: string })[]> {
  if (items.length === 0) {
    return []
  }
  const names = await getUserNames(items.map((item) => item[publicIdField]))
  return items.map((item) => ({
    ...item,
    username: names.get(item[publicIdField]) ?? UNKNOWN_USER,
  }))
}

export async function withUsername<
  PublicIdField extends string,
  Item extends Record<PublicIdField, string>,
>(item: Item, publicIdField: PublicIdField): Promise<Item & { username: string }> {
  const [itemWithUsername] = await withUsernames([item], publicIdField)
  return itemWithUsername
}
