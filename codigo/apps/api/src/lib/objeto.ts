/** Cópia do objeto sem as chaves indicadas (para não expor campos ao cliente). */
export function omitir<T extends object, K extends keyof T | string>(obj: T, ...chaves: K[]): Omit<T, K & keyof T> {
  const copia = { ...obj } as Record<string, unknown>
  for (const c of chaves) delete copia[c as string]
  return copia as Omit<T, K & keyof T>
}
