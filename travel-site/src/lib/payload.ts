import { getPayload } from 'payload'
import { cache } from 'react'
import config from '@payload-config'

/** One Payload instance per request. */
export const getPayloadClient = cache(async () => getPayload({ config: await config }))
