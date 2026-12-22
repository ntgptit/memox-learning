"""Build synthetic fixtures for tools/ebook-pipeline/reconcile-appendix.ts. Placeholder strings only (EB8).

Usage: python make.py --out <dir>
"""
import argparse
import importlib.util
import json
import pathlib
import shutil

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("mf", HERE.parent / "fixtures" / "make-fixtures.py")
mf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mf)


def order(bid):
    return {
        "blockId": bid,
        "kind": "exercise-order",
        "exerciseVersion": 1,
        "payload": {
            "prompt": "문제",
            "items": [
                {
                    "itemId": f"{bid}-i1",
                    "tokens": [{"optionId": f"{bid}-a", "text": "가"}, {"optionId": f"{bid}-b", "text": "나"}],
                    "correctOrders": [[f"{bid}-a", f"{bid}-b"]],
                }
            ],
        },
    }


def match(bid):
    return {
        "blockId": bid,
        "kind": "exercise-match",
        "exerciseVersion": 1,
        "payload": {
            "prompt": "문제",
            "leftItems": [{"itemId": f"{bid}-l{i}", "label": "가"} for i in (1, 2)],
            "rightOptions": [{"optionId": f"{bid}-r{i}", "label": "나"} for i in (1, 2)],
            "pairs": [{"itemId": f"{bid}-l{i}", "optionId": f"{bid}-r{i}"} for i in (1, 2)],
        },
    }


def fill(bid):
    return {
        "blockId": bid,
        "kind": "exercise-fill",
        "exerciseVersion": 1,
        "payload": {"prompt": "문제", "items": [{"itemId": f"{bid}-i1", "promptBefore": "가", "acceptedAnswers": ["나"]}]},
    }


def write(bid, sample=True):
    item = {"itemId": f"{bid}-i1", "prompt": "문제"}
    if sample:
        item["sampleAnswer"] = "가 나 다"
    return {"blockId": bid, "kind": "exercise-write", "exerciseVersion": 1, "payload": {"prompt": "문제", "items": [item]}}


def gallery(bid):
    return {"blockId": bid, "kind": "illustration-gallery", "payload": {"items": [{"itemId": f"{bid}-g1", "assetId": "b3-fixture-01", "alt": "그림", "caption": "가"}]}}


def glossary(bid, n):
    return {"blockId": bid, "kind": "glossary-box", "payload": {"entries": [{"vocabId": f"{bid}-v{i}", "term": "가나"} for i in range(1, n + 1)]}}


def vocab_grid(bid, n):
    return {"blockId": bid, "kind": "vocab-grid", "payload": {"entries": [{"vocabId": f"{bid}-v{i}", "term": "가나"} for i in range(1, n + 1)]}}


INDEX = [[18], [18], [18], [34], [34], [34, 52], [52, 70], [70, 270], [90]]
INDEX_OVERRIDE = {}
OMISSIONS = {}


def valid():
    doc, vi, audio = mf.valid()
    mf.page(doc, 18)["blocks"].append(vocab_grid("u01-p18-grid", 3))
    mf.page(doc, 34)["blocks"].append(glossary("u01-p34-glo", 3))
    vi.update({f"vocab:u01-p18-grid-v{i}": "từ" for i in (1, 2, 3)})
    vi.update({f"vocab:u01-p34-glo-v{i}": "từ" for i in (1, 2, 3)})
    reading = mf.page(doc, 28)["blocks"]
    reading += [order("u01-p28-ord"), match("u01-p28-mat"), fill("u01-p28-fil")]
    culture = mf.page(doc, 33)
    assert culture["pageKind"] == "culture"
    culture["blocks"] += [write("u01-p33-q"), gallery("u01-p33-gal")]
    vi["prompt:u01-p33-q"] = "câu hỏi"
    vi["itemPrompt:u01-p33-q:u01-p33-q-i1"] = "câu hỏi con"
    vi["item:u01-p33-gal-g1"] = "chú thích"
    return doc, vi, audio


def case_missing_sample():
    doc, vi, audio = valid()
    mf.page(doc, 30)["blocks"].append(write("u01-p30-w", sample=False))
    return doc, vi, audio, None


def case_no_answer_exempt():
    doc, vi, audio = valid()
    mf.page(doc, 30)["blocks"].append(write("u01-p30-w", sample=False))
    return doc, vi, audio, "u01-p30-w\n"


def case_untranslated_culture():
    doc, vi, audio = valid()
    del vi["prompt:u01-p33-q"]
    return doc, vi, audio, None


