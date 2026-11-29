import type { SizeCategory } from './sizes'

// Las 4 primeras son las razas más comunes del local, en orden de frecuencia.
export const BREEDS: string[] = [
  'Poodle',
  'Yorkshire Terrier',
  'Shih Tzu',
  'Maltés',
  // Resto, alfabético
  'Beagle',
  'Boxer',
  'Bulldog Francés',
  'Chihuahua',
  'Cocker Spaniel',
  'Doberman',
  'Golden Retriever',
  'Gran Danés',
  'Gran Pirineo',
  'Husky Siberiano',
  'Labrador',
  'Pastor Alemán',
  'Pug',
  'Rottweiler',
  'Salchicha (Dachshund)',
  'San Bernardo',
  'Schnauzer',
  'Mestizo / Sin raza definida',
]

export const OTHER_BREED_OPTION = 'Otra'

/**
 * Tamaño típico por raza. Al elegir la raza se sugiere este tamaño
 * automáticamente (el staff igual puede cambiarlo). Solo se incluyen razas
 * con un tamaño claro; las variables (Poodle, Schnauzer, Mestizo…) se omiten.
 */
export const BREED_SIZE: Record<string, SizeCategory> = {
  // Pequeñas (0 – 21 kg)
  'Yorkshire Terrier': 'pequena',
  'Shih Tzu': 'pequena',
  'Maltés': 'pequena',
  'Chihuahua': 'pequena',
  'Pug': 'pequena',
  'Salchicha (Dachshund)': 'pequena',
  // Medianas (22 – 34 kg)
  'Beagle': 'mediana',
  'Bulldog Francés': 'mediana',
  'Cocker Spaniel': 'mediana',
  // Grandes (35 – 48 kg)
  'Boxer': 'grande',
  'Doberman': 'grande',
  'Golden Retriever': 'grande',
  'Husky Siberiano': 'grande',
  'Labrador': 'grande',
  'Pastor Alemán': 'grande',
  'Rottweiler': 'grande',
  // Extra grandes (49+ kg)
  'Gran Danés': 'extra_grande',
  'Gran Pirineo': 'extra_grande',
  'San Bernardo': 'extra_grande',
}

/** Tamaño sugerido para una raza, o null si no hay uno claro. */
export function sizeForBreed(breed: string): SizeCategory | null {
  return BREED_SIZE[breed] ?? null
}
