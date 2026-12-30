// Sensitive-info screening for story moderation.
//
// This does NOT redact automatically. It finds likely identifiers so a human
// moderator can review each one in context. Automated redaction alone misses
// contextual identifiers ("my caseworker, the tall one at the Provo office")
// and over-redacts harmless text, so every flag needs a human decision.
//
// Usage: screenText(text) -> [{start, end, text, kind, label}, ...]
// Kinds: email, phone, ssn, url, case-number, money-id, date, address,
//        name (capitalized sequence), title-name (Mr./Ms./Dr. + name)

(function (global) {
  'use strict';

  const PATTERNS = [
    { kind: 'email', label: 'Email address',
      re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
    { kind: 'url', label: 'Web address',
      re: /\b(?:https?:\/\/|www\.)[^\s]+/gi },
    { kind: 'ssn', label: 'Possible SSN',
      re: /\b\d{3}-\d{2}-\d{4}\b/g },
    { kind: 'phone', label: 'Phone number',
      re: /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g },
    { kind: 'case-number', label: 'Possible case/ID number',
      re: /\b(?:case|claim|account|member|id|no\.?|number)\s*(?:#|:)\s*[A-Z0-9][A-Z0-9-]{2,}\b|\b(?:case|claim|account|member)\s+(?:number\s+)?[A-Z0-9]*\d[A-Z0-9-]{3,}\b/gi },
    { kind: 'money-id', label: 'Long number sequence',
      re: /\b\d[\d-]{6,}\d\b/g },
    { kind: 'date', label: 'Specific date',
      re: /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g },
    { kind: 'address', label: 'Possible street address',
      re: /\b\d{1,6}\s+(?:[A-Z][a-z]+\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Place|Pl)\b\.?/g },
    { kind: 'title-name', label: 'Name with title',
      re: /\b(?:Mr|Mrs|Ms|Miss|Dr|Officer|Judge|Principal|Superintendent)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g },
  ];

  // Capitalized sequences that are usually NOT personal names.
  const NAME_ALLOW = new Set([
    'I', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
    'Sunday', 'January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December', 'God', 'English',
    'Spanish', 'American', 'America', 'United States', 'Social Security',
    'Medicare', 'Medicaid', 'Christmas', 'Thanksgiving',
  ]);

  function screenText(text) {
    const flags = [];
    const taken = [];
    const overlaps = (s, e) => taken.some(([a, b]) => s < b && e > a);

    for (const { kind, label, re } of PATTERNS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        const start = m.index, end = start + m[0].length;
        if (!overlaps(start, end)) {
          flags.push({ start, end, text: m[0], kind, label });
          taken.push([start, end]);
        }
      }
    }

    // Possible names: 1-3 capitalized words not at a sentence start.
    const nameRe = /[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/g;
    let m;
    while ((m = nameRe.exec(text)) !== null) {
      const start = m.index, end = start + m[0].length;
      if (overlaps(start, end) || NAME_ALLOW.has(m[0])) continue;
      // Skip sentence-initial single words (likely just capitalization).
      const before = text.slice(Math.max(0, start - 2), start);
      const sentenceStart = start === 0 || /[.!?]\s$/.test(before) || before.endsWith('\n');
      if (sentenceStart && !m[0].includes(' ')) continue;
      flags.push({ start, end, text: m[0], kind: 'name', label: 'Possible name/place' });
      taken.push([start, end]);
    }

    return flags.sort((a, b) => a.start - b.start);
  }

  // Render text with flags wrapped in <mark> for the moderation page.
  // Returns an array of {text, flag|null} segments; caller builds DOM nodes
  // with textContent so story text can never inject HTML.
  function segments(text, flags) {
    const out = [];
    let pos = 0;
    for (const f of flags) {
      if (f.start > pos) out.push({ text: text.slice(pos, f.start), flag: null });
      out.push({ text: text.slice(f.start, f.end), flag: f });
      pos = f.end;
    }
    if (pos < text.length) out.push({ text: text.slice(pos), flag: null });
    return out;
  }

  global.StoryScreen = { screenText, segments };
})(typeof window !== 'undefined' ? window : globalThis);
