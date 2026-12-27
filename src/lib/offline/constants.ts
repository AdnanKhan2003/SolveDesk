export const OFFLINE_DB_NAME = "solvedesk-offline";
export const OFFLINE_DB_VERSION = 1;

export const SYNC_TAG = "solvedesk-offline-sync";
export const QUEUE_CHANNEL = "solvedesk-offline-queue";
export const SYNC_LOCK_NAME = "solvedesk-offline-sync";

export const QUERY_CACHE_KEY = "query-cache";
export const QUERY_CACHE_BUSTER = "solvedesk-qc-v1";
export const QUERY_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const SW_SYNCED_MESSAGE = "solvedesk:offline-synced";

export const USER_CACHE_NAMES = [
  "pages",
  "pages-rsc",
  "pages-rsc-prefetch",
  "next-data",
  "apis",
  "start-url",
  "others",
  "static-data-assets",
] as const;

export const LAST_USER_ID_KEY = "last-user-id";
export const LOCAL_USER_STORAGE_KEY = "solvedesk:offline-user";
