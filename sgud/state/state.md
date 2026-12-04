# 狀態

本檔為已開發功能之現況(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本);規則帳本(`sgud/rule/rulebook.md`)為藍圖,兩者比對即知尚未做到者.只記現況,過程寫入`sgud/exp/experience.md`.

## 版本與最近驗證

- `package.json` version 1.0.2(已發布;下一版由發布流程升).相依:wsemi ^1.9.100(`flipFlags`之亂數源須為修正後之 MT19937)、w-statistic ^1.0.97;devDependencies:w-package-tools.
- 未發布之增修(Gitea #284～#287、#289):`baseReturnFlat`、`baseMaFlat`、`touchFirst`、`turnTarget`、`flipFlags`、`flipBars`(匯出 28 → 34);README〈條件之判定與分級〉一節.
- 最近驗證(2026-12-04,wsemi 1.9.100):`npm test` 136 passing(15 檔;連跑 5 次皆同);發布包解開之目錄再跑全套 136 passing;單點變異 114 項全殺;eslint 0 錯;`toolg/gDistRollup.mjs` 建置並`npm pack`於乾淨目錄離線安裝,UMD 與 ESM 皆 34 個匯出(版控之`dist/`未更新,由發布流程重建);`touchBalance`抽共用核心前後以 4 萬案對拍 0 差異(第一段).

## 功能現況

| 功能 | 函數 | 帳本 | 測試檔 | 現況 |
|---|---|---|---|---|
| 真值趨勢 | `trendSegments`、`trendOf`(別名) | T1 | `unit-trendSegments` | 完成(切法經 w-statistic;F15;缺值;極端量級) |
| 狀態與轉折 | `trendStates`、`turningPoints`、`TURN_TYPES`、`eventFlags` | T2、T3、G1 | `unit-trendStates` | 完成 |
| 序列之輔助 | `groupRuns` | S1 | `unit-groupRuns` | 完成 |
| 建軸 | `spread3`、`spreadOhlc`、`spreadRecent`、`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`spreadColumns`、`buildAxes`、`KINDS` | X1 ~ X4、C3 | `unit-axes` | 完成(F21③;極端量級) |
| 雙段之變化率 | `twoSegmentRate` | F3、C3 | `unit-twoSegmentRate` | 完成 |
| 目標 | `eventWithin`、`touchBalance` | G2、G3 | `unit-target` | 完成(F21②;bars 檢測與 σ 在共用核心`src/core/bars.mjs`) |
| 目標(先觸及) | `touchFirst` | G4 | `unit-touchFirst` | 完成(σ 與`touchBalance`同源;兩者目標不同,不得互代) |
| 轉折目標(限定前一狀態) | `turnTarget` | G5 | `unit-turnTarget` | 完成(只組合既有函數) |
| 簡單基準 | `baseReturn`、`baseMaRatio` | B1、B2 | `unit-baseline` | 完成 |
| 簡單基準(無趨勢之目標;以零為中心) | `baseReturnFlat`、`baseMaFlat` | B3、C2、C3 | `unit-baseFlat` | 完成(單一來源:B1、B2 之輸出經 −\|log1p\|;比值極小時精度下降,見 B3) |
| 條件目錄 | `stabilityLevel`、`makeEntry`、`LEVELS`、`HORIZON_KINDS`、`USES` | K1、K2 | `unit-catalog` | 完成(F5、F17②) |
| 對照(價格序列之保漂移重抽) | `flipBars` | R2 | `unit-flip` | 完成(旗標由呼叫端給定;價格欄缺值拒收為有界例外) |
| 對照之旗標(可播種) | `flipFlags` | R1 | `unit-flip` | 完成(亂數源 wsemi `pseudoRandom(seed, true)`,MT19937;本套件不自寫產生器) |
| 匯出與輸入檢測 | `WTradeTrend`(34 個) | A1、A2、C1 | `unit-api` | 完成(F4;opt 逐鍵分類) |
| 因果 | 特徵類函數 | C2 | `unit-causal` | 完成 |
| w-statistic 之接縫 | — | I | `unit-integration` | 完成 |
| 文件:條件之判定與分級(做法與已檢定之實例) | README 一節(無函數) | D1 | (文件,無自動測試) | 完成(定位、流程、實例之驗證情境、重驗清單;不載研究數字);節內各條之證據出自使用端之檢定,本套件未重驗 |

## 已知缺口與待辦

- 已知限制見帳本〈四〉(平方量於原單位之溢位、有效點不足 2 之段為無趨勢、`spreadOhlc`不檢開收落在高低之間、`turnTarget`兩次讀取`seg`與`opt`、`touchBalance`／`touchFirst`之浮點界線、`readObj`讀得到原型鏈欄位、`baseReturnFlat`／`baseMaFlat`於極小比值之精度).
- 尚無以真實資料之驗證(本套件之測試皆為合成資料).
- 循環位移之前提(至少一側短記憶)與長期限目標之模擬校準屬使用端(w-statistic 帳本 R7).
