/** In-memory matching and repeat gating for time-traveling stream rules. */

export type TtsrSource = 'text' | 'thinking';
export type TtsrRepeatMode = 'once' | 'every' | `every_${number}`;

export interface TtsrRuleOptions {
  regexPattern: string | RegExp;
  regexFlags?: string;
  scope: TtsrSource[];
  globs?: string[];
  repeatMode?: TtsrRepeatMode;
  repeatGap?: number;
  maxBufferBytes?: number;
}

export interface TtsrRule {
  name: string;
  regexPattern: RegExp;
  scope: TtsrSource[];
  globs: string[];
  repeatMode: 'once' | 'every';
  repeatGap: number;
  maxBufferBytes: number;
}

export interface BufferState {
  text: string;
  size: number;
  lastDeltaAt: number;
}

export interface TtsrManagerOptions {
  maxBufferBytes?: number;
  maxTotalBytes?: number;
}

interface RegisteredRule extends TtsrRule {
  compiledGlobs: RegExp[];
}

const DEFAULT_BUFFER_BYTES = 8_000;
const DEFAULT_TOTAL_BYTES = 128_000;

export class TtsrManager {
  private readonly rules = new Map<string, RegisteredRule>();
  private readonly buffers = new Map<string, BufferState>();
  private readonly injectionRecords = new Map<string, number>();
  private readonly maxBufferBytes: number;
  private readonly maxTotalBytes: number;
  private clock = 0;
  private bufferBytes = 0;
  private turn = 0;

  constructor(options: TtsrManagerOptions = {}) {
    this.maxBufferBytes = positiveLimit(options.maxBufferBytes, DEFAULT_BUFFER_BYTES);
    this.maxTotalBytes = positiveLimit(options.maxTotalBytes, DEFAULT_TOTAL_BYTES);
  }

  registerRule(name: string, options: TtsrRuleOptions): void {
    if (!name.trim()) throw new Error('Rule name cannot be empty');
    if (options.scope.length === 0) throw new Error(`Rule ${name} needs a scope`);
    const repeat = parseRepeat(options.repeatMode, options.repeatGap);
    const globs = [...(options.globs ?? [])];
    this.rules.set(name, {
      name,
      regexPattern: compileRegex(options.regexPattern, options.regexFlags),
      scope: [...options.scope],
      globs,
      repeatMode: repeat.mode,
      repeatGap: repeat.gap,
      maxBufferBytes: positiveLimit(options.maxBufferBytes, this.maxBufferBytes),
      compiledGlobs: globs.map(compileGlob),
    });
  }

  getRules(): TtsrRule[] {
    return [...this.rules.values()].map(({ compiledGlobs: _unused, ...rule }) => rule);
  }

  hasRule(name: string): boolean {
    return this.rules.has(name);
  }

  checkDelta(delta: string, source: TtsrSource, filePaths?: string[]): string[] {
    const buffer = this.appendDelta(delta, source);
    const matches: string[] = [];
    for (const rule of this.rules.values()) {
      if (!this.canTrigger(rule.name) || !rule.scope.includes(source)) continue;
      if (!matchesFilePaths(rule, filePaths)) continue;
      const matchText = trimUtf8Tail(buffer.text, rule.maxBufferBytes);
      rule.regexPattern.lastIndex = 0;
      if (rule.regexPattern.test(matchText)) matches.push(rule.name);
    }
    return matches;
  }

  markInjected(ruleNames: string[]): void {
    for (const name of ruleNames) {
      if (this.rules.has(name)) this.injectionRecords.set(name, this.turn);
    }
  }

  canTrigger(ruleName: string): boolean {
    const rule = this.rules.get(ruleName);
    const lastTurn = this.injectionRecords.get(ruleName);
    if (!rule || lastTurn === undefined) return rule !== undefined;
    if (rule.repeatMode === 'once') return false;
    return this.turn - lastTurn >= rule.repeatGap;
  }

  resetBuffer(turnIndex?: number): void {
    this.buffers.clear();
    this.bufferBytes = 0;
    if (turnIndex !== undefined) this.turn = turnIndex;
  }

  startTurn(): void {
    this.turn += 1;
    this.resetBuffer();
  }

