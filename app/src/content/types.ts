/** Uygulamanın paketlediği inceltilmiş kelime kaydı (kaynak: content/words/words.json, §7). */
export interface SlimWord {
  id: string;
  lemma: string;
  pos: string[];
  cefr: string | null;
  tr: string[];
  def_en: string;
  example_en: string;
  example_tr: string;
  family: string[];
  synonyms: string[];
  yds: { count: number; exams: string[]; context: { exam: string; q: number; text: string } | null };
  priority: 1 | 2 | 3;
  tags: string[];
  /** Kaynak dosyadaki sıra (öncelik puanı sırası). */
  idx: number;
  /** Tür: kelime (varsayılan), kalıp, bağlaç. */
  kind?: 'word' | 'phrase' | 'linker';
  /** Kendi listesindeki göreli sıra (0–1); türleri dengeli karıştırmak için. */
  rel?: number;
  /** H15: IPA okunuşu, Türkçe okunuş, fiil halleri, düzensiz fiil (isteğe bağlı). */
  ipa?: string;
  pron_tr?: string;
  forms?: { v2?: string; v3?: string; ing?: string; s?: string };
  irregular?: boolean;
  /** Türüne göre farklı okunan kelimeler: tür → IPA / Türkçe okunuş (ör. present: noun/verb). */
  ipa_by_pos?: Record<string, string>;
  pron_tr_by_pos?: Record<string, string>;
  /** H17: insan kaydının atfı (yalnızca kind=human; ses dosyası generated/audio.js haritasında). */
  audio_src?: { author?: string; license?: string; url?: string };
  /** Eski (düzeltilmiş) id'ler; ilerleme göçü için. */
  aliases?: string[];
}

export const isBasic = (w: SlimWord) => w.tags.includes('basic');
export const isEnriched = (w: SlimWord) => w.tr.length > 0;
