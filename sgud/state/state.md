# 狀態

本檔為已開發功能之現況(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本);規則帳本(`sgud/rule/rulebook.md`)為藍圖,兩者比對即知尚未做到者.只記現況,過程寫入`sgud/exp/experience.md`.

## 版本與最近驗證

- `package.json` version 1.0.0(未發布;首次發布時由發布流程升 1.0.1).相依:wsemi ^1.9.95、w-statistic ^1.0.96;devDependencies:w-package-tools.
- 最近驗證(2026-12-03,第 830 項第 2 輪,含外審 neon 之 11 條修正):`npm test` 92 passing(11 檔;連跑 3 次皆同);發布包解開之目錄再跑全套 92 passing;單點變異 81 項 79 殺、2 等價(M34、M42,皆隨機對拍 0 差異);eslint 0 錯;`toolg/gDistRollup.mjs` 建`dist/w-trade-trend.umd.js`,`npm pack` 於乾淨目錄安裝,UMD 與 ESM 皆 28 個匯出.

## 功能現況

| 功能 | 函數 | 帳本 | 測試檔 | 現況 |
|---|---|---|---|---|
| 真值趨勢 | `trendSegments`、`trendOf`(別名) | T1 | `unit-trendSegments` | 完成(切法經 w-statistic;F15;缺值;極端量級) |
| 狀態與轉折 | `trendStates`、`turningPoints`、`TURN_TYPES`、`eventFlags` | T2、T3、G1 | `unit-trendStates` | 完成 |
| 序列之輔助 | `groupRuns` | S1 | `unit-groupRuns` | 完成 |
| 建軸 | `spread3`、`spreadOhlc`、`spreadRecent`、`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`spreadColumns`、`buildAxes`、`KINDS` | X1 ~ X4、C3 | `unit-axes` | 完成(F21③;極端量級) |
| 雙段之變化率 | `twoSegmentRate` | F3、C3 | `unit-twoSegmentRate` | 完成 |
| 目標 | `eventWithin`、`touchBalance` | G2、G3 | `unit-target` | 完成(F21②) |
| 簡單基準 | `baseReturn`、`baseMaRatio` | B1、B2 | `unit-baseline` | 完成 |
| 條件目錄 | `stabilityLevel`、`makeEntry`、`LEVELS`、`HORIZON_KINDS`、`USES` | K1、K2 | `unit-catalog` | 完成(F5、F17②) |
| 匯出與輸入檢測 | `WTradeTrend`(28 個) | A1、A2、C1 | `unit-api` | 完成(F4;opt 逐鍵分類) |
| 因果 | 特徵類函數 | C2 | `unit-causal` | 完成 |
| w-statistic 之接縫 | — | I | `unit-integration` | 完成 |

## 已知缺口與待辦

- 已知限制見帳本〈四〉(平方量於原單位之溢位、有效點不足 2 之段為無趨勢、`spreadOhlc`不檢開收落在高低之間).
- 尚無以真實資料之驗證(本套件之測試皆為合成資料).
- 循環位移之前提(至少一側短記憶)與長期限目標之模擬校準屬使用端(w-statistic 帳本 R7).
