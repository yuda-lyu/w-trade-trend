# 規則帳本:真值趨勢與轉折、建軸、基準、目錄與重抽

本檔為 `rulebook.md` 之分冊(2026-12-30 起,只搬移),總說明與索引見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依索引找到所在之檔.

以下各條原在 〈三、各函數之規則〉 之下.

### T1 `trendSegments`、T1b `trendOf`

- 切法:w-statistic `segmentKnotsAvg(y, avgLen, minLen)`(未給`opt.lambda`)或`segmentKnots(y, minLen, { lambda })`;轉折點之值:`regLinearSpline`.y 先以 2 之冪縮放(精確),方向於縮放後之單位判定(與尺度無關),數值換回原單位.
- 方向:chg = yb − ya;sres = sqrt(sse ÷ (有效點數 − 2))(有效點數 ≤ 2 者 0);thr = q × sres;chg ≥ thr 且 > 0 為 1、≤ −thr 且 < 0 為 −1、其餘 0;|slope| < minSlope 或 r2 < minR2 者 0.
- **F15**:|chg| ≤ 1e-12 × 序列之有效值之最大絕對值者,chg 與 slope 皆記為 0(line 亦為常數).現行 w-statistic 對常數序列(含缺值)之斜率恰為 0(實測 418 段 0 個非零),本容差為第二道防線,並使相對於量級 < 1e-12 之變動不判方向.
- 缺值:不計入回歸、位置保留(狀態屬其所在之段);有效點不足 2 之段為無趨勢.
- minLen 之預設 = min(max(3, round(avgLen ÷ 3)), max(1, avgLen − 1)).
- 非退化輸入之切法與方向與移入前之參考實作(`test/tools/trendSegOrig.mjs`,凍結,不得改以將就)相同.
- `trendOf` 為`trendSegments`之別名(同一計算、檢測、訊息).
- **耗時隨點數之平方成長**(w-statistic `segmentKnots`之動態規劃;未給`opt.lambda`時為求懲罰至多重算約 49 次;實測點數加倍約 4 倍),JSDoc 與 README 載明;本套件其餘函數隨根數(乘以視窗或期限)線性成長,新增函數有平方成長者須於 JSDoc 與 README 寫明.
- 測試:`unit-trendSegments` T1a ~ T1m.

### T2 `trendStates`、T3 `turningPoints`、`TURN_TYPES`;G1 `eventFlags`

- T2:各點之狀態 = 所屬段之方向;轉折點歸其後之一段;對映(`opt.firstIndex`、`opt.n`)時第一根之前為`NaN`.
- T2(`lastIndex`):對映到粗點之最後一根(`opt.lastIndex`、`opt.n`):第 q 段涵蓋細週期之第`lastIndex[segs[q].a]`根至下一段之`lastIndex`之前一根(最後一段至第 n − 1 根);第一個粗點之最後一根之前之根為`NaN`.語意:各根之狀態 = 其時已收盤之最後一個粗點所屬段之方向,轉折日之較早之根(其收盤尚未定案)屬前一段.與`firstIndex`之對映僅在「第一個粗點之日之最後一根之前」與「方向異於前一粗點之各粗點之日之最後一根之前」之根不同.
- T3:相鄰兩段方向不同者以後一段之起點為轉折點,歸入六種;對映時取轉折日之第一根.
- T3(`lastIndex`):對映到`lastIndex`時取轉折日之最後一根(六種轉折之歸類不隨對映而變).
- `firstIndex`與`lastIndex`擇一:同時給了拋`invalid opt.lastIndex: must be omitted when opt.firstIndex is given`(先於`n`之檢測);兩鍵之檢測相同(陣列之索引 0 ~ 4294967294〔`iseint`之`use: 'index'`,同`seg.segs`之`a`、`b`〕、嚴格遞增、長度 = 粗點數 = 最後一段之 b + 1;讀取共用`src/core/segs.mjs`之`readIndexMap`、擇一在`readAlign`);兩鍵皆未給而給`n`(不論其值,含無效值與讀取拋錯;以`rd.status('n')`判給否,不檢其值)拋`invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex`.未給`lastIndex`時之輸出與前一版逐位相同,錯誤訊息只有上一句之一則改變(前一版依`n`之值分兩則,見〈五〉).`groupRuns`之`last`可直接給`lastIndex`;演算法與`firstIndex`相同(以`last`給前一版之`firstIndex`得逐位相同之輸出),差在陣列之語意.
- 只讀 segs 之 a、b、dir(不要求 sse;原型以 sse 擋未檢之分段,現已無此需要).
- G1:位置轉為 0 / 1 旗標;位置可重複;超出範圍拒收(帶索引).
- 測試:`unit-trendStates`(T2e ~ T2h、T3f ~ T3i 為`lastIndex`:手算、30 組隨機對獨立參考解、檢測與不洩值、與`firstIndex`之擇一).

