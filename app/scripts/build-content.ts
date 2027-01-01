/**
 * İçerik derleme: ../content/words/words.json → src/content/generated/words.json
 * Şema hatasında derlemeyi durdurur (çıkış kodu 1). Kaynak yoksa örnek veriyi kullanır.
 * Çalıştırma: npm run content
 */
import fs from 'node:fs';
import path from 'node:path';
import { validateWords } from '../src/content/schema';
import { validateMethods, validateQuestionBank } from '../src/content/methodsSchema';
import { validateMotivation } from '../src/lib/motivation';
import { validateLexicon } from '../src/content/lexiconSchema';

const appDir = path.resolve(__dirname, '..');
const source = path.resolve(appDir, '../content/words/words.json');
const sample = path.join(appDir, 'src/content/sample/words.json');
const outDir = path.join(appDir, 'src/content/generated');

const useSample = process.env.YDS_SAMPLE === '1' || !fs.existsSync(source);
const file = useSample ? sample : source;
const { words, errors } = validateWords(JSON.parse(fs.readFileSync(file, 'utf8')));

if (errors.length) {
  console.error(`İçerik doğrulaması başarısız (${path.relative(appDir, file)}):`);
  for (const e of errors) console.error('  ' + e);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'words.json'), JSON.stringify(words));
// Uygulama bu modülü yükler: büyük nesne sabiti yerine tek dize + JSON.parse (Hermes'te çok daha hızlı açılış).
fs.writeFileSync(
  path.join(outDir, 'words.js'),
  `module.exports = JSON.parse(${JSON.stringify(JSON.stringify(words))});\n`,
);
// H17: ses dosyaları → generated/audio/ ve anahtar → require haritası (dosya yoksa boş harita).
// Anahtarlar: kelime `id`, türe göre okunuş `id__tür`, kalıp `phrase:id`, bağlaç `linker:id`.
// Android kaynak adları küçük harf/rakam/_ olmalı; dosya adları buna göre güvenli hale getirilir.
const audioSrcDir = path.resolve(appDir, '../content/words/audio');
const audioOut = path.join(outDir, 'audio');
fs.rmSync(audioOut, { recursive: true, force: true });
const audioEntries: [string, string][] = [];
const usedNames = new Set<string>();
const addAudio = (key: string, rel: string | undefined | null) => {
  if (!rel) return;
  const f = path.join(audioSrcDir, rel);
  if (!fs.existsSync(f)) return;
  let name = 'a_' + key.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  while (usedNames.has(name)) name += '_';
  usedNames.add(name);
  fs.mkdirSync(audioOut, { recursive: true });
  fs.copyFileSync(f, path.join(audioOut, `${name}.m4a`));
  audioEntries.push([key, name]);
};
const rawWords = useSample ? [] : (JSON.parse(fs.readFileSync(source, 'utf8')) as { id: string; audio?: string; audio_by_pos?: Record<string, string> }[]);
for (const w of rawWords) {
  addAudio(w.id, w.audio);
  for (const [pos, rel] of Object.entries(w.audio_by_pos ?? {})) addAudio(`${w.id}__${pos}`, rel);
}
for (const [kind, rel] of [['phrase', 'words/phrases.json'], ['linker', 'words/linkers.json']] as const) {
  const f = path.resolve(appDir, '../content', rel);
  if (!fs.existsSync(f)) continue;
  for (const e of JSON.parse(fs.readFileSync(f, 'utf8')) as { id: string; audio?: string }[]) addAudio(`${kind}:${e.id}`, e.audio);
}
fs.writeFileSync(
  path.join(outDir, 'audio.js'),
  `module.exports = {\n${audioEntries.map(([k, n]) => `  ${JSON.stringify(k)}: require(${JSON.stringify(`./audio/${n}.m4a`)}),`).join('\n')}\n};\n`,
);
const audioMb = (audioEntries.reduce((t, [, n]) => t + fs.statSync(path.join(audioOut, `${n}.m4a`)).size, 0) / 1048576).toFixed(1);
console.log(`Ses: ${audioEntries.length} dosya (${audioMb} MB)`);
const meta = {
  source: useSample ? 'sample' : 'content/words/words.json',
  count: words.length,
  enriched: words.filter((w) => w.tr.length > 0).length,
  builtAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2));
