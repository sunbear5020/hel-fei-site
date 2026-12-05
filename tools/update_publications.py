#!/usr/bin/env python3
"""논문 목록의 피인용 수를 OpenAlex·Crossref 에서 받아 갱신합니다.

    python3 tools/update_publications.py             # 피인용 수 갱신 + 새 논문 후보 보고
    python3 tools/update_publications.py --check     # 파일을 고치지 않고 결과만 확인
    python3 tools/update_publications.py --add-new   # 조건을 통과한 새 논문을 목록에 추가

동작
- OpenAlex 에서 저자 ORCID(0000-0002-7099-2223)의 논문을 모두 받아 DOI 로 현재 페이지와 맞춥니다.
- 페이지에 있는데 OpenAlex 에 없는 DOI 는 Crossref 에서 피인용 수를 받아 옵니다.
- 각 논문의 <span class="pub-cites">피인용 N</span> 을 갱신하고, 없으면 새로 넣습니다.
- 갱신 날짜를 #pubUpdated 에 적고, 연도 필터의 건수와 전체 편수를 다시 셉니다.
- OpenAlex 에만 있는 논문은 data/publications-status.json 에 후보로 남깁니다.
  --add-new 를 주면 아래 조건을 모두 통과한 것만 목록에 넣습니다(동명이인·다른 분야 유입 방지).
    · 저자 목록에 김건우(Geonwoo Kim)가 있고, 그 저자의 소속이 연구실과 연결된 기관일 것
    · 제목이 산림·환경·건강 분야일 것, 의학 오분류를 뺄 것
    · DOI 가 있고, 페이지에 같은 DOI·제목이 없을 것

외부 의존성 없음(Python 3.9+ 표준 라이브러리). GitHub Actions 월 1회 실행을 전제로 합니다.
"""

import argparse
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "index.html")
STATUS = os.path.join(ROOT, "data", "publications-status.json")
ORCID = "0000-0002-7099-2223"
MAILTO = "bkim5020@gnu.ac.kr"
KST = dt.timezone(dt.timedelta(hours=9))
USER_AGENT = f"hel-fei-site-publications/1.0 ({MAILTO})"

OPENALEX_URL = (
    "https://api.openalex.org/works"
    f"?filter=author.orcid:{ORCID}"
    "&per-page=200&sort=publication_year:desc"
    "&select=id,doi,title,publication_year,cited_by_count,type,authorships,"
    "primary_location,biblio"
    f"&mailto={MAILTO}"
)

ALLOWED_INSTITUTIONS = (
    "national institute of forest science",
    "gyeongsang national university",
    "seoul national university",
    "korea forest research institute",
    "korea forest service",
    "national institute of forestry science",
)

TOPIC_RE = re.compile(
    r"forest|tree|green space|greenspace|nature|vegetation|phytoncide|"
    r"volatile organic|urban|landscape|park|climate|air quality|microclimate|"
    r"thermal comfort|heat stress|heatwave|forest therapy|forest healing|"
    r"welfare|well-?being|mental health|health",
    re.I,
)
EXCLUDE_RE = re.compile(
    r"multiple sclerosis|choroid|epilep|encephalopathy|stroke|coil embolization|"
    r"occupational therapy|sensory integration|dental|orthodont|cancer cell|"
    r"prostate|surgery|radiolog|lesion|tumor|sweet potato|crop|insect|"
    r"agricultur|soil water|shale|military|sinus|otolaryng|blepharo",
    re.I,
)
PAPER_TYPES = {"article", "preprint", "review"}


