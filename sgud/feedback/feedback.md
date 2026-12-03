# 回饋

本檔為任務結束時對自有套件、全域技能、全域設定之調整與抽提提案,一條一列;只增不改,處置結果另記一列並寫明承接哪一列.回饋是紀錄與提案,實際修改走主控之通報管道.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-12-03 | 自有套件 | w-statistic | `src/core/check.mjs`之`readOptArr`於`rd.strict(key, null, () => true, desc)`之後另判`rd.status(key) === 'unreadable'`,而`rd.strict`遇讀取拋錯即已拋錯,該分支不可達(死碼);建議移除或改註明.本套件同形之`strictArr`經變異(拿掉該分支照綠)發現後已移除 | w-statistic `src/core/check.mjs:261`;本套件變異 M43(第一輪存活) |
| 2026-12-03 | 自有套件 | w-statistic | `readObj`以 wsemi `isPlainObj`判型,對已撤銷之 Proxy 回`false`而不拋錯,故訊息為`invalid cells[0]: must be an object`而非 V19 之不可讀詞彙`a readable object`(與同套件`readArr`、`readList`對已撤銷之 Proxy 回`a readable array`不一致);本套件以先探`Object.getPrototypeOf`分辨 | 實跑 `familyMaxZ([已撤銷之Proxy])` 得 `invalid cells[0]: must be an object` |
| 2026-12-03 | 全域技能 | role-researcher-for-calculation | Step 3〈讀碼盤點數值穩健性〉之表建議增三列(皆本輪實測):①「門檻寫成 C × (1 + x)」:1 + x 捨去 x 之低位,x 極小時整個被吃掉,改寫為「差 ≥ C × x」(近界 20 萬案以精確有理數比對誤判 13113 → 49);②「為防溢位而縮放之因子取自全序列」:於只用過去資料之特徵類計算破壞因果(其後之極大值改變其前之輸出),縮放須依各輸出所需之輸入範圍決定;③「以展開參數呼叫可變參數之內建(`Math.hypot(...a)`、`Math.max(...a)`)」:大陣列即 RangeError | 本套件`src/touchBalance.mjs`、`src/core/axes.mjs`、`src/core/num.mjs`;`unit-target` G3e、`unit-causal`、`unit-twoSegmentRate` F3c |
| 2026-12-03 | 自有套件 | wsemi | `isPlainObj`對已撤銷之 Proxy 回`false`,呼叫端無法分辨「不是物件」與「不可讀」;wsemi 內部已有`_plainKind`(回 `'error'`),建議提供公開之判型函數(或於`isPlainObj`之 JSDoc 註明此行為與探測寫法),供 w-statistic、w-trade-trend 等以 V19 詞彙回報不可讀 | wsemi `src/getOptReader.mjs`引`_plainKind.mjs`;本套件`src/core/check.mjs`之`readObj` |