def case_untranslated_culture_subquestion():
    doc, vi, audio = valid()
    q = next(b for b in mf.page(doc, 33)["blocks"] if b["blockId"] == "u01-p33-q")
    q["payload"]["items"] = [{"itemId": f"u01-p33-q-{s}", "prompt": "문제", "sampleAnswer": "가 나 다"} for s in "ab"]
    del vi["itemPrompt:u01-p33-q:u01-p33-q-i1"]
    vi["itemPrompt:u01-p33-q:u01-p33-q-a"] = "câu hỏi con"
    return doc, vi, audio, None


def case_vocab_count_mismatch():
    doc, vi, audio = valid()
    glo = next(b for b in mf.page(doc, 34)["blocks"] if b["blockId"] == "u01-p34-glo")
    glo["payload"]["entries"].pop()
    return doc, vi, audio, None


def case_vocab_box_padded_with_basic_words():
    doc, vi, audio = valid()
    glo = next(b for b in mf.page(doc, 34)["blocks"] if b["blockId"] == "u01-p34-glo")
    glo["payload"]["entries"] += [{"vocabId": f"u01-p34-glo-v{i}", "term": "가나"} for i in (4, 5, 6)]
    vi.update({f"vocab:u01-p34-glo-v{i}": "từ" for i in (4, 5, 6)})
    return doc, vi, audio, None


def case_vocab_multi_page_not_counted():
    INDEX_OVERRIDE["vocab-multi-page-entry-required"] = [e for e in INDEX if e != [34, 52]]
    return (*valid(), None)


MISPRINT = [e if i != 3 else [3] for i, e in enumerate(INDEX)]
CORRECTION = {"entry": 3, "where": "fixture col 1 row 4", "printed": [3], "corrected": [34], "evidence": "tr.34"}


def case_vocab_misprint_corrected():
    INDEX_OVERRIDE["vocab-misprint-corrected"] = {"entries": MISPRINT, "corrections": [CORRECTION]}
    return (*valid(), None)


def case_vocab_misprint_uncorrected():
    INDEX_OVERRIDE["vocab-misprint-uncorrected"] = {"entries": MISPRINT}
    return (*valid(), None)


def case_vocab_correction_mismatch():
    INDEX_OVERRIDE["vocab-correction-mismatch"] = {"entries": MISPRINT, "corrections": [dict(CORRECTION, printed=[30])]}
    return (*valid(), None)


def case_vocab_index_missing():
    INDEX_OVERRIDE["vocab-index-missing"] = None
    return (*valid(), None)


def with_extra_terms(terms):
    doc, vi, audio = valid()
    glo = next(b for b in mf.page(doc, 34)["blocks"] if b["blockId"] == "u01-p34-glo")
    for i, t in enumerate(terms, start=4):
        glo["payload"]["entries"].append({"vocabId": f"u01-p34-glo-v{i}", "term": t})
        vi[f"vocab:u01-p34-glo-v{i}"] = "từ"
    return doc, vi, audio


def case_index_omission_listed():
    OMISSIONS["vocab-index-omission-listed"] = {"terms": ["다라", "마바"], "evidence": "fixture: not in index scans"}
    return (*with_extra_terms(["다라", "마바"]), None)


def case_index_omission_not_in_box():
    OMISSIONS["vocab-index-omission-not-in-box"] = {"terms": ["사아"], "evidence": "fixture"}
    return (*with_extra_terms(["다라"]), None)


def case_index_omission_duplicate():
    OMISSIONS["vocab-index-omission-duplicate"] = {"terms": ["다라", "다라"], "evidence": "fixture"}
    return (*with_extra_terms(["다라", "마바"]), None)


def case_index_omission_no_evidence():
    OMISSIONS["vocab-index-omission-no-evidence"] = {"terms": ["다라"]}
    return (*with_extra_terms(["다라"]), None)


def case_index_omission_unlisted():
    return (*with_extra_terms(["다라", "마바"]), None)


def case_missing_track_cue():
    doc, vi, audio = valid()
    pg = mf.page(doc, 25)
    pg["blocks"] = [b for b in pg["blocks"] if not b["blockId"].endswith("-t04")]
    return doc, vi, audio, None


def case_ungraded_items():
    doc, vi, audio = valid()
    blocks = mf.page(doc, 30)["blocks"]
    blocks += [mf.survey(), mf.open_fill(), mf.set_with_table()]
    blocks[-2]["payload"]["items"][0]["segments"][1].pop("sampleAnswer")
    mf.set_vi(vi)
    return doc, vi, audio, None


