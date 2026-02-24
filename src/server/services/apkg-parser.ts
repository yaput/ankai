import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import initSqlJs, { type Database } from "sql.js";
import { stripHtml, extractMediaRef } from "@/lib/utils";
import { ANKI_FIELD_SEPARATOR } from "@/lib/constants";
import type { ParsedCard } from "@/types/card";

/**
 * Pre-load the sql.js WASM binary from disk.
 * Next.js (Turbopack) virtualises module paths so sql.js's default
 * `locateFile` resolves to a non-existent `/ROOT/...` path.
 * Reading the file ourselves with an absolute path avoids this entirely.
 */
let _wasmBinary: Buffer | undefined;
function getSqlWasmBinary(): Buffer {
  if (!_wasmBinary) {
    const wasmPath = join(
      process.cwd(),
      "node_modules",
      "sql.js",
      "dist",
      "sql-wasm.wasm",
    );
    _wasmBinary = readFileSync(wasmPath);
  }
  return _wasmBinary;
}

/** Result from parsing an .apkg file */
export interface ApkgParseResult {
  cards: ParsedCard[];
  mediaFiles: Map<string, Buffer>;
  deckName: string;
}

/**
 * Parse an Anki .apkg file into structured card data and media files.
 *
 * .apkg format:
 * - ZIP archive containing:
 *   - collection.anki2 or collection.anki21 — SQLite database
 *   - media — JSON mapping { "0": "filename.mp3", "1": "image.jpg", ... }
 *   - 0, 1, 2, ... — media files with numeric names
 */
export async function parseApkgFile(
  fileBuffer: ArrayBuffer
): Promise<ApkgParseResult> {
  // 1. Unzip the .apkg archive
  const zip = await JSZip.loadAsync(fileBuffer);

  // Diagnostic: list top-level files in the ZIP
  const zipFiles = Object.keys(zip.files).slice(0, 20);
  console.log(`[apkg-parser] ZIP contains ${Object.keys(zip.files).length} entries. First 20:`, zipFiles);

  // 2. Find and load the SQLite database
  const dbFile = await findAndLoadDatabase(zip);
  if (!dbFile) {
    throw new ApkgParseError(
      `No Anki database found in .apkg file. ZIP entries: ${zipFiles.join(", ")}`
    );
  }

  // 3. Initialize sql.js with pre-loaded WASM binary (avoids Turbopack path issue)
  const wasmBuf = getSqlWasmBinary();
  const wasmBinary = wasmBuf.buffer.slice(
    wasmBuf.byteOffset,
    wasmBuf.byteOffset + wasmBuf.byteLength,
  ) as ArrayBuffer;
  const SQL = await initSqlJs({ wasmBinary });
  const db = new SQL.Database(new Uint8Array(dbFile));

  try {
    // Diagnostic: list all tables in the database
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    console.log(
      "[apkg-parser] DB tables:",
      tables.length > 0 ? tables[0].values.map((v) => v[0]) : "none",
    );

    // 4. Extract deck name
    const deckName = extractDeckName(db);
    console.log(`[apkg-parser] Deck name: "${deckName}"`);

    // 5. Parse media mapping
    const mediaMapping = await parseMediaMapping(zip);
    console.log(`[apkg-parser] Media mapping: ${mediaMapping.size} entries`);

    // 6. Extract cards from the notes table
    const cards = extractCards(db);

    // 7. Extract media file blobs
    const mediaFiles = await extractMediaFiles(zip, mediaMapping);

    return { cards, mediaFiles, deckName };
  } finally {
    db.close();
  }
}

/**
 * Find the SQLite database file in the ZIP.
 * IMPORTANT: Prefer anki21b (Anki 2.1.50+) over anki2.
 * The classic collection.anki2 in newer exports is a STUB containing only
 * a "please update Anki" message — the real data lives in collection.anki21b.
 */
async function findAndLoadDatabase(
  zip: JSZip
): Promise<ArrayBuffer | null> {
  // Priority order: anki21b first (new format), then classic formats
  const candidates = [
    "collection.anki21b",
    "collection.anki21",
    "collection.anki2",
    "data/collection.anki21b",
    "data/collection.anki21",
    "data/collection.anki2",
  ];
  for (const name of candidates) {
    const file = zip.file(name);
    if (file) {
      console.log(`[apkg-parser] Found database file: ${name}`);
      return file.async("arraybuffer");
    }
  }

  // Fallback: search for any .anki21b/.anki21/.anki2 file in the archive
  const allFiles = Object.keys(zip.files);
  const dbCandidate = allFiles.find(
    (f) => f.endsWith(".anki21b") || f.endsWith(".anki21") || f.endsWith(".anki2"),
  );
  if (dbCandidate) {
    console.log(`[apkg-parser] Found database file via search: ${dbCandidate}`);
    return zip.file(dbCandidate)!.async("arraybuffer");
  }

  return null;
}