def fetch_json(url, headers=None, retries=3):
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=headers or {"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=40) as res:
                return json.load(res)
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
            last = exc
            time.sleep(1.5 * (attempt + 1))
    raise last


def norm_doi(value):
    doi = (value or "").strip().lower()
    doi = re.sub(r"^https?://(dx\.)?doi\.org/", "", doi)
    doi = re.sub(r"^(doi:|https?://doi\.org/)", "", doi)
    return doi.rstrip(".,;)")


def short_author(name):
    name = (name or "").strip()
    if not name:
        return ""
    if "," in name:
        family, given = [part.strip() for part in name.split(",", 1)]
    else:
        parts = name.split()
        if len(parts) == 1:
            return parts[0]
        family, given = parts[-1], " ".join(parts[:-1])
    initial = given.strip()[:1].upper()
    return f"{family} {initial}." if initial else family


def is_lab_authorship(authorship):
    name = (authorship.get("author") or {}).get("display_name", "")
    if not re.search(r"geonwoo\s+kim|kim,?\s*g\b|김건우", name, re.I):
        return False
    institutions = " ".join(
        (inst or {}).get("display_name", "") for inst in authorship.get("institutions") or []
    ).lower()
    raw = " ".join(authorship.get("raw_affiliation_strings") or []).lower()
    text = institutions + " " + raw
    return any(key in text for key in ALLOWED_INSTITUTIONS)


def is_relevant(work):
    title = work.get("title") or ""
    if not title or EXCLUDE_RE.search(title):
        return False
    # 한글 제목은 4개 언어 번역을 함께 넣어야 하므로 자동 추가하지 않고 후보로만 남깁니다.
    if re.search(r"[가-힣]", title):
        return False
    if work.get("type") not in PAPER_TYPES:
        return False
    if not TOPIC_RE.search(title):
        return False
    return any(is_lab_authorship(a) for a in work.get("authorships") or [])


def authors_line(work):
    names = [short_author((a.get("author") or {}).get("display_name")) for a in work.get("authorships") or []]
    names = [name for name in names if name]
    if not names:
        return ""
    if len(names) > 8:
        return ", ".join(names[:8]) + " et al."
    return ", ".join(names)


def venue_html(work):
    source = ((work.get("primary_location") or {}).get("source") or {}).get("display_name") or ""
    biblio = work.get("biblio") or {}
    volume = biblio.get("volume") or ""
    issue = biblio.get("issue") or ""
    first = biblio.get("first_page") or ""
    last = biblio.get("last_page") or ""
    bits = ""
    if volume:
        bits = volume + (f"({issue})" if issue else "")
    if first:
        bits += (", " if bits else "") + (f"{first}–{last}" if last and last != first else first)
    meta = ""
    if source:
        meta = f"<em>{html.escape(source)}</em>"
    if bits:
        meta += (", " if meta else "") + html.escape(bits)
    return meta


def item_html(work, cited, auto=True):
    doi = norm_doi(work.get("doi"))
    year = work.get("publication_year") or ""
    title = html.escape(work.get("title") or "Untitled")
    authors = html.escape(authors_line(work))
    venue = venue_html(work)
    meta_parts = []
    if authors:
        meta_parts.append(authors)
    if venue:
        meta_parts.append(venue)
    if auto:
        meta_parts.append('<span class="badge">OpenAlex</span>')
    if cited:
        meta_parts.append(f'<span class="pub-cites">피인용 {cited}</span>')
    return (
        f'<li data-year="{year}">\n'
        f'  <span class="pub-year">{year}</span>\n'
        f'  <div class="pub-body">\n'
        f'    <p class="pub-title">{title}</p>\n'
        f'    <p class="pub-meta">{" · ".join(meta_parts)}</p>\n'
        f'    <a class="pub-doi" href="https://doi.org/{html.escape(doi)}" target="_blank" rel="noopener">doi:{html.escape(doi)}</a>\n'
        f'  </div>\n'
        f'</li>'
    )


def pub_block(source):
    """Return (start, end) offsets of the #pubItems list, so project cards
    (which also carry data-year) are never mistaken for papers."""
    start = source.find('<ol class="pub-items" id="pubItems">')
    if start < 0:
        raise SystemExit("index.html 에서 #pubItems 목록을 찾지 못했습니다.")
    end = source.find("</ol>", start)
    if end < 0:
        raise SystemExit("#pubItems 목록의 끝을 찾지 못했습니다.")
    return start, end


def parse_items(source):
    start, end = pub_block(source)
    block = source[start:end]
    pattern = re.compile(r'<li data-year="(\d{4})">(.*?)</li>', re.S)
    return [
        {"year": int(m.group(1)), "html": m.group(0), "body": m.group(2)}
        for m in pattern.finditer(block)
    ]


def item_doi(body):
    m = re.search(r'doi\.org/([^"<>?\s]+)', body)
    return norm_doi(m.group(1)) if m else ""


def item_title(body):
    m = re.search(r'<p class="pub-title">(.*?)</p>', body, re.S)
    return re.sub(r"<[^>]+>", "", m.group(1)).strip() if m else ""


def set_citation(body, count):
    badge = f'<span class="pub-cites">피인용 {count}</span>'
    if re.search(r'<span class="pub-cites">피인용 \d+</span>', body):
        return re.sub(r'<span class="pub-cites">피인용 \d+</span>', badge, body)
    if count <= 0:
        return body
    meta = re.search(r'(<p class="pub-meta">)(.*?)(</p>)', body, re.S)
    if not meta:
        return body
    new_meta = meta.group(1) + meta.group(2).rstrip() + " " + badge + meta.group(3)
    return body[: meta.start()] + new_meta + body[meta.end():]


def replace_item(source, old_html, new_html):
    return source.replace(old_html, new_html, 1)


def rebuild_pub_filter(source, counts):
    block_re = re.compile(
        r'(<div class="pub-filter" role="group" aria-label="연도별로 논문 보기">)(.*?)(</div>)',
        re.S,
    )
    m = block_re.search(source)
    if not m:
        return source
    total = sum(counts.values())
    rows = [
        f'<button class="pub-filter-btn is-active" type="button" data-year="all" '
        f'aria-pressed="true" aria-label="전체 논문 {total}편">전체<span>{total}</span></button>'
    ]
    for year in sorted(counts, reverse=True):
        rows.append(
            f'<button class="pub-filter-btn" type="button" data-year="{year}" '
            f'aria-pressed="false" aria-label="{year}년 {counts[year]}편">{year}<span>{counts[year]}</span></button>'
        )
    block = m.group(1) + "\n          " + "\n          ".join(rows) + "\n        " + m.group(3)
    return source[: m.start()] + block + source[m.end():]


def update_totals(source, counts):
    total = sum(counts.values())
    source = re.sub(
        r'(<h3 class="subhead">전체 논문 <span class="pub-total">)\d+편(</span></h3>)',
        rf"\g<1>{total}편\g<2>",
        source,
        count=1,
    )
    return rebuild_pub_filter(source, counts)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="파일을 고치지 않고 결과만 출력")
    parser.add_argument("--add-new", action="store_true", help="조건을 통과한 새 논문을 목록에 추가")
    parser.add_argument("--openalex-file", help="테스트용 OpenAlex JSON 파일")
    parser.add_argument("--crossref-file", help="테스트용 Crossref JSON 파일(DOI→응답)")
    args = parser.parse_args()

    source = open(INDEX, encoding="utf-8").read()
    items = parse_items(source)
    site_dois = {item_doi(item["body"]): item for item in items if item_doi(item["body"])}
    site_titles = {fold_title(item_title(item["body"])): item for item in items}
    print(f"페이지 논문: {len(items)}편 (DOI {len(site_dois)}편)")

    if args.openalex_file:
        openalex = json.load(open(args.openalex_file, encoding="utf-8"))
    else:
        openalex = fetch_json(OPENALEX_URL)
    works = [w for w in openalex.get("results") or [] if w.get("doi")]
    oa = {norm_doi(w.get("doi")): w for w in works}
    print(f"OpenAlex: {openalex.get('meta', {}).get('count', len(works))}건 중 DOI {len(oa)}건")

    crossref = {}
    if args.crossref_file:
        crossref = json.load(open(args.crossref_file, encoding="utf-8"))
    else:
        missing = [doi for doi in site_dois if doi not in oa]
        for i, doi in enumerate(missing):
            try:
                data = fetch_json(
                    "https://api.crossref.org/works/" + urllib.request.quote(doi),
                    headers={"User-Agent": USER_AGENT},
                )
                crossref[doi] = data.get("message", {})
            except Exception as exc:  # noqa: BLE001 - a missing DOI is not fatal
                print(f"  Crossref 실패 {doi}: {type(exc).__name__}")
            if i % 5 == 4:
                time.sleep(0.4)
        print(f"Crossref: {len(crossref)}건")

    citations = {}
    for doi, work in oa.items():
        citations[doi] = int(work.get("cited_by_count") or 0)
    for doi, work in crossref.items():
        count = int(work.get("is-referenced-by-count") or 0)
        citations[doi] = max(citations.get(doi, 0), count)

    updated = 0
    new_source = source
    for doi, item in site_dois.items():
        count = citations.get(doi)
        if count is None:
            continue
        new_body = set_citation(item["body"], count)
        if new_body != item["body"]:
            new_html = f'<li data-year="{item["year"]}">{new_body}</li>'
            new_source = replace_item(new_source, item["html"], new_html)
            updated += 1

    # 새 논문 후보
    candidates = []
    for doi, work in oa.items():
        if doi in site_dois:
            continue
        title_key = fold_title(work.get("title") or "")
        if title_key and title_key in site_titles:
            continue
        reason = "relevant" if is_relevant(work) else "review-required"
        candidates.append(
            {
                "doi": doi,
                "title": work.get("title"),
                "year": work.get("publication_year"),
                "cited_by_count": work.get("cited_by_count"),
                "type": work.get("type"),
                "reason": reason,
            }
        )

    added = []
    if args.add_new:
        for candidate in [c for c in candidates if c["reason"] == "relevant"]:
            work = oa[candidate["doi"]]
            item = {"year": work.get("publication_year") or "", "html": "", "body": ""}
            html_block = item_html(work, citations.get(candidate["doi"], 0))
            old_items = parse_items(new_source)
            insert_at = None
            for old in old_items:
                if old["year"] < int(work.get("publication_year") or 0):
                    insert_at = old["html"]
                    break
            if insert_at is None and old_items:
                # newer than everything: put right after <ol ...>
                marker = re.search(r'(<ol class="pub-items" id="pubItems">)', new_source)
                if marker:
                    new_source = (
                        new_source[: marker.end()] + "\n" + html_block + new_source[marker.end():]
                    )
            elif insert_at:
                new_source = new_source.replace(insert_at, html_block + "\n" + insert_at, 1)
            added.append(candidate["doi"])

    items_after = parse_items(new_source)
    counts = {}
    for item in items_after:
        counts[item["year"]] = counts.get(item["year"], 0) + 1
    new_source = update_totals(new_source, counts)

    today = dt.datetime.now(KST).strftime("%Y-%m-%d")
    new_source = re.sub(
        r'(<span class="pub-updated" id="pubUpdated">)피인용 수: OpenAlex · \d{4}-\d{2}-\d{2} 갱신(</span>)',
        rf"\g<1>피인용 수: OpenAlex · {today} 갱신\g<2>",
        new_source,
    )

    status = {
        "updated": today,
        "openalex_works": openalex.get("meta", {}).get("count", len(works)),
        "site_papers": len(items),
        "site_papers_with_doi": len(site_dois),
        "matched_dois": sum(1 for doi in site_dois if doi in citations),
        "citations_updated": updated,
        "added": added,
        "candidates": sorted(
            [c for c in candidates if c["doi"] not in added],
            key=lambda c: (c["year"] or 0),
            reverse=True,
        ),
        "site_dois_without_citation_source": sorted(
            doi for doi in site_dois if doi not in citations
        ),
    }

    changed = new_source != source
    print(
        f"피인용 갱신 {updated}편 · 새 논문 후보 {len(candidates)}건"
        f" (추가 {len(added)}건) · 페이지 변경 {'있음' if changed else '없음'}"
    )
    for candidate in candidates:
        flag = "추가 가능" if candidate["reason"] == "relevant" else "검토 필요"
        print(f"  - [{flag}] {candidate['year']} {candidate['doi']} {candidate['title'][:70]}")

    if args.check:
        return

    if changed:
        open(INDEX, "w", encoding="utf-8").write(new_source)
    os.makedirs(os.path.dirname(STATUS), exist_ok=True)
    with open(STATUS, "w", encoding="utf-8") as fh:
        json.dump(status, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    print(f"저장: index.html{' (변경됨)' if changed else ' (그대로)'}, {os.path.relpath(STATUS, ROOT)}")


def fold_title(value):
    return re.sub(r"[^0-9a-z가-힣]+", " ", (value or "").lower()).strip()


if __name__ == "__main__":
    main()
