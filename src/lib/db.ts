import Dexie, { type EntityTable } from "dexie";
import type { DayKey } from "./dates";
import type { DoneMap } from "./schedule";

/** Fields every synced record carries. */
export interface SyncFields {
  id: string;
  updatedAt: number;
  deleted?: 0 | 1;
  /** 1 = changed locally and not yet pushed to the cloud */
  dirty: 0 | 1;
}

export interface Subject extends SyncFields {
  name: string;
  short: string;
  color: string;
  order: number;
}

export interface Topic extends SyncFields {
  subjectId: string;
  title: string;
  studiedOn: DayKey;
  done: DoneMap;
  /** Notula: free-form notes for the topic */
  note: string;
  createdAt: number;
}

export interface Card extends SyncFields {
  topicId: string;
  front: string;
  back: string;
  /** MCQ only: the options, the index of the correct one, and why */
  options?: string[];
  answer?: number;
  explain?: string;
  /** serialised ts-fsrs card state */
  fsrs: string;
  /** epoch ms when next due, indexed for the review queue */
  due: number;
}

export interface DailyNote extends SyncFields {
  /** id is the DayKey */
  body: string;
}

export const TABLES = ["subjects", "topics", "cards", "notes"] as const;
export type TableName = (typeof TABLES)[number];

export class MnemeDB extends Dexie {
  subjects!: EntityTable<Subject, "id">;
  topics!: EntityTable<Topic, "id">;
  cards!: EntityTable<Card, "id">;
  notes!: EntityTable<DailyNote, "id">;

  constructor() {
    super("mneme");
    this.version(1).stores({
      subjects: "id, order, dirty, updatedAt",
      topics: "id, subjectId, studiedOn, dirty, updatedAt, createdAt",
      cards: "id, topicId, due, dirty, updatedAt",
      notes: "id, dirty, updatedAt",
    });
  }
}

export const db = new MnemeDB();

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, "");

export const alive = <T extends { deleted?: 0 | 1 }>(r: T) => !r.deleted;
