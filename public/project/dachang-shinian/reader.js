const manuscriptUrl = "https://raw.githubusercontent.com/RichardZhengQuan/dachang-shinian/main/book.md";
const initialChapterCount = 70;
const maxManuscriptLength = 2_000_000;
const numbers = "零一二三四五六七八九";

function chapterNumber(label) {
  const numeral = /^第([一二三四五六七八九十]+)章[：:]\s*\S/.exec(label)?.[1];
  if (!numeral) return NaN;
  const [tens, units, extra] = numeral.split("十");
  if (units === undefined) return tens.length === 1 ? numbers.indexOf(tens) : NaN;
  if (tens.length > 1 || units.length > 1 || extra !== undefined) return NaN;
  return (tens ? numbers.indexOf(tens) : 1) * 10 + (units ? numbers.indexOf(units) : 0);
}

function parseManuscript(markdown) {
  if (markdown.length > maxManuscriptLength) return null;
  const blocks = markdown.trim().split(/\r?\n(?:[\t ]*\r?\n)+/);
  if (blocks.shift() !== "# 大厂十年") return null;
  const entries = [];
  let chapter;
  let count = 0;
  let length = 0;

  for (const block of blocks) {
    if (block.startsWith("## ")) {
      entries.push({ part: block.slice(3) });
      chapter = undefined;
    } else if (block.startsWith("### ")) {
      const title = block.slice(4);
      count += 1;
      if (chapterNumber(title) !== count || title.includes("\n")) return null;
      chapter = { title, id: `chapter-${count}`, paragraphs: [] };
      entries.push(chapter);
    } else if (chapter) {
      chapter.paragraphs.push(block);
      length += (block.match(/[\u3400-\u9fff]/g) ?? []).length;
    }
  }

  if (count < initialChapterCount || entries.some(entry => entry.paragraphs?.length === 0)) return null;
  return { entries, count, length };
}

function element(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
}

function showManuscript(manuscript) {
  const story = document.getElementById("story");
  const directory = document.getElementById("chapter-links");
  const currentEntries = [...story.children];
  const unchanged = currentEntries.length === manuscript.entries.length && manuscript.entries.every((entry, index) => {
    const current = currentEntries[index];
    if (entry.part) return current.tagName === "H2" && current.textContent === entry.part;
    return current.id === entry.id && current.children.length === entry.paragraphs.length + 1 &&
      current.firstElementChild.textContent === entry.title &&
      entry.paragraphs.every((paragraph, position) => current.children[position + 1].textContent === paragraph);
  });
  if (unchanged) return;

  const contents = document.createDocumentFragment();
  const links = document.createDocumentFragment();

  for (const entry of manuscript.entries) {
    if (entry.part) {
      const part = element("h2", entry.part);
      part.className = "part";
      contents.append(part);
      links.append(element("strong", entry.part));
    } else {
      const article = document.createElement("article");
      article.id = entry.id;
      article.append(element("h3", entry.title));
      for (const paragraph of entry.paragraphs) article.append(element("p", paragraph));
      contents.append(article);

      const link = element("a", entry.title);
      link.href = `#${entry.id}`;
      links.append(link);
    }
  }

  const readingChapter = [...story.querySelectorAll("article")].findLast(article => article.getBoundingClientRect().top <= 36);
  const readingId = readingChapter?.id;
  const previousTop = readingChapter?.getBoundingClientRect().top;
  story.replaceChildren(contents);
  directory.replaceChildren(links);
  document.getElementById("edition").textContent = `${manuscript.count} 章 · ${manuscript.length.toLocaleString("zh-CN")} 字`;

  if (readingId) {
    const current = document.getElementById(readingId);
    if (current) window.scrollBy(0, current.getBoundingClientRect().top - previousTop);
  }
}

async function refreshManuscript() {
  try {
    const response = await fetch(manuscriptUrl, {
      cache: "no-cache",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return;
    const manuscript = parseManuscript(await response.text());
    if (!manuscript) return;
    showManuscript(manuscript);
    document.getElementById("story").dataset.source = "github";
  } catch {
    // The bundled edition is already readable if GitHub is unavailable.
  }
}

void refreshManuscript();
