export function marketplaceListingSqlClause(alias = "o"): string {
  const p = `${alias}.payload`;
  return `(
    ${p}->>'listingStatus' = 'approved'
    OR (
      ${p}->>'listingStatus' IS NULL
      AND COALESCE(${p}->>'listed', 'true') <> 'false'
    )
  )`;
}

export function propertyMarketplaceListingSqlClause(
  propertyAlias = "p",
): string {
  const payload = `${propertyAlias}.payload`;
  return `(${payload}->>'listingStatus' = 'approved' AND COALESCE((${payload}->>'archived')::boolean, false) = false)`;
}
