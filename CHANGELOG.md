# Changelog

## V3.5.4 — 2026-12-31

- 刪除挑戰者改為頁面內兩段確認（按刪除→再按「確定刪除」），不再依賴瀏覽器 confirm 彈窗（部分 App 內建瀏覽器會擋下，導致按了沒反應）。
- 可以把挑戰者全部刪完；沒有挑戰者時首頁提示到家長區新增。
- 刪除時本機資料庫清除失敗也不會擋住名單移除。

## V3.5.3 — 2026-12-31

- 家長區每位挑戰者都顯示刪除按鈕（含只剩 1 位時）；刪除最後一位會清除其進度與錄音並重新建立全新的挑戰者 1。

## V3.5.2 — 2026-12-31

- 家長區可刪除挑戰者（至少保留 1 位）；刪除會一併清除該挑戰者的學習進度與錄音，並先跳出確認。

## V3.5.1 — 2026-12-31

- 「新增挑戰者」只放在家長區，首頁只保留選擇挑戰者。

## V3.5.0 — 2026-12-31

- 挑戰者人數改為預設 1 位，可在首頁或家長區新增，最多 4 位；每位各自獨立進度、速度與錄音。既有兩位孩子的進度會自動保留並顯示。

## V3.4.1 — 2026-12-31

- 修正提示直接顯示答案：拼字頁不再列出全部字母，答錯與提示不再顯示開頭字母串，句子填空在無法挖空時不再顯示完整例句；提示改為先聽聲音，拼字提示最多只給第一個字母。

## V3.4.0 — 2026-12-31
- Added Chinese text-to-speech for each word's Chinese meaning and example-sentence translation using the device zh-TW voice, alongside English word, collocation, and sentence playback. Chinese playback appears only after the answer is revealed.
- Removed backend labels and generic frame-legend explanations from learner-facing word pages.

## V3.3.2 — 2026-12-31
- Removed shadowing practice and upload-audio fallback per user request; in-page recording, replay, and delete remain.

## V3.3.1 — 2026-12-31
- Removed shadowing practice per user request; recording and upload-audio fallback remain.

## V3.3.0 — 2026-12-31
- Phone recording help: in-app-browser detection, copy-link button for Safari/Chrome, simpler microphone request, and upload-audio fallback for recordings made with the phone recorder.
- Network-first service worker and versioned assets so phones update instead of staying on old cached code; visible version label added.
- Every completed word now shows collocation and example sentence, including fast-forwarded known words; fixed example sentences that did not contain the exact target word.

## V3.2.0 — 2026-12-31
- More robust recording: supported-format detection, WAV fallback when MediaRecorder format is unavailable, tap again to stop, clearer microphone-permission guidance, and safer playback cleanup.
- Added no-recording shadowing practice with self-check, so speaking practice still works when the browser blocks the microphone.

## V3.1.0 — 2026-12-31
- Cleaner interface: page navigation, child selection, and series category/series selection now use dropdowns; detailed home stats are collapsed.
- After finishing a word, a clear “下一個單字” button continues directly to the next word instead of returning home; word detail pages also have previous/next word buttons.
- End-of-round screen can continue directly to the next word.
- No grade distinction: each child learns at their own pace, with new-word count adapted from accuracy, due reviews, and weak words; known words fast-forward for everyone.

## V3.0.0 — 2026-12-31
- Minimal revision into a series-based vocabulary trainer; original complete V2 preserved separately before revision.
- 2,022 learning units (from 2,027 source items after de-duplication) classified into ordered series across phonics, morphology, and semantic application; secondary tags do not duplicate progress.
- First series: short-a basic CVC (cat, hat, map, bag, fan, jam, cap, man, sad, bat).
- Daily training targets 60-70% current series and 30-40% mixed old-series review; grade 1 adds 3-5 new words, grade 3 adds 5-8 with known/unstable/new/pending diagnosis.
- Hint ladder (sound, then letters), learning-state labels, special-pronunciation and decomposition-type labels.
- Recordings remain on-device only in IndexedDB; JSON export/import retained and old v2 backups migrate on import. Legacy V1.2 preserved.

## Backup snapshot — 2026-11-17
- Recorded local inventory: website V0.1–V0.6 and V0.8; no V0.7 found.
- Recorded knowledge-base archives V0.1–V0.3; no V0.4 archive found.
- Preserved V0.6 as the requested baseline and V0.8 as the latest numbered local artifact.
- Static JavaScript syntax checks passed for V0.6 and V0.8. Full browser testing remains unverified.

## V0.6
- Standalone HTML baseline; previously delivered with Audio First middle-vowel questions.

## V0.8
- Latest numbered standalone HTML artifact found locally; includes an associated QA report. Static-only QA; not fully browser-tested.
## V2.0.0 — 2026-12-31
- Complete GitHub Pages edition: 2,022 learning units (from a 2,027-item source list after de-duplication).
- Two child profiles on one learning map; grade-3 fast diagnostic (known / unstable / new / pending).
- Daily tasks, spaced repetition, listen-first flow, phonics frames, spelling and sentence fill-in.
- Per-word latest recording (max 5s) stored on-device in IndexedDB; JSON export/import without recordings.
- PWA manifest and offline cache. Legacy V1.2 preserved as `legacy-v1.2.html`.
