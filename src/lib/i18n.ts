import { createContext, useContext } from 'react'
import type { RuleError } from './rules.ts'

const en = {
  locale: 'en',
  frame: { project: '15 / Linkly', back: 'Portfolio', demo: 'Demo', language: 'Language' },
  title: 'Linkly',
  tagline: 'Make short links, choose your own alias and see how many times each one was followed.',
  theme: { label: 'Theme', light: 'Light', dark: 'Dark', system: 'System' },
  mode: {
    local: 'Local mode: your links are saved in this browser only, so they work only here, and clicks count only visits made from this same browser.',
    supabase: 'Live mode: your links are saved in a private anonymous workspace, and anyone can follow them. Clearing this browser\'s data loses access to the panel.',
  },
  loading: 'Loading…',
  loadFailed: 'Could not load your links.',
  actionFailed: 'That did not work. Try again.',
  retry: 'Try again',
  storageFailed: 'This browser refused to save your links. They will be lost when you close the tab.',
  cancel: 'Cancel',
  save: 'Save',
  delete: 'Delete',
  create: {
    title: 'New link',
    url: 'Long address',
    urlHint: 'Starts with https:// or http://',
    alias: 'Custom alias (optional)',
    aliasHint: '3 to 32 letters, numbers, dashes or underscores. Leave it empty to get a random code.',
    submit: 'Shorten',
    limit: 'You have reached the limit of 20 links. Delete one to create another.',
  },
  list: {
    title: 'Your links',
    empty: 'No links yet. Shorten your first one above, or add a few examples.',
    examples: 'Add example links',
    examplesNote: 'The examples point to example.com and example.org. They are only to show how the panel works.',
    summary: (links: number, clicks: number) => `${links === 1 ? '1 link' : `${links} links`} · ${clicks === 1 ? '1 click' : `${clicks} clicks`}`,
  },
  link: {
    short: 'Short link',
    goesTo: 'Goes to',
    copy: 'Copy',
    copyLabel: (code: string) => `Copy the short link ${code}`,
    copied: 'Copied',
    copyFailed: 'Your browser blocked copying. Select the link and copy it by hand.',
    active: 'Active',
    off: 'Off',
    turnOff: 'Turn off',
    turnOn: 'Turn on',
    turnOffLabel: (code: string) => `Turn off ${code}`,
    turnOnLabel: (code: string) => `Turn on ${code}`,
    edit: 'Change address',
    editLabel: (code: string) => `Change the address of ${code}`,
    deleteLabel: (code: string) => `Delete ${code}`,
    clicks: (n: number) => (n === 1 ? '1 click' : `${n} clicks`),
    last7: 'Last 7 days',
    dayClicks: (day: string, n: number) => `${day}: ${n === 1 ? '1 click' : `${n} clicks`}`,
    offNote: 'Switched off: it leads nowhere and does not count clicks.',
  },
  editDialog: { title: 'Change the address', url: 'New long address', note: 'The short link stays the same.' },
  deleteDialog: { title: 'Delete this link?', body: (code: string) => `The short link “${code}” and its click counts will be deleted. Anyone who follows it afterwards will see that it does not exist.` },
  redirect: {
    working: 'Looking for the link…',
    going: (host: string) => `Taking you to ${host}…`,
    manual: 'If nothing happens, open it here',
    notFound: 'This link does not exist or has been switched off.',
    error: 'The link could not be checked right now. Try again in a moment.',
    home: 'Open the Linkly panel',
    notice: 'You followed a short link made with Linkly, a portfolio demo. You are being sent to the address its owner chose.',
  },
  errors: {
    urlEmpty: 'Enter the address you want to shorten.',
    urlInvalid: 'That is not a valid address. Include https:// at the start, with no spaces.',
    urlScheme: 'Only http:// and https:// addresses can be shortened.',
    urlCredentials: 'Addresses with a user name or password are not accepted.',
    urlTooLong: 'The address is longer than 2048 characters.',
    urlSelf: 'That address points back to this site. A link to itself would loop.',
    aliasInvalid: 'The alias can only use letters, numbers, dashes and underscores, and cannot start with a dash or underscore.',
    aliasLength: 'The alias must be between 3 and 32 characters.',
    aliasReserved: 'That alias is reserved. Choose another one.',
    aliasTaken: 'That alias is already taken. Choose another one.',
    limit: 'You have reached the limit of 20 links.',
    notFound: 'That link no longer exists.',
  } satisfies Record<RuleError | 'aliasTaken' | 'limit' | 'notFound', string>,
}

type Widen<T> = T extends string ? string : T extends (...a: infer A) => infer R ? (...a: A) => Widen<R> : { [K in keyof T]: Widen<T[K]> }
export type Messages = Widen<typeof en>

