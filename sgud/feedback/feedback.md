# 回饋

本檔為任務結束時對自有套件、全域技能、全域設定之調整與抽提提案,一條一列;只增不改,處置結果另記一列並寫明承接哪一列.回饋是紀錄與提案,實際修改走主控之通報管道.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-12-03 | 自有套件 | w-statistic | `src/core/check.mjs`之`readOptArr`於`rd.strict(key, null, () => true, desc)`之後另判`rd.status(key) === 'unreadable'`,而`rd.strict`遇讀取拋錯即已拋錯,該分支不可達(死碼);建議移除或改註明.本套件同形之`strictArr`經變異(拿掉該分支照綠)發現後已移除 | w-statistic `src/core/check.mjs:261`;本套件變異 M43(第一輪存活) |
| 2026-12-03 | 自有套件 | w-statistic | `readObj`以 wsemi `isPlainObj`判型,對已撤銷之 Proxy 回`false`而不拋錯,故訊息為`invalid cells[0]: must be an object`而非 V19 之不可讀詞彙`a readable object`(與同套件`readArr`、`readList`對已撤銷之 Proxy 回`a readable array`不一致);本套件以先探`Object.getPrototypeOf`分辨 | 實跑 `familyMaxZ([已撤銷之Proxy])` 得 `invalid cells[0]: must be an object` |
| 2026-12-03 | 全域技能 | role-researcher-for-calculation | Step 3〈讀碼盤點數值穩健性〉之表建議增三列(皆本輪實測):①「門檻寫成 C × (1 + x)」:1 + x 捨去 x 之低位,x 極小時整個被吃掉,改寫為「差 ≥ C × x」(近界 20 萬案以精確有理數比對誤判 13113 → 49);②「為防溢位而縮放之因子取自全序列」:於只用過去資料之特徵類計算破壞因果(其後之極大值改變其前之輸出),縮放須依各輸出所需之輸入範圍決定;③「以展開參數呼叫可變參數之內建(`Math.hypot(...a)`、`Math.max(...a)`)」:大陣列即 RangeError | 本套件`src/touchBalance.mjs`、`src/core/axes.mjs`、`src/core/num.mjs`;`unit-target` G3e、`unit-causal`、`unit-twoSegmentRate` F3c |
| 2026-12-03 | 自有套件 | wsemi | `isPlainObj`對已撤銷之 Proxy 回`false`,呼叫端無法分辨「不是物件」與「不可讀」;wsemi 內部已有`_plainKind`(回 `'error'`),建議提供公開之判型函數(或於`isPlainObj`之 JSDoc 註明此行為與探測寫法),供 w-statistic、w-trade-trend 等以 V19 詞彙回報不可讀 | wsemi `src/getOptReader.mjs`引`_plainKind.mjs`;本套件`src/core/check.mjs`之`readObj` |
| 2026-12-04 | 自有套件 | wsemi | `pseudoRandom`之`let mag01 = new Array(MATRIX_A)`建出長度 MATRIX_A 之空陣列(原意 `[0x0, MATRIX_A]`),扭轉步驟漏了 MATRIX_A 之互斥或,輸出不是 MT19937(seed 5489 之第 2 個輸出為 3694752794,標準值為 581869302);修正會使同種子之序列改變(須於版本說明註記).本套件之`flipFlags`待修正版發布後實作.(主控已立案派修) | Gitea #287 提出端之重現;本套件規則帳本 R1 |
| 2026-12-04 | 全域技能 | role-researcher-for-calculation | 外部之「成熟」函數亦須驗證其輸出,不只查其存在與定義:亂數、雜湊等有公開標準向量者先對標準向量,並對以之造「對照」之函數做統計粗查(單點頻率、遊程數、自相關之 z,附有偏與交錯之負對照).建議於 Step 3 表增一列,並於 dspec〈函數歸屬與數值計算來源〉二之 3「外部實作有已知缺陷」補註重現之法 | 同上列 |
| 2026-12-04 | 全域技能 | dispatch-claude〈dispatch-common 逾時分層〉(各家派工技能共用) | 成套寫法`{ timeoutMs: T, minAttemptMs: T, budgetMs: K * T }`於單一名額(K = 1)時`budgetMs === minAttemptMs`,只要已過 1 毫秒剩餘即小於下限,一次嘗試都不發就回`budget exhausted`;K ≥ 2 而前一名額跑滿逾時者,其後亦不開工.建議公式改為`budgetMs: K * T`加餘裕(或`minAttemptMs`取小於 T 之值),並寫明 K = 1 之例 | 本輪以`timeoutMs`、`minAttemptMs`、`budgetMs`同值派一次:結果`errorType: 'budget'`、`durationMs: 0`、`tried`為`budget-out`;放寬`budgetMs`後即正常派出 |
| 2026-12-04 | 自有套件 | wsemi(承上列 wsemi `pseudoRandom` 之缺陷) | 處置結果:wsemi 1.9.100 已修正為 MT19937 並收嚴種子;本套件`flipFlags`改用`pseudoRandom(seed, true)`,下限提高為`^1.9.100` | 本套件`unit-flip` R1b、R1e(換回舊版即紅) |
| 2026-12-05 | 自有套件 | w-data-trade | `calcRangeCover`與`calcBreakAge`(`rangeSrc: 'close'`)之函數說明之證據段未載「含未參與設計之標的」(後者亦未載對參照指標之增量),而本套件 README 之條件 6、7 依提出端之條件目錄寫有;兩處宜由提出端確認後對齊(對齊「參照指標」口徑之案可併) | w-data-trade `src/calcRangeCover.mjs`、`src/calcBreakAge.mjs`之證據段;本套件 README〈二、已檢定之條件〉條件 6、7 |
