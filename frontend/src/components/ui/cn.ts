/**
 * Junta classes condicionais sem depender de bibliotecas externas.
 * Uso: cn('px-2', isActive && 'bg-sage-fill', className)
 */
export type ClassValue = string | false | null | undefined;

export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}

