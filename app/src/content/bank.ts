import type { MotivationLine } from '../lib/motivation';
import type { Methods, Passage, Question, QuestionBank, QuestionType, Strategy } from './methodsSchema';

let bank: QuestionBank | null = null;
let methods: Methods | null = null;
let qById: Map<string, Question> | null = null;
let pById: Map<string, Passage> | null = null;

/** Derleme anında `npm run content` ile üretilir (özgün + ÖSYM sorular, parçalar). */
export function getBank(): QuestionBank {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!bank) bank = require('./generated/questions.js') as QuestionBank;
  return bank;
}

export function getMethods(): Methods {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!methods) methods = require('./generated/methods.js') as Methods;
  return methods;
}

export function getQuestion(id: string): Question | undefined {
  if (!qById) qById = new Map(getBank().questions.map((q) => [q.id, q]));
  return qById.get(id);
}

export function getPassage(id: string | null): Passage | undefined {
  if (!id) return undefined;
  if (!pById) pById = new Map(getBank().passages.map((p) => [p.id, p]));
  return pById.get(id);
}

export function getStrategy(type: QuestionType): Strategy | undefined {
  return getMethods().strategies.find((s) => s.question_type === type);
}

let motivation: MotivationLine[] | null = null;
/** H18 motivasyon cümleleri (generated/motivation.js; derlenmemişse boş). */
export function getMotivation(): MotivationLine[] {
  if (!motivation) {
    try {
      motivation = require('./generated/motivation.js') as MotivationLine[];
    } catch {
      motivation = [];
    }
  }
  return motivation;
}
