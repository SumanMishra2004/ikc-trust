import { sanityClient } from "../client";
import type {
  ConferenceEvent,
  ConferenceEventsResult,
  PaginationCursor,
} from "@/types/conference";

/** Number of events shown per page. */
export const PAGE_SIZE = 3;

const CONFERENCE_PROJECTION = /* groq */ `{
  _id,
  title,
  venue,
  mode,
  timing,
  date,
  summary,
  description,
  images[] {
    _key,
    alt,
    caption,
    "asset": asset.asset,
    "lqip": asset.asset->metadata.lqip,
    "dimensions": asset.asset->metadata.dimensions
  },
  video {
    title,
    caption,
    "url": asset.asset->url,
    "posterUrl": poster.asset->url,
    "posterLqip": poster.asset->metadata.lqip
  },
  "abstractBookUrl": abstractBook.asset->url,
  link
}`;

/**
 * Initial query — fetch the first PAGE_SIZE + 1 documents.
 * The extra document tells us whether there are more pages.
 */
const INITIAL_QUERY = /* groq */ `
  *[
    _type == "conferenceEvent" &&
    !(_id in path("drafts.**"))
  ]
  | order(date desc, _id desc)
  [0...${PAGE_SIZE + 1}]
  ${CONFERENCE_PROJECTION}
`;

/**
 * Cursor query — fetches the next PAGE_SIZE + 1 documents after the cursor.
 * Uses compound cursor: (date < lastDate) OR (date == lastDate AND _id < lastId)
 */
const CURSOR_QUERY = /* groq */ `
  *[
    _type == "conferenceEvent" &&
    !(_id in path("drafts.**")) &&
    (
      date < $lastDate ||
      (date == $lastDate && _id < $lastId)
    )
  ]
  | order(date desc, _id desc)
  [0...${PAGE_SIZE + 1}]
  ${CONFERENCE_PROJECTION}
`;

/**
 * Fetch the initial batch of conference events (no cursor).
 */
export async function fetchInitialConferenceEvents(): Promise<ConferenceEventsResult> {
  const raw = await sanityClient.fetch<ConferenceEvent[]>(INITIAL_QUERY);
  return buildResult(raw);
}

/**
 * Fetch the next batch of conference events using a cursor.
 */
export async function fetchMoreConferenceEvents(
  cursor: PaginationCursor
): Promise<ConferenceEventsResult> {
  const raw = await sanityClient.fetch<ConferenceEvent[]>(CURSOR_QUERY, {
    lastDate: cursor.lastDate,
    lastId: cursor.lastId,
  });
  return buildResult(raw);
}

/**
 * @deprecated Use fetchInitialConferenceEvents instead.
 * Kept for backward compatibility.
 */
export async function fetchAllConferenceEvents(): Promise<{ events: ConferenceEvent[] }> {
  const result = await fetchInitialConferenceEvents();
  return { events: result.events };
}

function buildResult(raw: ConferenceEvent[]): ConferenceEventsResult {
  const hasMore = raw.length > PAGE_SIZE;
  const events = raw.slice(0, PAGE_SIZE);

  const cursor: PaginationCursor | null =
    events.length > 0
      ? {
          lastDate: events[events.length - 1].date ?? "",
          lastId: events[events.length - 1]._id,
        }
      : null;

  return { events, hasMore, cursor };
}