/** Detect whether the database uses the anki21b schema (has `notetypes` table) */
function isAnki21bSchema(db: Database): boolean {
  const result = db.exec(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='notetypes'",
  );
  return result.length > 0 && result[0].values.length > 0;
}

/** Extract the deck name from the Anki database */
function extractDeckName(db: Database): string {
  // anki21b: normalised `decks` table with `name` column
  try {
    const result = db.exec(
      "SELECT name FROM decks WHERE name != '' AND name != 'Default' LIMIT 1",
    );
    if (result.length > 0 && result[0].values.length > 0) {
      return result[0].values[0][0] as string;
    }
  } catch {
    // Not anki21b format — try classic col.decks JSON
  }

  // Classic anki2: JSON blob in `col.decks`
  try {
    const result = db.exec("SELECT decks FROM col");
    if (result.length > 0 && result[0].values.length > 0) {
      const decksJson = JSON.parse(result[0].values[0][0] as string);
      const deckEntries = Object.values(decksJson) as Array<{ name: string }>;
      const nonDefault = deckEntries.find((d) => d.name !== "Default");
      return nonDefault?.name ?? "Imported Deck";
    }
  } catch {
    // Neither format worked
  }

  return "Imported Deck";
}

/** Parse the media mapping JSON from the ZIP */
async function parseMediaMapping(
  zip: JSZip
): Promise<Map<string, string>> {
  const mediaFile = zip.file("media");
  if (!mediaFile) return new Map();

  const mediaJson = await mediaFile.async("text");
  const mapping: Record<string, string> = JSON.parse(mediaJson);
  return new Map(Object.entries(mapping));
}

/**
 * Build a field-name→index mapping for a notetype from the anki21b `fields` table.
 * Returns a Map where keys are lowercased, normalised field names.
 */
function buildFieldNameMap(
  db: Database,
  notetypeId: number,
): Map<string, number> {
  const result = db.exec(
    `SELECT ord, name FROM fields WHERE ntid = ${notetypeId} ORDER BY ord ASC`,
  );
  const map = new Map<string, number>();
  if (result.length > 0) {
    for (const row of result[0].values) {
      const ord = row[0] as number;
      const name = (row[1] as string).toLowerCase().trim();
      map.set(name, ord);
    }
  }
  return map;
}

/**
 * Build a field-name→index mapping from the classic `col.models` JSON.
 */
function buildFieldNameMapClassic(
  db: Database,
): Map<number, Map<string, number>> {
  const modelMaps = new Map<number, Map<string, number>>();
  try {
    const result = db.exec("SELECT models FROM col");
    if (result.length > 0 && result[0].values.length > 0) {
      const modelsJson = JSON.parse(result[0].values[0][0] as string) as Record<
        string,
        { flds: Array<{ name: string; ord: number }> }
      >;
      for (const [id, model] of Object.entries(modelsJson)) {
        const map = new Map<string, number>();
        for (const fld of model.flds) {
          map.set(fld.name.toLowerCase().trim(), fld.ord);
        }
        modelMaps.set(Number(id), map);
      }
    }
  } catch {
    // Ignore — will fall back to positional parsing
  }
  return modelMaps;
}

/** Common name patterns for each semantic role */
const FIELD_PATTERNS: Record<string, RegExp> = {
  expression: /^(expression|word|vocab|kanji|front|japanese|term)$/,
  reading:    /^(reading|kana|hiragana|furigana|pronunciation)$/,
  meaning:    /^(meaning|english|definition|translation|back|gloss|answer)$/,
  sentence:   /^(sentence|example|sentence[\s_-]?jp|example[\s_-]?sentence)$/,
  sentenceEn: /^(sentence[\s_-]?english|sentence[\s_-]?en|example[\s_-]?translation|sentence[\s_-]?meaning)$/,
  image:      /^(image|picture|img|photo)$/,
  wordAudio:  /^(word[\s_-]?audio|audio|sound|pronunciation[\s_-]?audio)$/,
  sentenceAudio: /^(sentence[\s_-]?audio)$/,
};

