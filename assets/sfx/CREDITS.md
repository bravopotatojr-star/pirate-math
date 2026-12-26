# 소리 출처 (assets/sfx)

원본은 `assets/free/`에 그대로 있고, 여기 파일은 ffmpeg로 mp3(128k, 스테레오)로 바꾸며 자르기·섞기·음량 맞춤을 한 것입니다.
라이선스 원문 확인 기록은 `assets/free/LICENSES.md`에 있습니다.

## 표기 의무가 있는 소리 (CC BY 4.0) — 게임 크레딧에 꼭 적을 것

**JC Sounds — "JC Sounds - Pirate Pack Vol 1"**, CC BY 4.0, https://opengameart.org/content/jc-sounds-pirate-pack-vol-1 (수정함: 자르기, 섞기, 음량 조절, mp3 변환)

| 파일 | 원본 |
|---|---|
| amb_sea_storm.mp3 | Ambiences (Loops)/amb_sea_storm_water_layer.wav |
| amb_creak.mp3 | Ambiences (Loops)/amb_deck_creaks.wav |
| sfx_rope.mp3 | Misc Sfx/sfx_rope_pull_01.wav |
| sfx_click.mp3 | Misc Sfx/sfx_coin_clink_02.wav |
| sfx_dial.mp3 | Misc Sfx/sfx_compass_clicks_01.wav + 03.wav |
| sfx_page.mp3 | Misc Sfx/sfx_map_handle_01.wav |
| sfx_star.mp3 | Misc Sfx/sfx_coin_clink_03.wav + (CC0) bell_ding2.wav |
| sfx_unlock.mp3 | Misc Sfx/sfx_chest_open.wav + sfx_coin_spill_03.wav |
| sfx_success.mp3 | Misc Sfx/sfx_coin_spill_01.wav + (CC0) bell_ding3.wav |
| sfx_fail.mp3 | Misc Sfx/sfx_splash_01.wav + (CC0) water_splash-01.flac, tree_creak.ogg + 합성 북 |
| sfx_geyser.mp3 | Misc Sfx/sfx_splash_02.wav + (CC0) water_splash-04.flac |

**Work With Sounds / Museum of Municipal Engineering — "WWS ShipSodekshipsbell"** (증기선 Sołdek의 배 종), CC BY 4.0, https://commons.wikimedia.org/wiki/File:WWS_ShipSodekshipsbell.ogg (수정함: 한 번 치는 부분만 자름)

| 파일 | 원본 |
|---|---|
| sfx_bell.mp3 | WWS_ShipSodekshipsbell.ogg 2.93~5.30초 |

## 표기 의무가 없는 소리 (CC0 / 퍼블릭 도메인)

| 파일 | 원본 | 작가·출처 |
|---|---|---|
| amb_sea_calm.mp3 | oga_waves_cc0 파도 8개를 이어 붙임 | jasinski, transitking 녹음 / qubodup 올림, CC0, OpenGameArt |
| sfx_gull.mp3, sfx_gull2.mp3, sfx_gull3.mp3 | Seagull_Ambient_1 / Big_Ambient_2 / Ambient_5+4 | Rango Mango, CC0, OpenGameArt |
| sfx_cannon.mp3, sfx_hit.mp3, sfx_splash.mp3, sfx_debris.mp3 | oga_battle_at_sea_cc0 (debris = cannon_hit_wall_no_splash.ogg) | Thimras, CC0, OpenGameArt |
| sfx_creak.mp3, sfx_miss.mp3(+합성 북) | tree_creak.ogg | AntumDeluge, CC0, OpenGameArt |
| sfx_buoy.mp3 | bell_ding1.wav | PWL, CC0, OpenGameArt |
| sfx_whale.mp3 | commons_whale_pd | 미국 국립공원관리청(NPS), 퍼블릭 도메인 |

## 직접 만든 소리

| 파일 | 만든 방법 |
|---|---|
| amb_wash.mp3 (선체 물살), sfx_sail.mp3, sfx_sail2.mp3 (돛 펄럭임), sfx_cheer.mp3 (선원 환호) | 로컬 GPU의 MOSS-SoundEffect v2로 생성 |
| sfx_radio.mp3 | 이전 판에서 만든 것 그대로 (지금은 쓰이지 않음) |
| sfx_miss·sfx_fail의 낮은 북 | ffmpeg로 합성 |
| 바람·비·천둥·선체 충격·대포 저음·나팔·글자 소리·작은 종·조타 화음·긴장음·되감기·고르기·스침·보물 반짝임 | 실행 중 WebAudio로 합성 (js/audio.js) |
