import type { ReadableAtom } from 'nanostores'
import { useEffect } from 'react'

import { startThinkingSound, stopThinkingSound } from '@/lib/thinking-sound'
import type { VoiceAckPhase } from '@/lib/voice-acknowledgement'
import { $voicePlayback } from '@/store/voice-playback'

import type { ConversationStatus } from './use-voice-conversation'

interface ThinkingSoundOptions {
  $ackPhase: ReadableAtom<VoiceAckPhase>
  enabled: boolean
  status: ConversationStatus
}

/** Ambient "thinking" sound: while the agent works (status 'thinking') no audio flows, which reads
 *  as dead air mid-conversation. Calm bubble blips fill the gap; they stop the INSTANT speech
 *  starts, the mic re-arms, or the conversation ends. Gated by voice.thinking_sound + the shared
 *  sound mute. They wait for the acknowledgement's decision and never follow a spoken one:
 *  "Checking that now." then blips would be two fillers for one wait. */
export function useVoiceThinkingSound({ $ackPhase, enabled, status }: ThinkingSoundOptions) {
  useEffect(() => {
    if (!enabled || (status !== 'thinking' && status !== 'speaking')) {
      stopThinkingSound()

      return undefined
    }

    // 'speaking' starts with the reply's first text; the blips hold until its audio does.
    const follow = () =>
      $ackPhase.get() === 'skipped' && (status === 'thinking' || $voicePlayback.get().status !== 'speaking')
        ? startThinkingSound()
        : stopThinkingSound()

    follow()
    const unsubscribePlayback = $voicePlayback.listen(follow)
    const unsubscribePhase = $ackPhase.listen(follow)

    return () => {
      unsubscribePlayback()
      unsubscribePhase()
      stopThinkingSound()
    }
  }, [$ackPhase, enabled, status])
}
