# 狀態

本檔為已開發功能之現況(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本);規則帳本(`sgud/rule/rulebook.md`)為藍圖,兩者比對即知尚未做到者.只記現況,過程寫入`sgud/exp/experience.md`.

## 版本與最近驗證

- `package.json` version 1.0.6(已發布,含 #305 之條件文件增修;下一版由發布流程升).相依:wsemi ^1.9.104(`flipFlags`之亂數源須為修正後之 MT19937,下限之理由見帳本 R1)、w-statistic ^1.0.100;devDependencies:w-package-tools ^1.1.35.不相依 w-data-trade(README 之條件實例引用其函數).匯出 34 個.
- 已發布之文件現況(Gitea #305):README〈條件之判定與分級〉〈二、已檢定之條件〉之長期之條件 8 條、短期之條件 9～13(全節 13 條;長期之無趨勢者 2～8)、「同一目標之多個條件與估計器之選用」一段與成交量權重之注意事項.
- 未發布之文件增修(Gitea #306):條件 2 補殘差之算法(含當根之近 180 日、成對原值、任一對無效即無值),條件 2、3、8 之殘差窗之用詞統一為「近 180 日」;條件 5 指名最接近之既有指標(w-data-trade `calcBbpb` 之 6 日 `BBwidth`);條件 7 之相關改「中等」;〈並列比較之做法〉補標準差之所屬與事先寫定之並列說明規則(只決定並列、不改選用);〈結果之讀法〉日線 14 日改寫.
- 最近驗證(2026-12-05,文件):`npm test` 136 passing、0 pending、0 failing;節內兩段範例碼以合成資料實跑可執行;節內之量之文字定義與 w-data-trade 1.0.92 逐值相同、輸入檢核與預設週期表相符;`calcBbpb` 之 6 日 `BBwidth` 之週期表(日線`opt.intervalSec: 86400`之`6day`)與欄名相符;殘差之算法照文字實作與另一解法相符.
- 程式之最近驗證(2026-12-04,wsemi 1.9.100):`npm test` 136 passing(15 檔;連跑 5 次皆同);發布包解開之目錄再跑全套 136 passing;單點變異 114 項全殺;eslint 0 錯;`toolg/gDistRollup.mjs` 建置並`npm pack`於乾淨目錄離線安裝,UMD 與 ESM 皆 34 個匯出(版控之`dist/`未更新,由發布流程重建);`touchBalance`抽共用核心前後以 4 萬案對拍 0 差異(第一段).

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
| 文件:條件之判定與分級(做法與已檢定之實例) | README 一節(無函數) | D1 | (文件,無自動測試) | 完成(定位、流程、13 條實例之驗證情境、同一目標之選用段、重驗清單;不載研究數字);節內各條之證據出自使用端之檢定,本套件未重驗 |

## 已知缺口與待辦

- 已知限制見帳本〈四〉(平方量於原單位之溢位、有效點不足 2 之段為無趨勢、`spreadOhlc`不檢開收落在高低之間、`turnTarget`兩次讀取`seg`與`opt`、`touchBalance`／`touchFirst`之浮點界線、`readObj`讀得到原型鏈欄位、`baseReturnFlat`／`baseMaFlat`於極小比值之精度).
- 尚無以真實資料之驗證(本套件之測試皆為合成資料).
- 條件文件之各條證據出自使用端之條件目錄,本套件未重驗.提出端已依其紀錄確認(Gitea #306):條件 6、7 之「含未參與設計之標的」與參照指標增量、條件 2～8 之四等分級序三段皆遞增、各條之分層層內增量之敘述;並列說明之規則「事先寫定」亦出自提出端,本套件無從覆核.
- 條件文件未明寫之細節(不影響現有敘述,待提出端之紀錄;不以推測補):殘差於序列起始處窗未滿時是否一律無值(本套件之核對以「無值」讀「任一對非有效值」);並列說明之規則所稱「一個標準差」是否同前述所定義者;日線 7 日尺度之單一者是否未觸發並列說明之規則(稿只寫取單一者);條件 5 之分層為兩量各自分層或交叉分層.
- 須他套件配合(w-data-trade):`calcRangeCover`、`calcBreakAge`(`rangeSrc: 'close'`)之函數說明寫「多個」標的且未載提出端已確認之兩子句;`calcLinFit`之函數說明寫殘差之窗為「前180日」(見`sgud/feedback/feedback.md`).
- 循環位移之前提(至少一側短記憶)與長期限目標之模擬校準屬使用端(w-statistic 帳本 R7).
