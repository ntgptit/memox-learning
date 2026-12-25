"""Build synthetic verifier fixtures for tools/ebook-pipeline/verify-chapter.ts.

Every string is a placeholder ("문제", "보기", "가", "tiêu đề"): zero copyrighted book text (EB8).
Usage: python make-fixtures.py --out <dir>
"""
import argparse
import json
import pathlib
import shutil

START = 17
KINDS = [
    "chapter-opener", "vocab", "grammar", "grammar", "speaking", "speaking", "speaking",
    "listening", "listening", "listening", "reading", "reading", "reading",
    "writing", "writing", "writing", "culture", "glossary",
]
TRACK_PAGES = {1: 24, 2: 24, 3: 24, 4: 25}


def cue(t, **extra):
    return {
        "cueId": f"u01-cue-{t:02d}",
        "trackKey": f"cd1-track-{t:02d}",
        "assetId": None,
        "label": f"CD1 TRACK {t:02d}",
        "transcriptFallback": "가 나 다",
        **extra,
    }


def choice(block_id, prompt="문제", audio=None):
    p = {
        "prompt": prompt,
        "items": [
            {
                "itemId": f"{block_id}-i1",
                "prompt": "보기",
                "options": [{"optionId": f"{block_id}-i1-o", "label": "O"}, {"optionId": f"{block_id}-i1-x", "label": "X"}],
                "correctOptionIds": [f"{block_id}-i1-o"],
            }
        ],
    }
    if audio:
        p["audioCue"] = audio
    return {"blockId": block_id, "kind": "exercise-choice", "exerciseVersion": 1, "payload": p}


def valid():
    pages = []
    for i, kind in enumerate(KINDS):
        n = START + i
        blocks = [{"blockId": f"u01-p{n}-head", "kind": "section-heading", "payload": {"title": "제목", "level": 1 if i == 0 else 2}}]
        for t, pg in TRACK_PAGES.items():
            if pg == n:
                blocks.append(choice(f"u01-p{n}-t{t:02d}", audio=cue(t)))
        pages.append(
            {
                "pageId": f"u01-p{n}",
                "pageOrder": i + 1,
                "pageLabel": str(n),
                "side": "right" if n % 2 else "left",
                "pageKind": kind,
                "blocks": blocks,
            }
        )
    doc = {"schemaVersion": 1, "templateKey": "korean-general/book-3", "chapterAccent": "primary", "pages": pages}
    vi = {f"block:{p['blocks'][0]['blockId']}": "tiêu đề" for p in pages}
    audio = [
        {
            "trackKey": f"cd1-track-{t:02d}",
            "label": f"CD1 TRACK {t:02d}",
            "bookPage": pg,
            "cueIds": [f"u01-cue-{t:02d}"],
            "mediaAssetId": None,
            "status": "pending",
        }
        for t, pg in TRACK_PAGES.items()
    ]
    return doc, vi, audio


def page(doc, n):
    return next(p for p in doc["pages"] if p["pageLabel"] == str(n))


def block(doc, block_id):
    return next(b for p in doc["pages"] for b in p["blocks"] if b["blockId"] == block_id)


def exercise_set(set_id="u01-set", part_id="pa", item_id="u01-set-a1", part_audio=False, part_asset=False, dup=False):
    part1 = choice("x")["payload"]
    part1["items"][0]["itemId"] = item_id
    if part_audio:
        part1["items"][0]["audioCue"] = cue(1, cueId="u01-cue-part")
    if part_asset:
        part1["assetId"] = "b1-obj-book"
    part2 = choice("y")["payload"]
    part2["items"][0]["itemId"] = item_id if dup else item_id + "b"
    part1.pop("prompt", None)
    part2.pop("prompt", None)
    return {
        "blockId": set_id,
        "kind": "exercise-set",
        "exerciseVersion": 1,
        "payload": {
            "prompt": "문제",
            "parts": [
                {"partId": part_id, "kind": "exercise-choice", "prompt": "문제", "payload": part1},
                {"partId": part_id if dup else part_id + "2", "kind": "exercise-choice", "prompt": "문제", "payload": part2},
            ],
        },
    }


