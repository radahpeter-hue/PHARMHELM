/** An empty or invalid draft is not a basket update. Removal uses the trash control. */
export function parseBasketQuantityDraft(draft: string): number | null {
  if (!/^\d+$/.test(draft)) return null;
  const quantity = Number(draft);
  return Number.isSafeInteger(quantity) && quantity >= 1 ? quantity : null;
}
