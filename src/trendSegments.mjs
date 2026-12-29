import segmentKnots from 'w-statistic/src/segmentKnots.mjs'
import segmentKnotsAvg from 'w-statistic/src/segmentKnotsAvg.mjs'
import regLinearSpline from 'w-statistic/src/regLinearSpline.mjs'
import { fail, readNums, readInt, readOpt, optNum, strictNum, maxAbsFinite, pow2Of } from './core/check.mjs'


//TOL_CHG, 段之變動(chg)視為 0 之相對容差: |chg| <= TOL_CHG × 序列之有效值之最大絕對值 者為 0(規則帳本 T1; 審計 F15)
//  回歸於整條序列之尺度上計算(w-statistic segmentKnots 以 2 之冪縮放並以有效值之平均置中), 常數序列之斜率之浮點雜訊約為 機器精度 × 序列之量級(1e-16 級);
//  1e-12 比雜訊大約 4 個量級, 而比真實之趨勢(對數收盤每段之變動遠大於 1e-12 × 其量級)小得多
let TOL_CHG = 1e-12


//nz, −0 記為 0(不輸出 −0, 規則帳本 C3); 其餘(含 NaN)原樣
let nz = (u) => (u === 0 ? 0 : u)


/**
 * 計算某尺度之分段線性真值趨勢(事後之標準答案)
 *
 * 把序列(x取索引，例如日線收盤之對數)切成一段段，各段以直線擬合，於所有切法中取殘差平方和最小者(平均段長約avgLen點；轉折點與各段之回歸由w-statistic之segmentKnotsAvg、segmentKnots、regLinearSpline計算)。
 * 轉折點k_0 = 0 < k_1 < … < k_m = n − 1；第s段涵蓋第k_s至k_{s+1}點(含兩端；轉折點歸其後之一段，最後一點歸最後一段)。
 * 各段之方向不看幅度，只看「該段回歸直線之變動」是否明顯大於「價格在線周圍之散佈」：chg = 直線於該段兩端之值之差；sres = 殘差之標準差 = sqrt(殘差平方和 ÷ (有效點數 − 2))(有效點數 <= 2 者取0)；thr = q × sres；
 * chg >= thr且chg > 0為漲(1)、chg <= −thr且chg < 0為跌(−1)、其餘為無趨勢(0)；|slope| < minSlope或r2 < minR2者一律為無趨勢。
 * |chg| <= 1e-12 × 序列之有效值之最大絕對值者視為浮點雜訊，chg與slope皆記為0，ya、yb與該段之line皆取兩端之中點(常數序列為無趨勢，不由浮點雜訊決定方向)。輸出不含−0。
 * y先以2之冪縮放(精確)後計算，方向之判定與尺度無關；各數值換回原單位輸出，平方量sse與回傳之lambda於|y|約大於1e154或小於1e-154時於原單位溢位為Infinity或下溢為0(方向不受影響)；其時之lambda不可再交回opt.lambda(Infinity者被拒，0者即無懲罰而切法不同)。
 * 耗時隨點數之平方成長(點數加倍約為4倍)，未給opt.lambda時為求懲罰至多重算約49次；同步執行，長序列宜先聚合為較粗之週期。
 * 本函數屬位置對齊之序列函數：y之非有效數字(含null、標記字串、NaN、±Infinity)視為缺值，該點不計入各段之回歸(位置保留，狀態仍屬其所在之段)；有效點不足2之段之斜率為0(無趨勢)。
 * 注意：真值趨勢用到整段資料(含各根之未來)；資料延長後，較早各根之標記亦可能改變，同一份分析內須用同一終點之資料；只作為標準答案，不可進入即時之條件。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-trendSegments.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} y 輸入序列陣列(至少2個元素，有效數字至少2個；數字字串可)
 * @param {Integer} avgLen 輸入平均段長正整數(點數；數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；q、minSlope、minR2、minLen為門檻與段長之調校值，給了而非預期者改用預設(opt.debug為true時警告)；lambda為嚴格鍵(opt給了而非一般物件亦拋錯)
 * @param {Number} [opt.q=2] 輸入散佈之倍數非負數，預設2
 * @param {Number} [opt.minSlope=0] 輸入最小斜率(每點之變動)非負數，預設0(不設)
 * @param {Number} [opt.minR2=0] 輸入最小R²(0至1)，預設0(不設)
 * @param {Integer} [opt.minLen] 輸入相鄰轉折點之最小間距正整數，預設min(max(3, round(avgLen ÷ 3)), max(1, avgLen − 1))
 * @param {Number} [opt.lambda] 輸入每段之懲罰非負數(單位為y之平方)，給了則略過以avgLen求懲罰之二分，直接以此懲罰分段(供於對照序列上沿用實際序列之懲罰；決定分段之模式之嚴格鍵，給了而無效即拋錯)，預設不給
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Object} 回傳{ knots, vals, segs, dir, line, minLen, lambda }：knots轉折點陣列、vals連成折線時各轉折點之值(秩不足者全為NaN)、segs各段之{ a, b, days, n(有效點數), dir, chg, slope, sres, thr, r2, ya, yb, sse }、dir各點之方向陣列(1、−1、0)、line各點所屬段之回歸直線之值陣列、minLen所用之最小間距、lambda所用之懲罰
 * @example
 *
 * let y = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0]
 * let r = trendSegments(y, 5, { minLen: 4 })
 * console.log(r.knots, r.segs.map((s) => s.dir))
 * // => [ 0, 5, 10, 14 ] [ 1, -1, 0 ]
 *
 */