def write_block(block_id="u01-tr", item_id="u01-tr-a", surface="translation"):
    return {
        "blockId": block_id,
        "kind": "exercise-write",
        "exerciseVersion": 1,
        "fallbackText": "문제",
        "payload": {"prompt": "문제", "surface": surface, "items": [{"itemId": item_id, "translationSource": {"languageCode": "vi"}}]},
    }


CASES = {}


def case(name, expect, tolerate=(), warning_only=False):
    def deco(fn):
        CASES[name] = (fn, expect, list(tolerate), warning_only)
        return fn

    return deco


@case("valid", [])
def _(doc, vi, audio):
    pass


@case("prompt-subpart-suffix", ["PROMPT_SUBPART_SUFFIX"])
def _(doc, vi, audio):
    block(doc, "u01-p24-t01")["payload"]["prompt"] = "문제 — (2)"


@case("duplicate-item-index", ["DUPLICATE_ITEM_INDEX"])
def _(doc, vi, audio):
    block(doc, "u01-p24-t01")["payload"]["items"][0]["prompt"] = "(1) 보기"


@case("audio-track-multi-block", ["AUDIO_TRACK_MULTI_BLOCK"])
def _(doc, vi, audio):
    page(doc, 24)["blocks"].append(choice("u01-p24-dup", audio=cue(1, cueId="u01-cue-01b")))


@case("audio-track-dialogue-and-exercise", ["AUDIO_TRACK_MULTI_BLOCK"])
def _(doc, vi, audio):
    page(doc, 24)["blocks"].append(
        {
            "blockId": "u01-p24-dlg",
            "kind": "dialogue",
            "payload": {
                "audioCue": cue(1, cueId="u01-cue-01d"),
                "speakers": [{"speakerId": "u01-sp-a", "name": "가"}],
                "lines": [{"lineId": "u01-p24-dlg-l1", "speakerId": "u01-sp-a", "text": "가 나 다"}],
            },
        }
    )
    vi["line:u01-p24-dlg-l1"] = "câu thoại"


@case("track-map-mismatch", ["TRACK_MAP_MISMATCH"])
def _(doc, vi, audio):
    b = block(doc, "u01-p25-t04")
    page(doc, 25)["blocks"].remove(b)
    page(doc, 26)["blocks"].append(b)


@case("cue-end-after-track", ["CUE_END_AFTER_TRACK"])
def _(doc, vi, audio):
    block(doc, "u01-p24-t01")["payload"]["audioCue"].update(startMs=0, endMs=99_999_999)