def case_ungraded_write_part_without_sample():
    doc, vi, audio = valid()
    s = mf.set_with_table()
    s["payload"]["parts"].append({"partId": "pa3", "kind": "exercise-write", "prompt": "문제", "payload": {"items": [{"itemId": "u01-set-w1", "prompt": "문제"}]}})
    mf.page(doc, 30)["blocks"].append(s)
    mf.set_vi(vi)
    vi["partPrompt:u01-set:pa3"] = "đề"
    return doc, vi, audio, None


def case_blank_culture_translation():
    doc, vi, audio = valid()
    vi["prompt:u01-p33-q"] = "   "
    return doc, vi, audio, None


CASES = {
    "valid": (lambda: (*valid(), None), []),
    "ungraded-items": (case_ungraded_items, []),
    "ungraded-write-part-without-sample": (case_ungraded_write_part_without_sample, ["answersGaps"]),
    "no-answer-exempt": (case_no_answer_exempt, []),
    "missing-sample-answer": (case_missing_sample, ["answersGaps"]),
    "untranslated-culture": (case_untranslated_culture, ["cultureGaps"]),
    "blank-culture-translation": (case_blank_culture_translation, ["cultureGaps"]),
    "missing-track-cue": (case_missing_track_cue, ["tracksGaps"]),
    "untranslated-culture-subquestion": (case_untranslated_culture_subquestion, ["cultureGaps"]),
    "vocab-count-mismatch": (case_vocab_count_mismatch, ["vocabGaps"]),
    "vocab-box-padded-with-basic-words": (case_vocab_box_padded_with_basic_words, ["vocabGaps"]),
    "vocab-multi-page-entry-required": (case_vocab_multi_page_not_counted, ["vocabGaps"]),
    "vocab-index-missing": (case_vocab_index_missing, ["vocabGaps"]),
    "vocab-misprint-corrected": (case_vocab_misprint_corrected, []),
    "vocab-misprint-uncorrected": (case_vocab_misprint_uncorrected, ["vocabGaps"]),
    "vocab-correction-mismatch": (case_vocab_correction_mismatch, ["vocabGaps"]),
    "vocab-index-omission-listed": (case_index_omission_listed, []),
    "vocab-index-omission-unlisted": (case_index_omission_unlisted, ["vocabGaps"]),
    "vocab-index-omission-not-in-box": (case_index_omission_not_in_box, ["vocabGaps"]),
    "vocab-index-omission-duplicate": (case_index_omission_duplicate, ["vocabGaps"]),
    "vocab-index-omission-no-evidence": (case_index_omission_no_evidence, ["vocabGaps"]),
}


MARKER = ".memox-ebook-reconcile-fixtures-owned"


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
    (out_root / MARKER).write_text("owned-by-reconcile-make\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    out_root = pathlib.Path(args.out).resolve()
    ensure_safe_out_root(out_root)
    expected = {}
    for name, (build, gaps) in CASES.items():
        shutil.rmtree(out_root / name, ignore_errors=True)
        doc, vi, audio, no_answer = build()
        d = out_root / name / "unit-01"
        d.mkdir(parents=True)
        (d / "unit-01.document.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
        (d / "unit-01.vi.translations.json").write_text(json.dumps(vi, ensure_ascii=False, indent=1), encoding="utf-8")
        (d / "unit-01.audio-tracks.json").write_text(json.dumps(audio, ensure_ascii=False, indent=1), encoding="utf-8")
        if no_answer:
            (d / "no-answer.txt").write_text(no_answer, encoding="utf-8")
        if name in OMISSIONS:
            (d / "index-omissions.json").write_text(json.dumps(OMISSIONS[name], ensure_ascii=False), encoding="utf-8")
        index = INDEX_OVERRIDE.get(name, INDEX)
        if index is not None:
            body = index if isinstance(index, dict) else {"entries": index}
            (out_root / name / "vocab-index.json").write_text(json.dumps(body), encoding="utf-8")
        expected[name] = gaps
    tracks = [{"trackKey": f"cd1-track-{t:02d}", "chapter": 1, "page": p} for t, p in mf.TRACK_PAGES.items()]
    (out_root / "track-map.json").write_text(json.dumps({"tracks": tracks}, indent=1), encoding="utf-8")
    (out_root / "expected.json").write_text(json.dumps(expected, indent=1), encoding="utf-8")
    print(f"{len(CASES)} cases written to {out_root}")


if __name__ == "__main__":
    main()
