// Best-effort parser for course outline PDFs. Tuned to the common Ontario-style
// template (COURSE DESCRIPTION / OUTLINE OF COURSE CONTENT table of "U1: Title
// ... 23 (6) Lessons" blocks) but degrades gracefully: if it can't confidently
// find units, it returns an empty list and the wizard falls back to manual entry.
const OutlineParser = (() => {
  let workerConfigured = false;

  function ensureWorker() {
    if (workerConfigured || typeof pdfjsLib === "undefined") return;
    pdfjsLib.GlobalWorkerOptions.workerSrc = "js/vendor/pdf.worker.min.js";
    workerConfigured = true;
  }

  async function extractText(file) {
    ensureWorker();
    const buf = await file.arrayBuffer();
    const doc = await pdfjsLib.getDocument({ data: buf }).promise;
    let text = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map((it) => it.str).join(" ");
      text += pageText + "\n";
    }
    return text;
  }

  function cleanTitle(raw) {
    return raw
      .replace(/\s+/g, " ")
      .replace(/^[\s:\-\u2013]+|[\s:\-\u2013]+$/g, "")
      .trim()
      .slice(0, 90);
  }

  function parseMeta(text) {
    const codeMatch = text.match(/Course\s+Code:?\s*([A-Za-z]{2,5}\d[A-Za-z0-9]{0,3})/i);
    const titleMatch = text.match(/Course\s+Title[^:]*:\s*([^\n]{3,160})/i);
    return {
      code: codeMatch ? codeMatch[1].toUpperCase() : "",
      titleGuess: titleMatch ? cleanTitle(titleMatch[1].split(/[\/,]/)[0]) : "",
    };
  }

  function guessLessonCount(hours) {
    return Math.max(2, Math.min(8, Math.round(hours / 4)));
  }

  function splitEvenHours(totalHours, count) {
    const base = Math.floor(totalHours / count);
    const remainder = totalHours - base * count;
    const hours = new Array(count).fill(base);
    for (let i = 0; i < remainder; i++) hours[i] += 1;
    return hours.map((h) => Math.max(1, h));
  }

  function cleanDescription(raw, maxLen) {
    let text = raw.replace(/\s+/g, " ").trim();
    if (text.length > maxLen) {
      text = text.slice(0, maxLen);
      const lastSpace = text.lastIndexOf(" ");
      if (lastSpace > maxLen * 0.6) text = text.slice(0, lastSpace);
      text = text.replace(/[,;:\-\u2013]$/, "") + "\u2026";
    }
    return text;
  }

  function parseUnits(text) {
    const startIdx = text.search(/OUTLINE\s+OF\s+COURSE\s+CONTENT/i);
    const endIdx = text.search(/TEACHING\s+STRATEGIES/i);
    const scoped = startIdx >= 0
      ? text.slice(startIdx, endIdx > startIdx ? endIdx : startIdx + 6000)
      : text;

    const markerRe = /U\s*(\d{1,2})\s*:/g;
    const markers = [];
    let m;
    while ((m = markerRe.exec(scoped))) {
      markers.push({ num: m[1], index: m.index, end: m.index + m[0].length });
    }
    if (markers.length < 2) return []; // not enough confidence to auto-parse

    const units = [];
    for (let i = 0; i < markers.length; i++) {
      const blockStart = markers[i].end;
      const blockEnd = i + 1 < markers.length ? markers[i + 1].index : Math.min(scoped.length, blockStart + 1500);
      const block = scoped.slice(blockStart, blockEnd).trim();

      // title = text up to the first long description run; cut at a sentence
      // starter like "In this unit" if present, else after ~12 words (extracted
      // PDF text often has no real line break between title and body).
      const words = block.split(/\s+/);
      const titleWordCount = Math.min(12, words.length);
      const wordBoundaryRe = new RegExp("^(?:\\s*\\S+){" + titleWordCount + "}");
      const wordBoundaryMatch = block.match(wordBoundaryRe);
      let titleEnd = wordBoundaryMatch ? wordBoundaryMatch[0].length : block.length;
      let title = cleanTitle(block.slice(0, titleEnd));

      const sentenceCut = block.match(/^(.*?)(In this unit|This unit|You will|Students will)/i);
      if (sentenceCut && sentenceCut[1].trim().length > 3) {
        title = cleanTitle(sentenceCut[1]);
        titleEnd = sentenceCut[1].length;
      }

      // hours: look for "<N> (<n>) Lessons" or "<N>\nLessons" pattern
      const hoursMatch = block.match(/(\d{1,3})\s*\(?(\d{1,2})?\)?\s*Lessons/i);
      let hours = hoursMatch ? parseInt(hoursMatch[1], 10) : null;
      let lessonCount = hoursMatch && hoursMatch[2] ? parseInt(hoursMatch[2], 10) : null;

      if (!hours) {
        // fallback: last standalone 2-3 digit number in a plausible range
        const nums = block.match(/\b(\d{2,3})\b/g);
        if (nums) {
          const plausible = nums.map(Number).filter((n) => n >= 6 && n <= 60);
          if (plausible.length) hours = plausible[plausible.length - 1];
        }
      }
      if (!hours) hours = 12; // safe placeholder, clearly editable

      if (!lessonCount) lessonCount = guessLessonCount(hours);
      const lessonHours = splitEvenHours(hours, lessonCount);

      // description = whatever real prose sits between the title and the
      // hours/lessons figures — actual text from the student's own PDF,
      // never invented.
      const descriptionEnd = hoursMatch ? hoursMatch.index : block.length;
      const descriptionRaw = block.slice(titleEnd, descriptionEnd);
      const overview = descriptionRaw.trim().length > 15 ? cleanDescription(descriptionRaw, 320) : "";

      units.push({
        title: title || `Unit ${markers[i].num}`,
        hours,
        overview,
        lessons: lessonHours.map((h, idx) => ({
          name: `Lesson ${idx + 1}`,
          hours: h,
          focus: "balanced",
        })),
      });
    }
    return units;
  }

  async function parseFile(file) {
    const text = await extractText(file);
    const meta = parseMeta(text);
    const units = parseUnits(text);
    return { ...meta, units };
  }

  return { parseFile };
})();
