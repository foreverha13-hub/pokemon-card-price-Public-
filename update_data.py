#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""포켓몬 카드 시세 도감(data/cards.json)을 TCGdex + 환율로 갱신한다.

- data/cards.json 의 모든 카드 id 에 대해 TCGdex v2 API 에서 TCGplayer(USD)·Cardmarket(EUR) 시세를 다시 읽어
  usd / eur 를 교체한다. 실패한 카드는 이전 값을 그대로 둔다(기존 캐시 유지).
- open.er-api.com 에서 USD/KRW · EUR/KRW 환율을 새로 읽는다.
- 한글판 참고가(kr)와 나머지 필드는 건드리지 않는다.
- 표준 라이브러리만 사용한다(requests 불필요).

사용:
  python3 update_data.py             # 갱신 후 data/cards.json 저장
  python3 update_data.py --dry-run   # 결과만 출력하고 저장하지 않음

종료 코드: 0 = 갱신 성공(일부 카드 실패 포함), 2 = 아무 것도 갱신하지 못함(파일 유지)
"""
import argparse
import json
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
CARDS = ROOT / "data" / "cards.json"
BASE = "https://api.tcgdex.net/v2/en/cards/"
FX_URL = "https://open.er-api.com/v6/latest/USD"
UA = {"User-Agent": "pokemon-card-price-webapp/1.0 (+static-site daily updater)"}
KST = timezone(timedelta(hours=9))
MONTHS = {"Jan": "01", "Feb": "02", "Mar": "03", "Apr": "04", "May": "05", "Jun": "06",
          "Jul": "07", "Aug": "08", "Sep": "09", "Oct": "10", "Nov": "11", "Dec": "12"}


def get_json(url, timeout=12):
    req = Request(url, headers=UA)
    with urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def _num(v):
    return v if isinstance(v, (int, float)) else None


def extract_prices(d):
    """TCGdex 카드 상세 -> (usd, eur). 앱 normalize_card 와 같은 규칙."""
    pr = d.get("pricing") or {}
    tp = pr.get("tcgplayer") or {}
    cm = pr.get("cardmarket") or {}
    variants = {k: v for k, v in tp.items() if isinstance(v, dict)}
    usd = None
    pick = None
    for key in ("holofoil", "reverse-holofoil", "normal", "1stEditionHolofoil", "1stEditionNormal", "unlimitedHolofoil"):
        v = variants.get(key)
        if v and _num(v.get("marketPrice")) is not None:
            pick = (key, v)
            break
    if pick is None:
        for key, v in variants.items():
            if _num(v.get("marketPrice")) is not None:
                pick = (key, v)
                break
    if pick:
        key, v = pick
        usd = {
            "market": _num(v.get("marketPrice")), "low": _num(v.get("lowPrice")), "mid": _num(v.get("midPrice")),
            "high": _num(v.get("highPrice")), "variant": key,
            "updated": ((tp.get("updated") or "")[:10]) or None,
        }
    eur = None
    if cm and (_num(cm.get("trend")) is not None or _num(cm.get("avg")) is not None):
        eur = {
            "trend": _num(cm.get("trend")), "avg": _num(cm.get("avg")), "low": _num(cm.get("low")),
            "avg1": _num(cm.get("avg1")), "avg7": _num(cm.get("avg7")), "avg30": _num(cm.get("avg30")),
            "updated": ((cm.get("updated") or "")[:10]) or None,
        }
    return usd, eur


def work(card_id):
    d = get_json(BASE + quote(card_id, safe=""))
    return extract_prices(d)


def fetch_fx():
    fx = get_json(FX_URL, timeout=8)
    rates = fx.get("rates") or {}
    if fx.get("result") != "success" or not rates.get("KRW") or not rates.get("EUR"):
        raise RuntimeError("bad fx payload")
    krw = float(rates["KRW"])
    eur = float(rates["EUR"])
    stamp = fx.get("time_last_update_utc") or ""
    m = re.search(r"(\d{1,2}) (\w{3}) (\d{4})", stamp)
    date_s = (f"{m.group(3)}-{MONTHS.get(m.group(2), '01')}-{int(m.group(1)):02d}" if m
              else datetime.now(KST).strftime("%Y-%m-%d"))
    return {"usd_krw": round(krw, 4), "eur_krw": round(krw / eur, 4), "updated_at": date_s, "source": "open.er-api.com"}


def main(argv=None):
    ap = argparse.ArgumentParser(description="Refresh TCGdex prices + FX into data/cards.json")
    ap.add_argument("--dry-run", action="store_true", help="do not write data/cards.json")
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args(argv)

    t0 = time.time()
    doc = json.loads(CARDS.read_text("utf-8"))
    cards = doc.get("cards") or []
    ids = [c["id"] for c in cards if isinstance(c, dict) and c.get("id")]
    by_id = {c["id"]: c for c in cards if isinstance(c, dict) and c.get("id")}

    refreshed, failed = 0, 0
    errors = []
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as ex:
        futs = {ex.submit(work, cid): cid for cid in ids}
        for fut in as_completed(futs):
            cid = futs[fut]
            try:
                usd, eur = fut.result()
            except Exception as e:
                failed += 1
                if len(errors) < 5:
                    errors.append("%s: %s" % (cid, str(e)[:80]))
                continue
            if usd is None and eur is None:
                failed += 1
                continue
            if usd is not None:
                by_id[cid]["usd"] = usd
            if eur is not None:
                by_id[cid]["eur"] = eur
            refreshed += 1

    rate_ok = False
    try:
        rates = fetch_fx()
        rate_ok = True
    except Exception as e:
        rates = doc.get("rates")
        errors.append("fx: " + str(e)[:80])

    summary = {
        "ok": refreshed > 0 or rate_ok,
        "refreshed": refreshed, "failed": failed, "rate_ok": rate_ok,
        "seconds": round(time.time() - t0, 1),
        "cards": len(ids), "errors": errors,
    }
    if not summary["ok"]:
        summary["message"] = "TCGdex·환율 응답이 없어 기존 데이터를 유지했어요."
        print(json.dumps(summary, ensure_ascii=False))
        return 2

    now = datetime.now(KST).isoformat(timespec="seconds")
    doc["updated_at"] = now
    if rate_ok:
        doc["rates"] = rates
    doc["total"] = len(cards)
    doc["korean_count"] = sum(1 for c in cards if isinstance(c, dict) and c.get("kr"))
    doc["last_refresh"] = {"at": now, "refreshed": refreshed, "failed": failed, "rate_ok": rate_ok,
                           "seconds": round(time.time() - t0, 1)}
    summary["updated_at"] = now
    summary["rates"] = doc.get("rates")

    if not args.dry_run:
        tmp = CARDS.with_name(CARDS.name + ".tmp")
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")
        os.replace(tmp, CARDS)
    print(json.dumps(summary, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
