const delegateAffairsPositions = new Set([
  'delegate affairs',
  'usg of delegate affairs',
]);

export const canManageDelegates = (position) =>
  delegateAffairsPositions.has(String(position || '').trim().toLowerCase());
