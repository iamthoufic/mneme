// Shapes shared by the app and the MCP server.
import type { DoneMap } from "../lib/schedule";

export interface SnapSubject {
  id: string;
  name: string;
  short: string;
}
export interface SnapTopic {
  id: string;
  subjectId: string;
  title: string;
  studiedOn: string;
  done: DoneMap;
  note: string;
}
export interface SnapCard {
  id: string;
  topicId: string;
  front: string;
  back: string;
  options?: string[];
  answer?: number;
  explain?: string;
}
export type OpCard = Omit<SnapCard, "topicId">;

/** What the app shares with the connector: the study data an assistant needs, nothing else. */
export interface Snapshot {
  v: 1;
  tz: string;
  updatedAt: number;
  subjects: SnapSubject[];
  topics: SnapTopic[];
  cards: SnapCard[];
}

/** Changes an assistant made. The app applies them the next time it is open. */
export type Op =
  | { id: string; at: number; type: "add_cards"; topicId: string; cards: OpCard[] }
  | { id: string; at: number; type: "add_topics"; subjectId: string; studiedOn: string; topics: { id: string; title: string }[] }
  | { id: string; at: number; type: "set_note"; topicId: string; note: string }
  | { id: string; at: number; type: "mark_revised"; topicId: string; stages: number[]; on: string };

export interface Vault {
  snapshot: Snapshot | null;
  ops: Op[];
}
