# 시험 열기 표식(lock.enc) 만들기 — 문항은 하나도 들어 있지 않다
#
#   python build_lock.py
#   python build_lock.py --pw <교사용 암호>      암호를 바꿀 때만
#
# 왜 필요한가 (2026-12-03 사용자 결정: 「시험만 잠금」):
#   컴활1급 필기 CBT 는 문항이 전부 자작이고 개념게임(comhwal) 저장소에 공개돼 있다.
#   그래서 다른 도구처럼 문항을 암호화해 숨기는 게 아니라, 「이번 주 학생 코드를 아는 학생만
#   시험(연습·실전·하프·과목별·오답)을 열게」 하는 문 역할이다. 배우기·자료·수업 슬라이드는 열어 둔다.
#   (문 역할이라 브라우저 개발자 도구로는 넘을 수 있다 — 문항 자체가 공개라 상관없다)
#
#   이 파일은 다른 잠금 도구와 같은 꼴로 암호마다 표식을 감싼다 —
#     교사용 1개   {"role":"teacher", "ms":시크릿, "prefix":...}  → 화면에 이번 주 학생 코드를 계산해 보여 줌
#     학생용 260주 {"role":"student", "nbf":월요일, "exp":다음 월요일}  → 그 주에만 열림
#     학기 교사   {"role":"teacher", "sem":"2027-1", "codes":{월요일:학생 코드}}  → 시크릿 없음, 그 학기만(_weekly/weekly.py)
#   감싼 것들은 순서를 섞어 어느 것이 교사용인지 알 수 없다. 기간은 암호문 안에 있다.
#
#   예전 teacher.enc(교사용만 들어 있던 표식)를 대신한다.
#   암호·시크릿은 _weekly/secret.json 의 것을 쓴다(모든 잠금 도구와 같은 코드).
#   암호를 이 스크립트에 적어 두지 말 것 - 공개 저장소에 그대로 남는다.
import io, os, json, base64, argparse, sys, secrets
from datetime import date
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "_weekly"))
import weekly                                   # 도구 공용 주간 코드
OUT = os.path.join(HERE, "lock.enc")
ITER = 200_000


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pw", help="교사용 암호(생략하면 _weekly/secret.json 의 것)")
    a = ap.parse_args()
    cfg = weekly.load()
    pw = a.pw or cfg.get("teacher_pw")
    if not pw:
        raise SystemExit("교사용 암호가 없습니다 - --pw 로 주거나 _weekly/secret.json 에 teacher_pw 를 넣으세요")
    start = date.fromisoformat(cfg["epoch"])
    nweeks = cfg["weeks"]

    salt = secrets.token_bytes(16)                       # salt 공유 → 열 때 PBKDF2 는 1회

    def derive(p):
        return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(p.encode("utf-8"))

    def wrap(p, info):
        iv = secrets.token_bytes(12)
        blob = AESGCM(derive(p)).encrypt(iv, json.dumps(info).encode("utf-8"), None)
        return {"iv": base64.b64encode(iv).decode(), "blob": base64.b64encode(blob).decode()}

    keys = [wrap(pw, {"role": "teacher", "label": "교사용", "exp": None,
                      "ms": cfg["secret"], "epoch": start.isoformat(), "weeks": nweeks,
                      "prefix": cfg["prefix"]})]
    print("  표식 감싸기 교사용 1개 + 학생용 %d주치 ..." % nweeks, end="", flush=True)
    sheet = weekly.weeks(cfg)
    for n, d0, d1, c in sheet:
        keys.append(wrap(c, {"role": "student", "label": d0.isoformat(),
                             "nbf": d0.isoformat(), "exp": d1.isoformat()}))
    sems = weekly.teacher_sems(cfg)                      # 학기 교사 코드 — 시크릿 없이 그 학기 학생 코드 표만
    for c, info in sems:
        keys.append(wrap(c, info))
    print(" 완료 (+ 학기 교사 코드 %d학기 %s ~ %s)" % (len(sems), sems[0][1]["sem"], sems[-1][1]["sem"]))
    secrets.SystemRandom().shuffle(keys)                 # 어느 것이 교사용인지 감춘다

    io.open(OUT, "w", encoding="utf-8").write(json.dumps({
        "v": 1, "cipher": "AES-GCM", "what": "시험 열기 표식 — 문항 없음",
        "build": secrets.token_hex(4),
        "kdf": {"name": "PBKDF2", "hash": "SHA-256", "iter": ITER, "salt": base64.b64encode(salt).decode()},
        "keys": keys,
    }))
    cur = weekly.this_week(cfg)
    print("  lock.enc 만듦 (%dKB) · 학생 코드 %d주치 %s ~ %s (도구 공용)"
          % (os.path.getsize(OUT) // 1024, nweeks, start, sheet[-1][2]))
    if cur:
        print("  이번 주 기간: %s ~ %s" % (cur[1], cur[2]))   # 코드 자체는 화면에 찍지 않는다


if __name__ == "__main__":
    main()