### S1 `groupRuns`

- 只合併相鄰之相同鍵(以`===`比較;鍵不做數字字串之轉換);鍵為字串或有限數,否則拋錯(帶索引);−0 記為 0.輸出之`first`供`opt.firstIndex`、`last`供`opt.lastIndex`(T2、T3;僅說明,行為不變).測試:`unit-groupRuns`.

### X1 ~ X4 建軸

- X1:`spread3`(含缺值者三者 NaN;空陣列拒)、`spreadOhlc`(四者為有效數字;**高 < 低即拒**,審計 F21③;開、收落在 [低, 高] 外不檢)、`spreadRecent`(時刻 <= 該根之最近 count 個值;`maxAge`:t − 最舊 < maxAge).
- X2:視窗 = 第 i − N + 1 ~ i 根(預設 90);無號全同為 0;有號全為 0 為 0、全同非 0 為 ±1;截於 [−1, 1].
- X3:速度 = 逐根差之正規化;加速度 = 逐根差之差之正規化;轉向率 = 反向次數 ÷ (n − 2).
- X4:起訖有號、幅度無號、中點依`signedMid`;軸依型態之次序、型態內依欄之次序.
- 測試:`unit-axes`.

### F3 `twoSegmentRate`

- 後段 = 最近 m 根(預設 1)、前段 = 其前 n 根(預設 7)之各軸平均;rate = 歐氏距離;sign = 方向軸之正負號(未給者 null);兩段不足或含缺值者 NaN.測試:`unit-twoSegmentRate`.

### B1 `baseReturn`、B2 `baseMaRatio`

- B1:close[i] ÷ close[i − S] − 1;B2:close[i] ÷ 近 S 根(含當根)之平均 − 1(逐窗補償加總;含缺值之視窗為`NaN`).測試:`unit-baseline`.
- **B3 `baseReturnFlat`、`baseMaFlat`**(無趨勢之目標之基準;以零為中心):`baseReturnFlat` = −\|ln(close[i] ÷ close[i − S])\|、`baseMaFlat` = −\|ln(close[i] ÷ 近 S 根之平均)\|,即 B1、B2 之輸出 v 經 −\|log1p(v)\|(`src/core/num.mjs`之`negAbsLog1p`).
  - **單一來源**:均線、視窗不足與缺值之處置、輸入之檢測與訊息全部取自 B1、B2,不另寫均線;本函數只轉換輸出(測試 B3c 以 B1、B2 之輸出經轉換逐位比對,並以獨立之直接公式於 1e-13 內比對).
  - **為何以零為中心**(一般化之說法):無趨勢之目標之基準,其「愈接近愈可能無趨勢」之基準點須為目標定義上之零點(收盤 = 均線、或 = S 期前之收盤);折疊之中心不可取樣本自身之中位或平均 —— 以中位折疊(如位階取 1 − 2\|位階 − 0.5\|)於持續之漲勢中,比值之中位本身偏離零,靠近中位不等於靠近無趨勢.漲與跌於對數上對稱.
  - 非有限者(缺值、視窗不足、比上溢為 ∞、「比 − 1」捨入為 −1〔比約 5.6e-17 以下,含下溢為 0〕)為`NaN`;比恰為 1 時為 0(不為 −0).
  - **精度**:以 B1 / B2 之輸出(比 − 1)轉換,ln 之絕對誤差約 1.1e-16 ÷ 比(比 − 1 之捨入):比於 [0.5, 2] 者可忽略,比極小時放大(比 1e-8 約 5e-9、1e-14 約 8e-4).此為「單一來源以既有輸出轉換」之代價,價格序列之比值遠離此範圍;需求若改為極端比值亦須精確,改由收盤直接計算(屆時不再與 B1 / B2 同一來源).
  - **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):本套件之 B1、B2 即單一來源,不另寫;w-statistic 無「−\|ln 比\|」或對零折疊之函數(`arrMovingAverage`略過無效元素且邊界截斷,與 B2 之定義不同,見 C3);wsemi 無同類.**外部套件提供與否之查核**(同規格二):計算僅 `Math.log1p` 與取絕對值(語言內建),simple-statistics、jstat 無對應函數,無須引入.
  - 測試:`unit-baseFlat` B3a ~ B3g、C2.

