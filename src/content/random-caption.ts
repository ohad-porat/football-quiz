export function randomPoolCaption(args: {
  hasFilter: boolean;
  filteredCount: number;
  importedCount: number;
}): string {
  if (!args.hasFilter) {
    return `Random from all ${args.importedCount} imported matches`;
  }

  if (args.filteredCount === 0) {
    return `No matches found. Random will pick from all ${args.importedCount} imported matches`;
  }

  return `Random from the ${args.filteredCount} matches shown`;
}
