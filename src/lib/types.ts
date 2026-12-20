export interface Link {
  id: string
  /** The short code or alias: the part after `#/r/`. Always lower case. */
  code: string
  /** Where it leads. Always an absolute http(s) URL. */
  url: string
  active: boolean
  createdAt: string
  clicks: number
  /** Clicks per calendar day (YYYY-MM-DD, UTC) for the last 7 days, oldest first. */
  last7: { day: string; clicks: number }[]
}