const kb = Math.round(fs.statSync(path.join(outDir, 'words.json')).size / 1024);
console.log(`İçerik hazır: ${meta.count} kelime (${meta.enriched} Türkçeli), ${kb} KB, kaynak: ${meta.source}`);

// Soru bankası (özgün + ÖSYM) ve yöntemler: content/methods, content/questions.
const contentDir = path.resolve(appDir, '../content');
const readJson = (rel: string, fallback: unknown) => {
  const f = path.join(contentDir, rel);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback;
};
const bankRes = validateQuestionBank({
  practice: readJson('methods/practice.json', { version: 1, passages: [], questions: [] }),
  osym: readJson('questions/questions.json', []),
  osymPassages: readJson('questions/passages.json', []),
  grammarExercises: readJson('grammar/exercises.json', []),
  exams: readJson('questions/exams.json', []),
  mockPassages: readJson('methods/mock-passages.json', []),
});
const methodsRes = validateMethods(
  {
    strategies: readJson('methods/strategies.json', []),
    tactics: readJson('methods/tactics.json', []),
    plan: readJson('methods/study-plan.json', {
      exam_date: '2027-03-28',
      plan_start: '2026-12-01',
      default_new_words_per_day: 20,
      notes_tr: '',
      weeks: [],
    }),
  },
  new Set(bankRes.bank.questions.map((q) => q.id)),
);
const lexRes = validateLexicon({
  phrases: readJson('words/phrases.json', []),
  linkers: readJson('words/linkers.json', []),
  topics: readJson('grammar/topics.json', []),
});
const bankIds = new Set(bankRes.bank.questions.map((q) => q.id));
for (const t of lexRes.topics) for (const id of t.exercise_ids) if (!bankIds.has(id)) lexRes.errors.push(`${t.id}: alıştırma bulunamadı (${id})`);
const methodErrors = [...bankRes.errors, ...methodsRes.errors, ...lexRes.errors];
if (methodErrors.length) {
  console.error('Soru/yöntem içeriği doğrulaması başarısız:');
  for (const e of methodErrors.slice(0, 20)) console.error('  ' + e);
  process.exit(1);
}
const asModule = (v: unknown) => `module.exports = JSON.parse(${JSON.stringify(JSON.stringify(v))});\n`;
fs.writeFileSync(path.join(outDir, 'questions.js'), asModule(bankRes.bank));
fs.writeFileSync(path.join(outDir, 'methods.js'), asModule(methodsRes.methods));
// H18: motivasyon cümleleri (yoksa boş liste).
const motRes = validateMotivation(readJson('methods/motivation.json', []));
if (motRes.errors.length) {
  console.error(`motivation.json: ${motRes.errors.length} hata\n${motRes.errors.slice(0, 10).join('\n')}`);
  process.exit(1);
}
fs.writeFileSync(path.join(outDir, 'motivation.js'), asModule(motRes.lines));
fs.writeFileSync(path.join(outDir, 'lexicon.js'), asModule({ entries: lexRes.entries, topics: lexRes.topics }));
console.log(`Kalıp/bağlaç: ${lexRes.entries.length} kayıt; gramer: ${lexRes.topics.length} konu`);
const bySource = (s: string) => bankRes.bank.questions.filter((q) => q.source === s).length;
console.log(
  `Sorular hazır: ${bySource('original')} özgün + ${bySource('osym')} ÖSYM, ${bankRes.bank.passages.length} parça; ` +
    `${methodsRes.methods.strategies.length} strateji, ${methodsRes.methods.tactics.length} taktik, ${methodsRes.methods.plan.weeks.length} hafta`,
);

// Tasarım belirteçleri: design/tokens.ts (tasarım oturumunun dosyası) → src/theme/tokens.ts kopyası.
const designTokens = path.resolve(appDir, '../design/tokens.ts');
if (fs.existsSync(designTokens)) {
  const header = '// OTOMATİK KOPYA: design/tokens.ts — burada düzenlemeyin, `npm run content` yeniler.\n';
  fs.writeFileSync(path.join(appDir, 'src/theme/tokens.ts'), header + fs.readFileSync(designTokens, 'utf8'));
}
