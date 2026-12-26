# 3D 모형·라이브러리 출처와 라이선스

## Poly Haven — Dutch Ship Medium (CC0)
- 출처: https://polyhaven.com/a/dutch_ship_medium
- 라이선스: CC0 1.0 (퍼블릭 도메인, 상업 이용 가능, 표기 의무 없음) — https://polyhaven.com/license
- 쓰는 파일: `dutch_ship_medium/dutch_ship_medium.gltf`(재질·그림 참조를 뺀 사본), `dutch_ship_medium.bin`,
  `textures/dutch_ship_medium_{hull_diff,hull_arm,rigging_diff,sails_diff}_1k.jpg`
- 원본 묶음: `_src/polyhaven/` (다른 작업 세션이 내려받음. 라이선스는 Poly Haven 전체 정책이 CC0임에 근거 — 묶음 안에 별도 License 파일은 없음)
- 용도: 내 배·친구 배·적선(색만 바꿔 재사용). 돛은 js/sea3/dutch.js가 조각으로 나눠 접고 펴며, 위 돛·삼각돛·깃발은 코드로 덧붙임.
- `dutch_ship_medium_lite/`: 다른 세션이 만든 가벼운 판. 돛 그물이 합쳐져 돛 접기 처리와 맞지 않아 쓰지 않음.

## Kenney — Pirate Kit 2.1 (CC0)
- 출처: https://kenney.nl/assets/pirate-kit
- 라이선스: Creative Commons Zero (CC0) — 동봉 `_src/kenney_pirate-kit/License.txt` 확인
- 쓰는 파일: `palm-bend.glb`, `palm-straight.glb`, `palm-detailed-bend.glb`, `palm-detailed-straight.glb`,
  `rocks-a.glb`, `rocks-b.glb`, `rocks-c.glb`, `grass-plant.glb`, `ship-wreck.glb`,
  `cannon.glb`, `barrel.glb`, `crate.glb`, `chest.glb`, `Textures/colormap.png`
- 용도: 섬의 야자나무·풀, 암초 바위, 난파선, (절차적 범선을 쓸 때) 갑판 소품.

## three.js r188 (MIT)
- 출처: https://www.npmjs.com/package/three (0.188.0, jsDelivr에서 내려받음)
- 위치: `vendor/three/` (LICENSE 동봉). examples/jsm 파일은 import 경로만 상대 경로로 바꿈.

## Chest with Gold (CC0 1.0)
- 출처: Quaternius, https://poly.pizza/m/haqf9qoiOG (`assets/free/polypizza_sea/chest_with_gold.glb`을 복사)
- 위치: `chest-gold.glb` — 열쇠 섬 도착 장면의 보물 상자. 재질 색을 꼭짓점 색으로 구워 쓴다.