  buildInjectionText(ruleNames: string[]): string {
    return ['RULE INJECTION:', ...ruleNames.map((name) => `- ${name}`)].join('\n');
  }

  getBufferText(key: TtsrSource): string {
    return this.buffers.get(key)?.text ?? '';
  }

  get totalBufferBytes(): number {
    return this.bufferBytes;
  }

  get currentTurn(): number {
    return this.turn;
  }

  private appendDelta(delta: string, key: TtsrSource): BufferState {
    const previous = this.buffers.get(key);
    const combined = `${previous?.text ?? ''}${delta}`;
    const text = trimUtf8Tail(combined, this.maxBufferBytes);
    const state = { text, size: utf8Size(text), lastDeltaAt: ++this.clock };
    this.bufferBytes += state.size - (previous?.size ?? 0);
    this.buffers.set(key, state);
    this.trimGlobalBuffers();
    return this.buffers.get(key) ?? { ...state, text: '', size: 0 };
  }

  private trimGlobalBuffers(): void {
    while (this.bufferBytes > this.maxTotalBytes) {
      const oldest = findOldestNonEmptyBuffer(this.buffers);
      if (!oldest) return;
      const keepBytes = Math.floor(oldest[1].size / 2);
      const text = trimUtf8Tail(oldest[1].text, keepBytes);
      const size = utf8Size(text);
      this.bufferBytes -= oldest[1].size - size;
      this.buffers.set(oldest[0], { ...oldest[1], text, size });
    }
    // Trimming can expose an earlier match again; repeat gating limits re-fires.
  }
}

function positiveLimit(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isInteger(value) && value > 0 ? value : fallback;
}

function utf8Size(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

function trimUtf8Tail(text: string, maxBytes: number): string {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= maxBytes) return text;
  let start = bytes.length - maxBytes;
  while (start < bytes.length && (bytes[start] & 0xc0) === 0x80) start += 1;
  return new TextDecoder().decode(bytes.slice(start));
}

function compileRegex(pattern: string | RegExp, flags?: string): RegExp {
  try {
    return pattern instanceof RegExp
      ? new RegExp(pattern.source, flags ?? pattern.flags)
      : new RegExp(pattern, flags);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid regular expression: ${message}`);
  }
}

function parseRepeat(
  mode: TtsrRepeatMode | undefined,
  repeatGap: number | undefined,
): { mode: 'once' | 'every'; gap: number } {
  if (!mode || mode === 'once') return { mode: 'once', gap: 0 };
  if (mode.startsWith('every_')) {
    return { mode: 'every', gap: positiveLimit(Number(mode.slice(6)), 1) };
  }
  return { mode: 'every', gap: positiveLimit(repeatGap, 1) };
}

function matchesFilePaths(rule: RegisteredRule, filePaths?: string[]): boolean {
  if (rule.compiledGlobs.length === 0) return true;
  if (!filePaths || filePaths.length === 0) return false;
  return filePaths.some((filePath) => {
    const normalized = filePath.replace(/\\/g, '/');
    return rule.compiledGlobs.some((glob) => glob.test(normalized));
  });
}

function compileGlob(pattern: string): RegExp {
  const normalized = pattern.replace(/\\/g, '/');
  let regex = normalized.includes('/') ? '^' : '^(?:.*/)?';
  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index];
    if (char === '*' && normalized[index + 1] === '*') {
      const followedBySlash = normalized[index + 2] === '/';
      regex += followedBySlash ? '(?:.*/)?' : '.*';
      index += followedBySlash ? 2 : 1;
    } else if (char === '*') {
      regex += '[^/]*';
    } else if (char === '?') {
      regex += '[^/]';
    } else {
      regex += escapeRegexCharacter(char);
    }
  }
  return new RegExp(`${regex}$`);
}

function escapeRegexCharacter(character: string): string {
  return /[|\\{}()[\]^$+?.]/.test(character) ? `\\${character}` : character;
}

function findOldestNonEmptyBuffer(
  buffers: Map<string, BufferState>,
): [string, BufferState] | null {
  let oldest: [string, BufferState] | null = null;
  for (const entry of buffers) {
    if (entry[1].size === 0) continue;
    if (!oldest || entry[1].lastDeltaAt < oldest[1].lastDeltaAt) oldest = entry;
  }
  return oldest;
}
