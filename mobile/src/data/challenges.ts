import { useMemo } from 'react';
import { join, parseChallenges, type ChallengeId, type JoinedChallenge } from '@/domain/challenges';
import { useUserSetting } from './userSetting';

/** The savings challenges this user joined on this device. */
export function useChallenges() {
  const { value, loaded, save } = useUserSetting('challenges');
  const joined = useMemo(() => parseChallenges(value), [value]);
  const write = (next: JoinedChallenge[]) => {
    if (loaded) save(JSON.stringify(next));
  };

  return {
    joined,
    loaded,
    joinChallenge: (id: ChallengeId) => write(join(joined, id, new Date())),
    /** Starts the challenge again from today. */
    restart: (id: ChallengeId) => write(join(joined.filter((c) => c.id !== id), id, new Date())),
    leave: (id: ChallengeId) => write(joined.filter((c) => c.id !== id)),
    setWeeks: (weeksSaved: number[]) => write(joined.map((c) => (c.id === 'week52' ? { ...c, weeksSaved } : c))),
  };
}