/**
 * Given a field-name→index map, resolve the index for each semantic role.
 * Returns a mapping of semantic roles to field indices.
 */
function resolveFieldIndices(
  nameMap: Map<string, number>,
): Map<string, number> {
  const resolved = new Map<string, number>();
  for (const [role, pattern] of Object.entries(FIELD_PATTERNS)) {
    for (const [name, idx] of nameMap) {
      if (pattern.test(name)) {
        resolved.set(role, idx);
        break;
      }
    }
  }
  return resolved;
}

/**
 * Parse a single note's fields into a ParsedCard using a semantic field map.
 */
function parseWithFieldMap(
  fields: string[],
  tags: string[],
  index: number,
  fieldMap: Map<string, number>,
): ParsedCard | null {
  const get = (role: string): string => {
    const idx = fieldMap.get(role);
    return idx !== undefined && idx < fields.length
      ? stripHtml(fields[idx]).trim()
      : "";
  };
  const getRaw = (role: string): string => {
    const idx = fieldMap.get(role);
    return idx !== undefined && idx < fields.length ? fields[idx] : "";
  };

  const kanji = get("expression");
  if (!kanji) return null;

  return {
    kanji,
    reading: get("reading") || "",
    meaning: get("meaning") || get("reading") || kanji,
    exampleSentence: get("sentence") || null,
    exampleTranslation: get("sentenceEn") || null,
    imageFilename: extractMediaRef(getRaw("image"), "img"),
    audioFilename:
      extractMediaRef(getRaw("wordAudio"), "sound") ??
      extractMediaRef(getRaw("sentenceAudio"), "sound"),
    tags,
    sortOrder: index,
  };
}

/**
 * Extract cards from the Anki SQLite database.
 *
 * Supports both anki21b (Anki 2.1.50+) and classic anki2 schemas.
 * Uses field-name-based mapping when available, falls back to positional.
 */
function extractCards(db: Database): ParsedCard[] {
  const is21b = isAnki21bSchema(db);
  console.log(`[apkg-parser] Schema: ${is21b ? "anki21b" : "classic anki2"}`);

  // Query notes (schema is the same in both formats)
  const result = db.exec(`
    SELECT n.flds, n.tags, n.mid, n.id
    FROM notes n
    ORDER BY n.id ASC
  `);

  if (result.length === 0 || result[0].values.length === 0) {
    throw new ApkgParseError("No notes found in the Anki database");
  }

  const noteCount = result[0].values.length;

  // Diagnostic: log first note's raw structure
  const firstRow = result[0].values[0];
  const firstFields = (firstRow[0] as string).split(ANKI_FIELD_SEPARATOR);
  const firstMid = firstRow[2] as number;
  console.log(
    `[apkg-parser] ${noteCount} notes, first mid=${firstMid}, ${firstFields.length} fields`,
  );
  console.log(
    `[apkg-parser] First note fields:`,
    firstFields.map((f, i) => `[${i}]: ${f.substring(0, 80)}`),
  );

  // Build field-name maps per notetype
  const fieldMaps = new Map<number, Map<string, number>>();

  if (is21b) {
    // anki21b: read from `fields` table
    const notetypes = db.exec("SELECT id, name FROM notetypes");
    if (notetypes.length > 0) {
      for (const row of notetypes[0].values) {
        const ntId = row[0] as number;
        const ntName = row[1] as string;
        const nameMap = buildFieldNameMap(db, ntId);
        console.log(
          `[apkg-parser] Notetype ${ntId} "${ntName}": fields = [${Array.from(nameMap.entries()).map(([n, i]) => `${i}:${n}`).join(", ")}]`,
        );
        fieldMaps.set(ntId, resolveFieldIndices(nameMap));
      }
    }
  } else {
    // Classic: read from col.models JSON
    const classicMaps = buildFieldNameMapClassic(db);
    for (const [mid, nameMap] of classicMaps) {
      console.log(
        `[apkg-parser] Model ${mid}: fields = [${Array.from(nameMap.entries()).map(([n, i]) => `${i}:${n}`).join(", ")}]`,
      );
      fieldMaps.set(mid, resolveFieldIndices(nameMap));
    }
  }

  // Parse each note
  const cards: ParsedCard[] = [];
  let namedCount = 0;
  let positionalCount = 0;

  for (let i = 0; i < noteCount; i++) {
    const row = result[0].values[i];
    const fieldsRaw = row[0] as string;
    const tagsRaw = (row[1] as string) ?? "";
    const mid = row[2] as number;

    const fields = fieldsRaw.split(ANKI_FIELD_SEPARATOR);
    const tags = tagsRaw
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0);

    // Try field-name-based mapping first
    const fmap = fieldMaps.get(mid);
    if (fmap && fmap.size >= 2) {
      const card = parseWithFieldMap(fields, tags, i, fmap);
      if (card) {
        cards.push(card);
        namedCount++;
        continue;
      }
    }

    // Fallback to positional Kaishi layout
    const card = parseKaishiFields(fields, tags, i);
    if (card) {
      cards.push(card);
      positionalCount++;
      continue;
    }

    // Last resort: generic parser
    const generic = parseGenericFields(fields, tags, i);
    if (generic) {
      cards.push(generic);
      positionalCount++;
    }
  }

  console.log(
    `[apkg-parser] Extracted ${cards.length}/${noteCount} cards (named: ${namedCount}, positional: ${positionalCount})`,
  );

  return cards;
}