@case("exercise-set-part-audio", ["EXERCISE_SET_PART_AUDIO"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(exercise_set(part_audio=True))


@case("exercise-set-part-asset", ["EXERCISE_SET_PART_ASSET"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(exercise_set(part_asset=True))


@case("exercise-set-id-colon", ["ID_COLON"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(exercise_set(set_id="u01:set", part_id="p:a", item_id="u01:a"))


@case("exercise-set-duplicate-id", ["EXERCISE_SET_DUPLICATE_ID"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(exercise_set(dup=True))


@case("translation-source-id-colon", ["ID_COLON"])
def _(doc, vi, audio):
    page(doc, 30)["blocks"].append(write_block(block_id="u01:tr", item_id="u01:a"))
    vi["translationSource:u01:tr:u01:a"] = "đoạn nguồn"


@case("translation-source-surface", ["TRANSLATION_SOURCE_SURFACE"])
def _(doc, vi, audio):
    page(doc, 30)["blocks"].append(write_block(surface="notebook"))


@case("translation-source-missing", ["TRANSLATION_SOURCE_MISSING"], tolerate=["VI_MISSING_REQUIRED_KEY"])
def _(doc, vi, audio):
    page(doc, 30)["blocks"].append(write_block())


@case("exercise-set-part-prompt-suffix", ["PROMPT_SUBPART_SUFFIX"])
def _(doc, vi, audio):
    s = exercise_set()
    s["payload"]["parts"][1]["prompt"] = "문제 — (2)"
    page(doc, 26)["blocks"].append(s)


def fill_with_context(block_id="u01-ctx"):
    return {
        "blockId": block_id,
        "kind": "exercise-fill",
        "exerciseVersion": 1,
        "fallbackText": "문제",
        "payload": {
            "prompt": "문제",
            "layout": "sentences",
            "items": [
                {"itemId": block_id + "-c1", "isContext": True, "prompt": "보기", "speaker": "A", "segments": [{"kind": "text", "text": "가 나 다"}]},
                {
                    "itemId": block_id + "-i1",
                    "speaker": "B",
                    "segments": [{"kind": "text", "text": "라 "}, {"kind": "blank", "blankId": block_id + "-b1", "acceptedAnswers": ["마"]}],
                },
            ],
        },
    }


@case("context-sentences-itemprompt", [])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(fill_with_context())
    vi["prompt:u01-ctx"] = "đề bài"
    vi["itemPrompt:u01-ctx:u01-ctx-c1"] = "ví dụ"


@case("context-no-translation", ["CONTEXT_NO_TRANSLATION", "VI_MISSING_REQUIRED_KEY"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(fill_with_context())
    vi["prompt:u01-ctx"] = "đề bài"


@case("exercise-set-keyless-write-part", [])
def _(doc, vi, audio):
    s = exercise_set()
    s["fallbackText"] = "문제"
    s["payload"]["parts"][1] = {"partId": "pa2", "kind": "exercise-write", "prompt": "문제", "payload": {"items": [{"itemId": "u01-set-w1", "prompt": "문제"}]}}
    page(doc, 26)["blocks"].append(s)
    vi["prompt:u01-set"] = "đề"
    vi["partPrompt:u01-set:pa"] = "đề"
    vi["partPrompt:u01-set:pa2"] = "đề"
    vi["itemPrompt:u01-set:u01-set-w1"] = "đề"


@case("exercise-set-keyless-choice-part", ["SCHEMA"])
def _(doc, vi, audio):
    s = exercise_set()
    s["fallbackText"] = "문제"
    s["payload"]["parts"][0]["payload"]["items"][0].pop("correctOptionIds", None)
    page(doc, 26)["blocks"].append(s)
    vi["prompt:u01-set"] = "đề"
    vi["partPrompt:u01-set:pa"] = "đề"
    vi["partPrompt:u01-set:pa2"] = "đề"


@case("exercise-set-match-part-pairs", [])
def _(doc, vi, audio):
    s = exercise_set()
    s["fallbackText"] = "문제"
    s["payload"]["parts"][1] = {
        "partId": "pa2",
        "kind": "exercise-match",
        "prompt": "문제",
        "payload": {
            "leftItems": [{"itemId": "u01-set-l1", "label": "가"}, {"itemId": "u01-set-l2", "label": "나"}],
            "rightOptions": [{"optionId": "u01-set-r1", "label": "다"}, {"optionId": "u01-set-r2", "label": "라"}],
            "pairs": [{"itemId": "u01-set-l1", "optionId": "u01-set-r1"}, {"itemId": "u01-set-l2", "optionId": "u01-set-r2"}],
        },
    }
    page(doc, 26)["blocks"].append(s)
    vi["prompt:u01-set"] = "đề"
    vi["partPrompt:u01-set:pa"] = "đề"
    vi["partPrompt:u01-set:pa2"] = "đề"


@case("exercise-set-match-part-repeated-left-id", ["EXERCISE_SET_DUPLICATE_ID"])
def _(doc, vi, audio):
    s = exercise_set()
    s["fallbackText"] = "문제"
    s["payload"]["parts"][1] = {
        "partId": "pa2",
        "kind": "exercise-match",
        "prompt": "문제",
        "payload": {
            "leftItems": [{"itemId": "u01-set-a1", "label": "가"}, {"itemId": "u01-set-l2", "label": "나"}],
            "rightOptions": [{"optionId": "u01-set-r1", "label": "다"}, {"optionId": "u01-set-r2", "label": "라"}],
            "pairs": [{"itemId": "u01-set-a1", "optionId": "u01-set-r1"}, {"itemId": "u01-set-l2", "optionId": "u01-set-r2"}],
        },
    }
    page(doc, 26)["blocks"].append(s)
    vi["prompt:u01-set"] = "đề"
    vi["partPrompt:u01-set:pa"] = "đề"
    vi["partPrompt:u01-set:pa2"] = "đề"


@case("fill-groups-with-context", [])
def _(doc, vi, audio):
    b = fill_with_context("u01-gf")
    items = b["payload"].pop("items")
    second = [dict(it, itemId=it["itemId"] + "x") for it in items]
    second[1]["segments"] = [{"kind": "text", "text": "라 "}, {"kind": "blank", "blankId": "u01-gf-b2", "acceptedAnswers": ["마"]}]
    b["payload"]["groups"] = [{"groupId": "g1", "prompt": "가", "items": items}, {"groupId": "g2", "prompt": "나", "items": second}]
    page(doc, 26)["blocks"].append(b)
    vi["prompt:u01-gf"] = "đề bài"
    vi["groupPrompt:u01-gf:g1"] = "nhóm 1"
    vi["groupPrompt:u01-gf:g2"] = "nhóm 2"
    vi["itemPrompt:u01-gf:u01-gf-c1"] = "ví dụ"
    vi["itemPrompt:u01-gf:u01-gf-c1x"] = "ví dụ"


@case("exercise-set-counts-as-one-block", [])
def _(doc, vi, audio):
    s = exercise_set()
    s["payload"]["audioCue"] = block(doc, "u01-p25-t04")["payload"].pop("audioCue")
    page(doc, 25)["blocks"].append(s)


def table_payload(with_audio=False, group=True, bad_span=False):
    rows = [
        {
            "rowId": "u01-tb-r1",
            "cells": [
                {"kind": "static", "text": "가"},
                {"kind": "check", "itemId": "u01-tb-r1-y", "exclusiveGroup": "s"},
                {"kind": "check", "itemId": "u01-tb-r1-n", "exclusiveGroup": "s"},
                {"kind": "input", "itemId": "u01-tb-r1-m"},
            ],
        },
        {
            "rowId": "u01-tb-r2",
            "cells": [
                {"kind": "static", "text": "가"},
                {"kind": "check", "itemId": "u01-tb-r2-y", "exclusiveGroup": "s"},
                {"kind": "check", "itemId": "u01-tb-r2-n", "exclusiveGroup": "s"},
                {"kind": "input", "itemId": "u01-tb-r2-m", "acceptedAnswers": ["나"]},
            ],
        },
    ]
    if group:
        for r in rows:
            r["group"] = "ga"
    p = {
        "columnGroups": [{"label": "", "span": 1}, {"label": "의견", "span": 3 if bad_span else 2}, {"label": "", "span": 1}],
        "headers": ["사람", "예", "아니요", "메모"],
        "rows": rows,
    }
    if with_audio:
        p["audioCue"] = cue(1, cueId="u01-cue-tb")
    return p


def set_with_table(**kw):
    s = exercise_set()
    s["fallbackText"] = "문제"
    s["payload"]["parts"][1] = {"partId": "pa2", "kind": "exercise-table", "prompt": "문제", "payload": table_payload(**kw)}
    return s


def set_vi(vi):
    vi["prompt:u01-set"] = "đề"
    vi["partPrompt:u01-set:pa"] = "đề"
    vi["partPrompt:u01-set:pa2"] = "đề"


@case("s1-set-table-part", [])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(set_with_table())
    set_vi(vi)
    vi["rowGroup:u01-set:ga"] = "nhóm"


@case("s1-set-table-part-audio", ["EXERCISE_SET_PART_AUDIO"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(set_with_table(with_audio=True))
    set_vi(vi)


@case("s2-table-check-block", [])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append({"blockId": "u01-tb", "kind": "exercise-table", "exerciseVersion": 1, "payload": dict(table_payload(group=False), prompt="문제")})


@case("s5-column-groups-span", ["SCHEMA"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append({"blockId": "u01-tb", "kind": "exercise-table", "exerciseVersion": 1, "payload": dict(table_payload(group=False, bad_span=True), prompt="문제")})


def survey(with_key=False):
    item = {"itemId": "u01-sv-i1", "prompt": "보기", "ungraded": True, "options": [{"optionId": "u01-sv-i1-y", "label": "네"}, {"optionId": "u01-sv-i1-n", "label": "아니요"}]}
    if with_key:
        item["correctOptionIds"] = ["u01-sv-i1-y"]
    return {"blockId": "u01-sv", "kind": "exercise-choice", "exerciseVersion": 1, "payload": {"prompt": "문제", "items": [item]}}


@case("s2-survey-ungraded", [])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(survey())


@case("s2-survey-with-key", ["SCHEMA"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(survey(with_key=True))


def open_fill(with_answers=False):
    blank = {"kind": "blank", "blankId": "u01-of-b1", "open": True, "sampleAnswer": "가 나"}
    if with_answers:
        blank["acceptedAnswers"] = ["가"]
    return {
        "blockId": "u01-of",
        "kind": "exercise-fill",
        "exerciseVersion": 1,
        "payload": {"prompt": "문제", "items": [{"itemId": "u01-of-i1", "segments": [{"kind": "text", "text": "라 "}, blank, {"kind": "text", "text": "."}]}]},
    }


@case("s3-open-blank", [])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(open_fill())


@case("s3-open-blank-with-answers", ["SCHEMA"])
def _(doc, vi, audio):
    page(doc, 26)["blocks"].append(open_fill(with_answers=True))


def chart(chart_type="bar", series=2):
    ser = [{"seriesId": f"s{i}", "label": "가", "values": [1, 2]} for i in range(1, series + 1)]
    return {
        "blockId": "u01-ch",
        "kind": "chart",
        "fallbackText": "가 1, 나 2",
        "payload": {
            "chartType": chart_type,
            "title": "제목",
            "unit": "%",
            "sourceNote": "자료",
            "categories": [{"categoryId": "c1", "label": "가"}, {"categoryId": "c2", "label": "나"}],
            "series": ser,
        },
    }


def chart_vi(vi, series=2):
    vi["block:u01-ch"] = "tiêu đề"
    vi["caption:u01-ch"] = "nguồn"
    vi["chartCategory:u01-ch:c1"] = "hạng mục"
    for i in range(1, series + 1):
        vi[f"chartSeries:u01-ch:s{i}"] = "dãy"


@case("s4-chart", [])
def _(doc, vi, audio):
    page(doc, 28)["blocks"].append(chart())
    chart_vi(vi)


@case("s4-chart-missing-series-translation", ["VI_MISSING_REQUIRED_KEY"])
def _(doc, vi, audio):
    page(doc, 28)["blocks"].append(chart())
    chart_vi(vi)
    del vi["chartSeries:u01-ch:s2"]


@case("s4-chart-pie-two-series", ["SCHEMA"])
def _(doc, vi, audio):
    page(doc, 28)["blocks"].append(chart("pie"))
    chart_vi(vi)


def replay_write(target="u01-p24-t01", chips=None, response_language="vi", surface=None):
    item = {"itemId": "u01-rw-i1", "sampleAnswer": "Hay đi chợ cùng nhau."}
    if chips is not None:
        item["cueChips"] = chips
    p = {"prompt": "문제", "items": [item]}
    if target:
        p["replayOf"] = {"blockId": target}
    if response_language:
        p["responseLanguage"] = response_language
    if surface:
        p["surface"] = surface
    return {"blockId": "u01-rw", "kind": "exercise-write", "exerciseVersion": 1, "fallbackText": "문제", "payload": p}


@case("s6-replay", [])
def _(doc, vi, audio):
    page(doc, 24)["blocks"].append(replay_write())


@case("s6-replay-target-missing", ["REPLAY_TARGET_MISSING"])
def _(doc, vi, audio):
    page(doc, 24)["blocks"].append(replay_write(target="u01-nowhere"))


@case("s6-replay-target-no-audio", ["REPLAY_TARGET_NO_AUDIO"])
def _(doc, vi, audio):
    page(doc, 24)["blocks"].append(replay_write(target="u01-p26-head"))


@case("s6-response-language-translation-surface", ["SCHEMA"])
def _(doc, vi, audio):
    page(doc, 24)["blocks"].append(replay_write(surface="translation"))


@case("s7-cue-chips", [])
def _(doc, vi, audio):
    page(doc, 30)["blocks"].append(replay_write(target=None, response_language=None, chips=["-는 데다가", "-게 되다"]))
    block(doc, "u01-rw")["payload"]["items"][0]["sampleAnswer"] = "가 나 다"


@case("s7-cue-chips-too-many", ["SCHEMA"])
def _(doc, vi, audio):
    page(doc, 30)["blocks"].append(replay_write(target=None, response_language=None, chips=["가", "나", "다", "라", "마"]))
    block(doc, "u01-rw")["payload"]["items"][0]["sampleAnswer"] = "가 나 다"


def passage(markers=("1", "2")):
    return {
        "blockId": "u01-rp",
        "kind": "reading-passage",
        "payload": {"title": "제목", "paragraphs": [{"lineId": f"u01-rp-l{i}", "marker": m, "text": "가 나 다"} for i, m in enumerate(markers, 1)]},
    }


@case("s8-paragraph-marker", [])
def _(doc, vi, audio):
    page(doc, 27)["blocks"].append(passage())
    vi["line:u01-rp-l1"] = "đoạn"
    vi["line:u01-rp-l2"] = "đoạn"


@case("s8-paragraph-marker-repeated", ["SCHEMA"])
def _(doc, vi, audio):
    page(doc, 27)["blocks"].append(passage(("1", "1")))
    vi["line:u01-rp-l1"] = "đoạn"
    vi["line:u01-rp-l2"] = "đoạn"


@case("s9-circled-label-attached", [])
def _(doc, vi, audio):
    block(doc, "u01-p24-t01")["payload"]["items"][0]["prompt"] = "②단락은 무엇입니까?"


@case("s9-circled-number-alone", ["DUPLICATE_ITEM_INDEX"])
def _(doc, vi, audio):
    block(doc, "u01-p24-t01")["payload"]["items"][0]["prompt"] = "② 보기"


def news(value="마을신문"):
    return {
        "blockId": "u01-news",
        "kind": "artifact-card",
        "payload": {
            "variant": "news-article",
            "title": "제목\n부제",
            "fields": [{"fieldId": "u01-news-f1", "label": "신문", "value": value}],
            "lines": [{"lineId": "u01-news-l1", "text": "가 나 다"}],
        },
    }


@case("v456-artifact-news-article", [])
def _(doc, vi, audio):
    page(doc, 27)["blocks"].append(news())
    vi["line:u01-news-l1"] = "dòng"


@case("v456-artifact-empty-field", ["SCHEMA"])
def _(doc, vi, audio):
    page(doc, 27)["blocks"].append(news(value=""))
    vi["line:u01-news-l1"] = "dòng"


@case("b09-unused-manifest-track", ["AUDIO_MANIFEST_UNUSED_TRACK"])
def _(doc, vi, audio):
    audio.append({
        "trackKey": "cd1-track-09",
        "label": "CD1 TRACK 09",
        "bookPage": 24,
        "cueIds": [],
        "mediaAssetId": None,
        "status": "pending",
    })


@case("b09-duplicate-manifest-track", ["AUDIO_MANIFEST_DUPLICATE"])
def _(doc, vi, audio):
    audio.append(dict(audio[0]))


@case("b26-missing-subtitle-heading-vi", ["VI_MISSING_REQUIRED_KEY"])
def _(doc, vi, audio):
    p = page(doc, 18)
    p["blocks"][0]["payload"]["subtitle"] = "부제"
    del vi[f"block:{p['blocks'][0]['blockId']}"]


@case("b26-missing-dialogue-line-vi", ["VI_MISSING_REQUIRED_KEY"])
def _(doc, vi, audio):
    page(doc, 20)["blocks"].append({
        "blockId": "u01-p20-dlg",
        "kind": "dialogue",
        "payload": {
            "speakers": [{"speakerId": "a", "name": "가"}],
            "lines": [{"lineId": "u01-p20-l1", "speakerId": "a", "text": "안녕하세요."}],
        },
    })


@case("b27-page-label-substring", ["PAGE_LABEL"])
def _(doc, vi, audio):
    page(doc, 17)["pageLabel"] = "117"


@case("question-without-vi", ["VI_MISSING_REQUIRED_KEY"])
def _(doc, vi, audio):
    del vi["itemPrompt:u01-p24-t01:u01-p24-t01-i1"]


def translate_questions(doc, vi):
    """Gives every printed question a translation, so a case fails only for what it breaks."""
    for pg in doc["pages"]:
        for b in pg["blocks"]:
            if not b["kind"].startswith("exercise-"):
                continue
            bid, payload = b["blockId"], b["payload"]
            if payload.get("prompt"):
                vi.setdefault(f"prompt:{bid}", "câu hỏi")
            for exercise in [b, *payload.get("parts", [])]:
                if exercise is not b and exercise.get("prompt"):
                    vi.setdefault(f"partPrompt:{bid}:{exercise['partId']}", "câu hỏi")
                if exercise["kind"] in ("exercise-match", "exercise-table"):
                    continue
                groups = exercise["payload"].get("groups") or []
                for group in groups:
                    if group.get("prompt"):
                        vi.setdefault(f"groupPrompt:{bid}:{group['groupId']}", "câu hỏi")
                for item in [*(exercise["payload"].get("items") or []), *(i for g in groups for i in g["items"])]:
                    if item.get("prompt") and not item.get("isContext"):
                        vi.setdefault(f"itemPrompt:{bid}:{item['itemId']}", "câu hỏi")


MARKER = ".memox-ebook-fixtures-owned"


def ensure_safe_out_root(out_root: pathlib.Path):
    if out_root.exists():
        if not out_root.is_dir():
            raise SystemExit(f"Refusing to write fixtures: {out_root} is not a directory")
        entries = list(out_root.iterdir())
        if entries and not (out_root / MARKER).exists():
            raise SystemExit(
                f"Refusing to delete/overwrite preexisting non-empty directory without {MARKER}: {out_root}"
            )
    else:
        out_root.mkdir(parents=True, exist_ok=True)
    (out_root / MARKER).write_text("owned-by-make-fixtures\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    out_root = pathlib.Path(args.out).resolve()
    ensure_safe_out_root(out_root)
    manifest = {}
    for name, (fn, expect, tolerate, warning_only) in CASES.items():
        doc, vi, audio = valid()
        if name == "question-without-vi":
            translate_questions(doc, vi)
            fn(doc, vi, audio)
        else:
            fn(doc, vi, audio)
            translate_questions(doc, vi)
        out = out_root / name / "unit-01"
        shutil.rmtree(out.parent, ignore_errors=True)
        out.mkdir(parents=True)
        for suffix, data in (("document", doc), ("vi.translations", vi), ("audio-tracks", audio)):
            (out / f"unit-01.{suffix}.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        manifest[name] = {"expect": expect, "tolerate": tolerate, "warningOnly": warning_only}
    (out_root / "expected.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    print(f"{len(CASES)} fixtures written to {out_root}")


if __name__ == "__main__":
    main()
