/// <reference lib="webworker" />
// Worker wrapper around the pure parser in `lib/chatParse`. Keeping the parsing
// off the main thread means a 20 MB export never freezes the UI, and the export
// itself never leaves the device.

import { summarizeChat, type RecapRequest, type RecapResponse } from '../lib/chatParse';

export type { ChatParticipant, ChatStats, RecapRequest, RecapResponse } from '../lib/chatParse';

self.onmessage = (event: MessageEvent<RecapRequest>) => {
  const result: RecapResponse = summarizeChat(event.data?.text ?? '');
  (self as unknown as Worker).postMessage(result);
};