/** Parse fields assuming Kaishi 1.5k layout */
function parseKaishiFields(
  fields: string[],
  tags: string[],
  index: number
): ParsedCard | null {
  if (fields.length < 5) return null;

  // Try standard Kaishi layout (9 fields)
  if (fields.length >= 7) {
    return {
      kanji: stripHtml(fields[0]),
      reading: stripHtml(fields[1]),
      meaning: stripHtml(fields[4] || fields[2]),
      exampleSentence: stripHtml(fields[2]) || null,
      exampleTranslation: stripHtml(fields[3]) || null,
      imageFilename: extractMediaRef(fields[6] ?? "", "img"),
      audioFilename:
        extractMediaRef(fields[7] ?? "", "sound") ??
        extractMediaRef(fields[0] ?? "", "sound"),
      tags,
      sortOrder: index,
    };
  }

  // Fallback: minimal layout (expression, reading, meaning)
  return {
    kanji: stripHtml(fields[0]),
    reading: stripHtml(fields[1]),
    meaning: stripHtml(fields[2]),
    exampleSentence: fields[3] ? stripHtml(fields[3]) : null,
    exampleTranslation: fields[4] ? stripHtml(fields[4]) : null,
    imageFilename: null,
    audioFilename: null,
    tags,
    sortOrder: index,
  };
}

/**
 * Generic field parser — accepts any note with at least 1 non-empty field.
 * Heuristic: field[0] = front/expression, field[1] = reading/back,
 * remaining fields attempted as meaning, sentence, etc.
 * Also scans every field for [sound:...] and <img ...> references.
 */
function parseGenericFields(
  fields: string[],
  tags: string[],
  index: number,
): ParsedCard | null {
  // Must have at least one non-empty field
  const nonEmpty = fields.filter((f) => stripHtml(f).trim().length > 0);
  if (nonEmpty.length === 0) return null;

  // Scan all fields for media references
  let imageFilename: string | null = null;
  let audioFilename: string | null = null;
  for (const f of fields) {
    if (!imageFilename) imageFilename = extractMediaRef(f, "img");
    if (!audioFilename) audioFilename = extractMediaRef(f, "sound");
  }

  const get = (i: number): string => stripHtml(fields[i] ?? "").trim();

  const kanji = get(0);
  if (!kanji) return null; // first field must be non-empty

  return {
    kanji,
    reading: get(1) || "",
    meaning: get(2) || get(1) || kanji,
    exampleSentence: get(3) || null,
    exampleTranslation: get(4) || null,
    imageFilename,
    audioFilename,
    tags,
    sortOrder: index,
  };
}

/** Extract media files from the ZIP using the media mapping */
async function extractMediaFiles(
  zip: JSZip,
  mediaMapping: Map<string, string>
): Promise<Map<string, Buffer>> {
  const mediaFiles = new Map<string, Buffer>();

  for (const [numericName, originalName] of mediaMapping) {
    const file = zip.file(numericName);
    if (file) {
      const buffer = await file.async("nodebuffer");
      mediaFiles.set(originalName, buffer);
    }
  }

  return mediaFiles;
}

/** Custom error class for .apkg parsing failures */
export class ApkgParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApkgParseError";
  }
}
