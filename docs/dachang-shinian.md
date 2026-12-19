# Publishing 大厂十年 updates

The portfolio card opens `/project/dachang-shinian/`. The reader starts with the copy bundled in `public/project/dachang-shinian/index.html` so the book is immediately available.

The reader checks [`book.md` on `main`](https://github.com/RichardZhengQuan/dachang-shinian/blob/main/book.md) each time someone opens it. Edit that file for plot revisions. Keep the first line `# 大厂十年`, use `##` for part titles, and use `### 第一章：实习生` for chapter titles. Number the chapters consecutively and separate headings and paragraphs with blank lines. The reader expects at least 70 complete chapters.

Merged edits appear on the next visit after GitHub's cache refreshes. A missing or invalid file, a slow request, or a reader's network blocking GitHub leaves the bundled manuscript visible. The reader builds the new contents as plain text. Any formatting in the manuscript should fit the heading and paragraph format above.

The portfolio only needs a new deployment for changes to the card, reader, or bundled edition. Novel revisions go to the novel repository.
