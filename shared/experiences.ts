// Shapes shared by the experience API and the React pages.
// Each record lives in the `experiences` table as JSON in `data`.

export interface ShayariData {
  text: string;
  author: string;
  mood: 'love' | 'sad' | 'eid' | 'dosti';
  to: string;
}

export interface EidiData {
  to: string;
  from: string;
  message: string;
  mode: 'box' | 'scratch';
}

export type WeddingEventKind = 'nikah' | 'mehndi' | 'barat' | 'walima';

export interface WeddingEvent {
  id: string;
  kind: WeddingEventKind;
  enabled: boolean;
  date: number;
  venue: string;
  mapsUrl: string;
  note: string;
}

export interface Rsvp {
  id: string;
  name: string;
  guests: number;
  message: string;
  createdAt: number;
}

export interface WeddingData {
  couple: string;
  message: string;
  dressCode: string;
  events: WeddingEvent[];
  rsvps: Rsvp[];
}

export interface WallMessage {
  id: string;
  name: string;
  anonymous: boolean;
  message: string;
  createdAt: number;
}

export interface ShukriyaData {
  recipient: string;
  from: string;
  revealAt: number;
  messages: WallMessage[];
}

export interface SantaParticipant {
  id: string;
  name: string;
  token: string;
  exclude: string[];
}

export interface SantaData {
  label: 'santa' | 'qurrah';
  budget: string;
  deadline: string;
  participants: SantaParticipant[];
  /** participantId -> participantId they must gift */
  assignments: Record<string, string>;
  drawn: boolean;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
}

export interface QuizParticipant {
  id: string;
  name: string;
  score: number;
  total: number;
  createdAt: number;
}

export interface QuizData {
  creator: string;
  title: string;
  questions: QuizQuestion[];
  participants: QuizParticipant[];
}

export interface DecisionOption {
  id: string;
  label: string;
  emoji: string;
}

export interface DecisionVote {
  device: string;
  optionId: string;
  createdAt: number;
}

export interface DecisionData {
  question: string;
  options: DecisionOption[];
  votes: DecisionVote[];
}

/** Public payloads returned by the API. */
export interface ExperienceEnvelope<T> {
  id: string;
  kind: string;
  createdAt: number;
  expiresAt: number;
  unlockAt: number | null;
  data: T;
}
