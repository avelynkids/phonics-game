# Phonics Learning V1.0 QA 測試報告

- 更新日期：2026-12-23
- 測試版本：V1.0（開發候選版）
- 基礎版本：V0.9.1 凍結基準
- 程式檔：`Phonics_Learning_V1.0.html`
- V1.0 SHA-256：`6a1e42222fb2ef06a50eefdf8f2cd61e5091d7fd502f56f857a0c6b4f99690ec`
- V0.9.1 SHA-256：`8b9a845ef88e2714302c999d4ff1f21c2f9ed67ea29369c1f8efecd6e867f153`

## 核心規則

1. 共 8 課，每課 50 題。
2. 每次學習 10 題。
3. 每課題庫隨機排列後分為五組，每組 10 題；同一課前五次不重複抽題。
4. 同一課完成五次，且五次合計涵蓋該課所有題型，才解鎖下一課。
5. 每課進度分開保存；首頁顯示最近一次完成的學習紀錄。
6. 進行中的 10 題 session 會保存題目清單、目前題號、作答／提示統計及是否已答對；重新進入同一課可接續該次學習。
7. 匯出格式為 schema 1.3；匯入程式接受 1.0、1.1、1.2、1.3。
8. V0.9.1 舊統計與 XP 保留；舊版已完成課程不直接視為新版五次學習完成，晉級由新版課程進度重新計算。

## 2026-12-23 本輪獨立檢查

| 檢查項目 | 結果 | 檢查方式／限制 |
|---|---|---|
| HTML 內 JavaScript 語法 | 通過 | 抽出完整 inline script，以 Node.js `--check` 檢查 |
| 題庫生成 | 通過 | 執行題庫建立程式，確認 8 課均產生 50 題 |
| 題目識別碼 | 通過 | 每課 Q001–Q050 連續且唯一 |
| 五次分組 | 通過 | 逐課檢查 50 題可切成五組、每組 10 題 |
| 不重複抽題 | 通過 | 五組合併後每課仍為 50 個唯一題目 |
| 題型完整覆蓋 | 通過 | 五組合併涵蓋該課題庫中所有題型；各課題型數為 6 或 7 種 |
| 舊資料正規化函式 | 靜態／函式檢查 | 確認正規化函式保留既有 XP、完成清單、歷史紀錄及統計欄位；未完成實際瀏覽器匯入測試 |
| 凍結基準保護 | 通過 | V0.9.1 檔案 SHA-256 與既有 QA 紀錄一致，未修改原始檔 |

## 每課題型數量

| 課程 | 題型數量分布 |
|---|---|
| 001 | choice 18、listen 8、pictureChoice 8、pictureBuild 8、listenEnding 7、listenInitial 1 |
| 002 | pictureChoice 9、choice 1、listen 8、pictureBuild 8、listenVowel 8、listenEnding 8、listenInitial 8 |
| 003 | listen 9、choice 9、pictureChoice 8、pictureBuild 8、listenInitial 8、listenEnding 8 |
| 004 | choice 18、listen 8、pictureChoice 8、pictureBuild 8、listenEnding 7、listenInitial 1 |
| 005 | pictureBuild 10、listen 8、pictureChoice 8、listenInitial 8、listenEnding 8、listenVowel 8 |
| 006 | choice 10、listen 8、pictureChoice 8、pictureBuild 8、listenVowel 8、listenEnding 8 |
| 007 | choice 2、listen 8、pictureChoice 8、pictureBuild 8、listenVowel 8、listenEnding 8、listenInitial 8 |
| 008 | choice 2、listen 8、pictureChoice 8、pictureBuild 8、listenInitial 8、listenInitialTransfer 8、listenEnding 8 |

## 尚未完成的實測

- Windows Edge 真實語音播放及語音失敗情境。
- 真實瀏覽器中完成五次、跨課解鎖的端到端操作。
- LocalStorage 關閉重開後保存與恢復的實機測試。
- JSON 1.0／1.1／1.2／1.3 匯入及 1.3 匯出端到端測試。
- 手機、平板觸控與兒童可理解性驗收。

## 瀏覽器測試環境狀況

本工作環境的 Chromium headless 啟動後持續逾時，連簡單的靜態測試頁也無法輸出 DOM。因此本報告不宣稱瀏覽器畫面或互動端到端測試通過；此限制是目前測試環境問題，不代表已證明程式在 Edge 有錯或無錯。

## 已知限制與注意事項

- 中途恢復目前保存題目清單、目前題號、作答次數、提示次數及已答對狀態；拼字題尚未送出檢查前已選取的字母排列不會保存，重新開啟後需重新選字母。
- 中途恢復流程已寫入程式，但尚未完成真實瀏覽器端到端測試，仍需驗收確認統計與 XP 不會重複累加。
- 語音功能依賴瀏覽器及作業系統的 Web Speech Synthesis 支援。
- LocalStorage 資料僅保存在目前瀏覽器／裝置，不會自動跨裝置同步；清除瀏覽資料可能造成進度遺失，重要進度請定期匯出 JSON。

## 結論

V1.0 的題庫生成、每課 50 題、五次各 10 題、不重複抽題、題型完整覆蓋及 JavaScript 語法已完成可重現的程式層檢查。課程晉級與 session 恢復程式已存在，但尚未完成真實瀏覽器端到端驗收。故目前定位為**開發候選版，尚未正式驗收**。