function trendSegments(y, avgLen, opt) {
    let v = readNums(y, 'y')
    if (v.length < 2) {
        throw fail('y', 'an array of at least 2 elements')
    }
    let nv = 0
    for (let i = 0; i < v.length; i++) {
        if (Number.isFinite(v[i])) {
            nv++
        }
    }
    if (nv < 2) {
        throw fail('y', 'an array with at least 2 valid numbers')
    }
    let al = readInt(avgLen, 'avgLen', { min: 1 }, 'a positive integer')
    let rd = readOpt('trendSegments', opt)
    //opt.lambda 為嚴格鍵(給了即改以固定懲罰分段, 決定分段之模式與對照之口徑; 給了而無效若靜默退回以 avgLen 求懲罰, 對照序列即與實際序列不可比; 外審 2026-12-03 指出), 先讀
    let lambdaIn = strictNum(rd, 'lambda', null, { min: 0 }, 'a non-negative number')
    //其餘為門檻與段長之調校值(依 K3: 非預期改用預設)
    let q = optNum(rd, 'q', 2, { min: 0 }, 'a non-negative number', '2')
    let minSlope = optNum(rd, 'minSlope', 0, { min: 0 }, 'a non-negative number', '0')
    let minR2 = optNum(rd, 'minR2', 0, { min: 0, max: 1 }, 'a number within [0, 1]', '0')
    let minLenDef = Math.min(Math.max(3, Math.round(al / 3)), Math.max(1, al - 1))
    let minLen = rd.int('minLen', minLenDef, { min: 1 }, 'a positive integer')
    //先以 2 之冪縮放(精確)使有效值之最大絕對值落在 [1, 2): 方向之判定(chg、sres、r2)於縮放後之單位進行, 不受原單位之平方量(sse、sst)溢位或下溢影響;
    //縮放對 w-statistic 之切法無影響(其內部同樣縮放), 輸出換回原單位(平方量於原單位超出範圍者為 Infinity 或 0, 見規則帳本 T1 之已知限制)
    let s0 = pow2Of(maxAbsFinite(v))
    let inv = 1 / s0
    let vs = s0 === 1 ? v : v.map((x) => x * s0)
    let r
    let lambda
    if (lambdaIn === null) {
        r = segmentKnotsAvg(vs, al, minLen)
        lambda = (r.lambda * inv) * inv
    }
    else {
        //原單位之懲罰換到縮放後之單位(溢位者取最大有限值: 只有一段)
        r = segmentKnots(vs, minLen, { lambda: Math.min((lambdaIn * s0) * s0, Number.MAX_VALUE) })
        lambda = lambdaIn
    }
    let knots = r.knots
    let vals = regLinearSpline(vs, knots).map((u) => nz(u * inv))
    let tolChg = TOL_CHG * maxAbsFinite(vs)
    let n = v.length
    let dir = new Array(n).fill(0)
    let line = new Array(n).fill(NaN)
    let segs = []
    for (let s = 0; s < r.segs.length; s++) {
        let f = r.segs[s]
        let a = f.a
        let b = f.b
        let pts = f.n
        //縮放後之單位
        let sresS = pts > 2 ? Math.sqrt(f.sse / (pts - 2)) : 0
        let chgS = f.yb - f.ya
        let slopeS = f.slope
        let yaS = f.ya
        let ybS = f.yb
        //浮點雜訊(F15): 常數序列之 chg 為 ±1e-16 級, 不得據以判方向; 記為 0 者直線取兩端之中點為常數(ya = yb = line, 自相一致; 外審 2026-12-03 指出)
        if (Math.abs(chgS) <= tolChg) {
            chgS = 0
            slopeS = 0
            yaS = (f.ya + f.yb) / 2
            ybS = yaS
        }
        let r2 = f.sst > 0 ? 1 - f.sse / f.sst : 0
        //原單位
        let chg = nz(chgS * inv)
        let slope = nz(slopeS * inv)
        let sres = sresS * inv
        let thr = q * sres
        let ya = nz(yaS * inv)
        let yb = nz(ybS * inv)
        let steep = Math.abs(slope) >= minSlope && r2 >= minR2
        let thrS = q * sresS
        let d = !steep ? 0 : (chgS >= thrS && chgS > 0 ? 1 : (chgS <= -thrS && chgS < 0 ? -1 : 0))
        segs.push({ a, b, days: b - a, n: pts, dir: d, chg, slope, sres, thr, r2, ya, yb, sse: (f.sse * inv) * inv })
        let last = s + 1 === r.segs.length ? b : b - 1
        for (let t = a; t <= last; t++) {
            dir[t] = d
            line[t] = nz((yaS + slopeS * (t - a)) * inv)
        }
    }
    return { knots, vals, segs, dir, line, minLen, lambda }
}


export default trendSegments
