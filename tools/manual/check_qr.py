# 만든 결과의 QR 코드가 사이트 주소로 읽히는지 본다. make.cjs가 부른다.
# 쓰는 법: python3 check_qr.py 결과폴더 주소
# QR 코드가 든 인스타 카드(QR_CARD번, 맨 끝의 '시작하는 법')와 PDF 두 가지의 첫 쪽(표지)을 읽는다. PDF는 poppler의 pdftoppm으로 그림을 만든다.
# OpenCV(cv2)가 없으면 건너뛰고 0으로 끝난다. pdftoppm이 없으면 PDF만 건너뛴다.
import pathlib, shutil, subprocess, sys, tempfile

out, url = pathlib.Path(sys.argv[1]), sys.argv[2]
QR_CARD = 8  # QR 코드가 든 카드의 번호. ig.py에서 카드 순서를 바꾸면 함께 고친다
try:
    import cv2
    import numpy as np
except ImportError:
    print('QR 확인: OpenCV(cv2)가 없어 건너뛴다')
    sys.exit(0)


def read(png):
    # 한글 파일 이름 때문에 cv2.imread 대신 바이트로 읽는다
    img = cv2.imdecode(np.fromfile(str(png), dtype=np.uint8), cv2.IMREAD_COLOR)
    text, _, _ = cv2.QRCodeDetector().detectAndDecode(img)
    return text


targets = [(f'인스타 카드 {QR_CARD}', out / 'instagram' / f'메모지-소개-{QR_CARD:02d}.png')]
tmp = pathlib.Path(tempfile.mkdtemp())
if shutil.which('pdftoppm'):
    for pdf in sorted(out.glob('*.pdf')):
        prefix = tmp / pdf.stem
        subprocess.run(['pdftoppm', '-png', '-r', '200', '-f', '1', '-l', '1', str(pdf), str(prefix)], check=True)
        targets += [(f'{pdf.name} 표지', p) for p in tmp.glob(f'{pdf.stem}*.png')]
else:
    print('QR 확인: pdftoppm이 없어 PDF는 건너뛴다')

bad = 0
for name, png in targets:
    text = read(png)
    ok = text == url
    bad += not ok
    print(f'QR 확인: {name} → {text or "(읽지 못함)"}', '' if ok else '  ✗')
shutil.rmtree(tmp, ignore_errors=True)
sys.exit(1 if bad else 0)