const es: Messages = {
  locale: 'es',
  frame: { project: '15 / Linkly', back: 'Portafolio', demo: 'Demo', language: 'Idioma' },
  title: 'Linkly',
  tagline: 'Crea enlaces cortos, elige tu propio alias y mira cuántas veces se abrió cada uno.',
  theme: { label: 'Tema', light: 'Claro', dark: 'Oscuro', system: 'Sistema' },
  mode: {
    local: 'Modo local: tus enlaces se guardan solo en este navegador, así que funcionan solo aquí, y los clics cuentan únicamente las visitas hechas desde este mismo navegador.',
    supabase: 'Modo en vivo: tus enlaces se guardan en un espacio anónimo privado y cualquiera puede abrirlos. Si borras los datos de este navegador, pierdes el acceso al panel.',
  },
  loading: 'Cargando…',
  loadFailed: 'No se pudieron cargar tus enlaces.',
  actionFailed: 'Eso no funcionó. Inténtalo de nuevo.',
  retry: 'Reintentar',
  storageFailed: 'Este navegador no quiso guardar tus enlaces. Se perderán al cerrar la pestaña.',
  cancel: 'Cancelar',
  save: 'Guardar',
  delete: 'Eliminar',
  create: {
    title: 'Nuevo enlace',
    url: 'Dirección larga',
    urlHint: 'Empieza con https:// o http://',
    alias: 'Alias personalizado (opcional)',
    aliasHint: 'De 3 a 32 letras, números, guiones o guiones bajos. Déjalo vacío para recibir un código al azar.',
    submit: 'Acortar',
    limit: 'Llegaste al límite de 20 enlaces. Elimina uno para crear otro.',
  },
  list: {
    title: 'Tus enlaces',
    empty: 'Aún no hay enlaces. Acorta el primero arriba o agrega unos ejemplos.',
    examples: 'Agregar enlaces de ejemplo',
    examplesNote: 'Los ejemplos apuntan a example.com y example.org. Solo sirven para mostrar cómo funciona el panel.',
    summary: (links, clicks) => `${links === 1 ? '1 enlace' : `${links} enlaces`} · ${clicks === 1 ? '1 clic' : `${clicks} clics`}`,
  },
  link: {
    short: 'Enlace corto',
    goesTo: 'Lleva a',
    copy: 'Copiar',
    copyLabel: (code) => `Copiar el enlace corto ${code}`,
    copied: 'Copiado',
    copyFailed: 'Tu navegador bloqueó la copia. Selecciona el enlace y cópialo a mano.',
    active: 'Activo',
    off: 'Apagado',
    turnOff: 'Apagar',
    turnOn: 'Encender',
    turnOffLabel: (code) => `Apagar ${code}`,
    turnOnLabel: (code) => `Encender ${code}`,
    edit: 'Cambiar dirección',
    editLabel: (code) => `Cambiar la dirección de ${code}`,
    deleteLabel: (code) => `Eliminar ${code}`,
    clicks: (n) => (n === 1 ? '1 clic' : `${n} clics`),
    last7: 'Últimos 7 días',
    dayClicks: (day, n) => `${day}: ${n === 1 ? '1 clic' : `${n} clics`}`,
    offNote: 'Apagado: no lleva a ningún lado y no cuenta clics.',
  },
  editDialog: { title: 'Cambiar la dirección', url: 'Nueva dirección larga', note: 'El enlace corto sigue siendo el mismo.' },
  deleteDialog: { title: '¿Eliminar este enlace?', body: (code) => `El enlace corto «${code}» y sus conteos de clics se eliminarán. Quien lo abra después verá que no existe.` },
  redirect: {
    working: 'Buscando el enlace…',
    going: (host) => `Llevándote a ${host}…`,
    manual: 'Si no pasa nada, ábrelo aquí',
    notFound: 'Este enlace no existe o fue apagado.',
    error: 'No se pudo comprobar el enlace ahora. Inténtalo en un momento.',
    home: 'Abrir el panel de Linkly',
    notice: 'Abriste un enlace corto hecho con Linkly, una demo de portafolio. Te llevamos a la dirección que eligió su dueño.',
  },
  errors: {
    urlEmpty: 'Escribe la dirección que quieres acortar.',
    urlInvalid: 'No es una dirección válida. Incluye https:// al inicio, sin espacios.',
    urlScheme: 'Solo se pueden acortar direcciones http:// y https://.',
    urlCredentials: 'No se aceptan direcciones con usuario o contraseña.',
    urlTooLong: 'La dirección supera los 2048 caracteres.',
    urlSelf: 'Esa dirección apunta de vuelta a este sitio. Un enlace a sí mismo daría vueltas sin fin.',
    aliasInvalid: 'El alias solo puede usar letras, números, guiones y guiones bajos, y no puede empezar con guion ni guion bajo.',
    aliasLength: 'El alias debe tener entre 3 y 32 caracteres.',
    aliasReserved: 'Ese alias está reservado. Elige otro.',
    aliasTaken: 'Ese alias ya está en uso. Elige otro.',
    limit: 'Llegaste al límite de 20 enlaces.',
    notFound: 'Ese enlace ya no existe.',
  },
}

export const messages = { en, es } satisfies Record<'en' | 'es', Messages>
export type Lang = keyof typeof messages

export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('linkly.lang')
    if (saved === 'en' || saved === 'es') return saved
  } catch {
    // Storage unavailable: fall back to the browser language.
  }
  return navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en'
}

export const I18nContext = createContext<{ lang: Lang; m: Messages; setLang: (lang: Lang) => void }>({ lang: 'en', m: en, setLang: () => {} })
export const useI18n = () => useContext(I18nContext)
