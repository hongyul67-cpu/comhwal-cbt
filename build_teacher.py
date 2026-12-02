# 교사 확인용 작은 파일(teacher.enc) 만들기 — 문항은 하나도 들어 있지 않다
#
#   python build_teacher.py
#   python build_teacher.py --pw <교사용 암호>      암호를 바꿀 때만
#
# 왜 필요한가:
#   컴활1급 필기 CBT 는 문항이 전부 자작이라 잠금이 없다. 그래서 다른 도구처럼
#   「교사 암호로 열었나」를 가릴 방법이 없었다. 교사용 시험지 PDF 단추를
#   교사에게만 보이려고, 교사 암호로만 풀리는 작은 표식 {"role":"teacher"} 을 만든다.
#   화면은 공용 저장 칸(hong_pw_v1)이나 입력한 암호로 이 파일을 풀어 보고,
#   풀리면 교사로 본다. 학생 주간 코드는 넣지 않는다 — 학생에게는 단추가 필요 없다.
#
#   암호는 _weekly/secret.json 의 teacher_pw 를 쓴다(모든 잠금 도구와 같은 암호).
#   암호를 이 스크립트에 적어 두지 말 것 - 공개 저장소에 그대로 남는다.
import io, os, json, base64, argparse, sys, secrets
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "_weekly"))
import weekly
OUT = os.path.join(HERE, "teacher.enc")
ITER = 200_000

ap = argparse.ArgumentParser()
ap.add_argument("--pw", help="교사용 암호(생략하면 _weekly/secret.json 의 것)")
a = ap.parse_args()
pw = a.pw or weekly.load()["teacher_pw"]

salt = secrets.token_bytes(16)
kek = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(pw.encode("utf-8"))
iv = secrets.token_bytes(12)
blob = AESGCM(kek).encrypt(iv, json.dumps({"role": "teacher", "label": "교사용", "exp": None}).encode("utf-8"), None)

io.open(OUT, "w", encoding="utf-8").write(json.dumps({
    "v": 1, "cipher": "AES-GCM", "what": "교사 확인용 표식 — 문항 없음",
    "kdf": {"name": "PBKDF2", "hash": "SHA-256", "iter": ITER, "salt": base64.b64encode(salt).decode()},
    "keys": [{"iv": base64.b64encode(iv).decode(), "blob": base64.b64encode(blob).decode()}],
}))
print("teacher.enc 만듦 (%d바이트)" % os.path.getsize(OUT))