### K1 `stabilityLevel`、K2 `makeEntry`(審計 F5)

- K1:主方向 = 發現段之正負號(0 ⇒ none);**任一段與主方向相反且通過 ⇒ none、conflict: true**;corr = 發現段通過且 corrected(0 / 1;他段之 corrected 不計);same、pass = 同號之段數、同號且通過之段數;three = corr 且 pass ≥ 3、two = corr 且 pass ≥ 2、clue = 未達上列而 same ≥ 2 且 pass ≥ 1、其餘 none;回`{ level, included, listed, same, pass, corr, conflict }`.
- K2:欄位之檢測與正規化(機率之缺值為 NaN、數字字串可)、凍結之物件、附 level、included、listed、conflict;欄位讀取拋錯以固定訊息(F17②).
- 測試:`unit-catalog`.

### R1 `flipFlags`(可播種之反號旗標;`src/flipFlags.mjs`)

- `flipFlags(n, opt)`(使用端,Gitea #287):回長度 n 之 0 / 1,依序逐根取一個 [0, 1) 之亂數 u,u < 0.5 為 1(第 0 根亦取,使 n 不同之結果之前段相同);`opt.seed`(0 ~ 4294967295 之整數,數字字串可,預設 1)與`opt.rng`(自給之 [0, 1) 函數)擇一,皆嚴格鍵(形同 w-statistic `makeShifts`);`opt.rng`之回傳值逐一檢查,拋錯或非 [0, 1) 之數拋`invalid opt.rng: must be a function that returns numbers within [0, 1)`(回傳拒絕中之 Promise 者承接,不留下未處理之拒絕);同一份旗標交給多個標的之`flipBars`使同一時刻同時反號.
- **亂數源 = wsemi `pseudoRandom(seed, true)`**(Mersenne Twister MT19937 之逐值產生器;各呼叫各有獨立狀態).**本套件不自寫產生器**:可播種之亂數屬通用處理,歸 wsemi(dspec〈函數歸屬與數值計算來源〉一;主控原則 18;2026-12-04 裁定).提出端原附之自寫亂數(mulberry32)不採;其所指 wsemi 之缺陷(輸出非 MT19937)已於 wsemi 1.9.100 修正,`package.json`之下限因此為`^1.9.100`(舊版會使 R1b、R1e 轉紅).
- **種子之檢測在本函數**:`pseudoRandom`另收字串(取雜湊)與任意有限數字,本函數只收 0 ~ 4294967295 之整數,數字字串轉為數值後交給亂數源(不以字串交給:否則同一種子之兩種寫法得不同序列).
- **同類函數之現有落點查核**:w-statistic `makeShifts`之位移抽樣用同一亂數源,但產生位移而非逐根旗標;無同類函數.非密碼學用途.
- 測試:`unit-flip` R1a ~ R1e(長度、種子、前段相同;對 MT19937 公開已知值〔seed 5489 之前 10 個與第 10000 個輸出〕與獨立之 BigInt 參考解前 20000 個;`opt.rng`與檢測;回傳值之各種無效;固定種子之統計粗查與有偏、交錯之負對照)、R2j(與`flipBars`之組合與保漂移);`unit-api` A1、C1a、C1b.

### R2 `flipBars`(保漂移之正負號重抽;`src/flipBars.mjs`)

- 輸入 bars = `{ open, high, low, close }`(等長之有限正數序列;數字字串可;高 >= 低)與選填之`volume`、`takerBuy`(等長;值域類:非有效數字為缺值`NaN`、有效數字須 >= 0;`takerBuy`不得大於`volume`〔兩者皆有效時〕;給`takerBuy`須給`volume`);flags 為與 bars 等長之 0 / 1(由呼叫端給定,例如 R1 之`flipFlags`;本函數不產生亂數);`opt.mu`(嚴格鍵)為鏡射之中心,預設 (ln 末根之收 − ln 首根之收)÷(根數 − 1)(根數 <= 1 為 0);給了 mu 者 e^(2μ) 須為有限正數(由資料推出之 μ 不另限制).
- 定義:旗標為 1 之根(第 1 根起)之對數報酬 r ⇒ 2μ − r;開、高、低、收一併對前一根之收鏡射(新價 = 前一根之新收 × e^(2μ) ×(前一根之舊收 ÷ 該價);新高 = 鏡射之低、新低 = 鏡射之高,故高 >= 低恆成立);旗標為 0 之根保持原報酬(新價 = 最近一次反號之根之新收 ×(該價 ÷ 該根之舊收));第 0 根不變;反號之根之主動買量 ⇒ 成交量 − 主動買量(任一缺值為`NaN`),成交量一律不變;旗標全 0 ⇒ 恆等(逐位相同);各根以機率 1/2 獨立反號 ⇒ 每根報酬之期望 = μ(μ 取預設時漂移保留);打亂者為各根偏離漂移之方向,幅度、成交量及兩者之關係保留.
- **數值**:反號之根之運算次序 c1 ×(e^(2μ) ×(pc ÷ x))—— 不先乘出兩價格之積(量級 1e300 級不溢位);未反號之根不先算「新收 ÷ 舊收」(新舊收相同者恆等);**任一中間量超出正規數範圍(溢位、下溢、次正規)即改於對數上計算**,只有重建後之價格本身非有限正數才拋`invalid bars: must be a path that stays finite and positive after resampling`;累積之相對誤差約 根數 × 機器精度(改於對數上計算者約 |ln 價| × 機器精度).
- **高 >= 低 以比較確保**:高、低各自計算,兩者極接近而分屬直接相乘與對數兩種算法時,捨入可使高略小於低(外審 2026-12-29 指出;三處切換皆已重現,相對差約 1e-14,一般量級之價格 0 筆);每根算完後若高 < 低即對調(反號與未反號之根共用一處).開、收與高、低之間不另比較(輸入亦不檢開、收是否在其間).測試:R2f5.
- **有界之例外**:價格欄之缺值**拒收**(帶索引),不依 C1「數值序列之非有效數字為缺值」.理由:①收之缺值使其後各根全部無從計算(前一根之收遞推);②開、高、低之缺值雖只影響該根,但反號時高低互換,缺值之位置隨旗標在高與低之間移動,而本函數之產物是供其他量使用之合成 K 線,不輸出半缺之根(收嚴;日後放寬不破壞呼叫端,反之則破壞).界線:只限四個價格欄;`volume`、`takerBuy`依慣例.
- **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):w-statistic 之`makeShifts`、`shiftAuc`為循環位移(保留序列之內部結構、錯開對位),本函數保留漂移與各根內之幅度而重抽各根之方向,兩者為互補之對照;K 線與主動買量之鏡射屬本套件;無同類函數.**外部套件**:僅指數、對數與乘除,無外部函數可用.
- 測試:`unit-flip` R2a ~ R2i(恆等與第 0 根、全反號之定義式、部分反號、成交量與主動買量、`opt.mu`、量級與溢位、不因中間量誤拒、極端資料之恆等、檢測、量之缺值、以窮舉旗標驗保漂移、同步)、R2j(與`flipFlags`之組合);R2a ~ R2i 之旗標一律固定給定,不依賴亂數.
