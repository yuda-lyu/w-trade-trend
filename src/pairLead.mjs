import { fail, missingPrefix, readPositives, readInt, readOpt, strictNum } from './core/check.mjs'
import { winMean } from './core/num.mjs'
import { POS_INT, readWindows, lnRatio } from './core/vol.mjs'


//FLAT、ROUND, 領先量之均方根(以標準化漲跌為單位)不大於 max(FLAT, ROUND × 各根之捨入量)者視為兩條之漲跌相同: 其時領先量只剩捨入, 除之即成雜訊
//各根之捨入量 = (1 + |r|) ÷ 其標準化之分母(兩條相加): 收盤之捨入約 2^-52, 經標準化放大, 故波動愈小門檻愈高(規則帳本 E8 載實測)
let FLAT = 1e-8
let ROUND = Math.pow(2, -48)


//needOf, k 根之視窗至少須有值之根數: share × k 之浮點值可略大於數學值(如 0.07 × 100), 留 4 × 2^-52 之容許, 恰足者不誤拒
let needOf = (share, k) => Math.ceil(share * k * (1 - 4 * Number.EPSILON))


//packOf, 有值者依序緊排 ⇒ { v, at }: at[i] 為第 0 ~ i − 1 根中有值者之個數
let packOf = (a) => ({ v: a.filter((x) => Number.isFinite(x)), at: missingPrefix(a).map((c, i) => i - c) })


//meanOf, 第 end − k ~ end − 1 根(不早於第 0 根)中有值者之平均; 有值者不足 need(>= 1)者 NaN
let meanOf = ({ v, at }, end, k, need) => {
    let lo = at[Math.max(0, end - k)]
    let hi = at[end]
    return hi - lo >= need ? winMean(v, lo, hi - 1) : NaN
}


//rmsOf, 各根之近 W 根(含當根)之均方根, 輸入為平方
let rmsOf = (sq, W, need) => {
    let p = packOf(sq)
    return sq.map((_, i) => Math.sqrt(meanOf(p, i + 1, W, need)))
}


//maxOf, 各根之近 L 根(含當根)之最大值(x 皆為有限數; 單調佇列, 耗時與 L 無關)
let maxOf = (x, L) => {
    let q = []
    let head = 0
    return x.map((v, i) => {
        while (q.length > head && x[q[q.length - 1]] <= v) {
            q.pop()
        }
        q.push(i)
        if (q[head] <= i - L) {
            head++
        }
        return x[q[head]]
    })
}


//sideOf, 一條收盤(正數或 NaN)⇒ { r, vol, rate, noise }: r 為標準化漲跌, vol 為近 W 根(含當根)每根漲跌之均方根, rate(i, k, need) 為至第 i 根止近 k 根 r 之每根平均, noise 為各根 r 之捨入量(無值者 0)
let sideOf = (close, W, need) => {
    let last = -1
    //span, 漲跌所跨之根數(前一根為缺值者大於 1)
    let span = new Array(close.length).fill(NaN)
    let u = close.map((c, i) => {
        let j = last
        if (Number.isNaN(c)) {
            return NaN
        }
        last = i
        if (j < 0) {
            return NaN
        }
        span[i] = i - j
        return lnRatio(c, close[j])
    })
    //跨 m 根之漲跌, 其變異為每根之 m 倍: 除以 m 後才平均; 全無漲跌(0)者不可當除數, 視為無值
    let vol = rmsOf(u.map((x, i) => x * x / span[i]), W, need).map((v) => (v > 0 ? v : NaN))
    //標準化之分母為其前 W 根者, 即前一根之 vol(第 0 根無漲跌)
    let r = u.map((x, i) => x / vol[i - 1])
    let noise = r.map((x, i) => (Number.isNaN(x) ? 0 : (1 + Math.abs(x)) / vol[i - 1]))
    let p = packOf(r)
    //cum, 有值者所跨根數之累計
    let cum = [0]
    r.forEach((x, i) => {
        if (!Number.isNaN(x)) {
            cum.push(cum[cum.length - 1] + span[i])
        }
    })
    let rate = (i, k, needK) => {
        let lo = p.at[Math.max(0, i + 1 - k)]
        let hi = p.at[i + 1]
        return meanOf(p, i + 1, k, needK) * ((hi - lo) / (cum[hi] - cum[lo]))
    }
    return { r, vol, rate, noise }
}


//placeOf, 各根之近 k 根 r 之累加路徑(自窗內第一個有值者起)之末值位於最低(−1)與最高(+1)之間何處; 有值者不足 need、最高等於最低者 NaN
//每 k 根為一區塊, 各窗由前一區塊之尾段與本區塊之前段組成, 各段之極值依序累加而得, 故耗時與 k 無關; 只累加窗內之值而不以整條之累加和相減, 窗外之大漲跌不留下誤差
let placeOf = (r, k, need) => {
    let n = r.length
    let { at } = packOf(r)
    let out = new Array(n).fill(NaN)
    //tailLo、tailHi, 前一區塊第 j 根至其末之路徑之最低、最高, 以該區塊末個有值者為 0; 無有值者為 ±Infinity
    let tailLo = []
    let tailHi = []
    for (let b = 0; b < n; b += k) {
        let end = Math.min(n, b + k)
        //前段以本區塊第一個有值者為 0; first 為其 r, 即尾段之末點至該點之漲跌
        let first = NaN
        let s = 0
        let lo = Infinity
        let hi = -Infinity
        for (let i = b; i < end; i++) {
            if (!Number.isNaN(r[i])) {
                if (Number.isNaN(first)) {
                    first = r[i]
                }
                else {
                    s += r[i]
                }
                lo = Math.min(lo, s)
                hi = Math.max(hi, s)
            }
            let j = Math.max(0, i + 1 - k)
            if (at[i + 1] - at[j] < need) {
                continue
            }
            let shift = Number.isNaN(first) ? 0 : first
            let min = j < b ? Math.min(lo, tailLo[j - b + k] - shift) : lo
            let max = j < b ? Math.max(hi, tailHi[j - b + k] - shift) : hi
            if (max > min) {
                out[i] = 2 * ((s - min) / (max - min)) - 1
            }
        }
        s = 0
        lo = Infinity
        hi = -Infinity
        for (let i = end - 1; i >= b; i--) {
            if (!Number.isNaN(r[i])) {
                lo = Math.min(lo, s)
                hi = Math.max(hi, s)
                s -= r[i]
            }
            tailLo[i - b] = lo
            tailHi[i - b] = hi
        }
    }
    return out
}


/**
 * 兩條價格序列之相對強弱之讀數：「近期誰領先」乘上「兩條目前在各自近期高低之間之位置」
 *
 * 讀數為正表示其後a較b強，為負表示其後b較a強；所依之規律為兩條都在高處時剛領先者續強、都在低處時剛領先者轉弱。此規律只供參考，本套件未檢定，不同標的與週期未必成立。
 * 第i根只用第i根及其以前之收盤(規則帳本E8)：
 * ①漲跌u = ln(收盤 ÷ 前一個已知之收盤)，所跨之根數為m(無缺值時為1)；當根缺值者無漲跌。每根波動 = 近window根之u² ÷ m之平均之平方根。標準化漲跌r = u ÷ 前一根之每根波動(故不含當根)。
 * ②對leads之每個k：g = (a近k根r之每根平均 − b者) × k，每根平均為r之和 ÷ 所跨根數之和；除以g於前window根(不含當根)之均方根，截於±clip。lead為各k之平均。
 * ③對places之每個k與兩條各一：近k根r之累加路徑，其末值位於最低(−1)與最高(+1)之間何處；place為全部之平均。路徑自窗內第一個有值者起，不把其前之0當成一點，即比較近k根之收盤水準而非近k根漲跌之起訖：各根同向者恆為±1，k為2者只有±1，窗內只有一根有值者無高低而無值。
 * ④value = lead × place；vol = 兩條各自之每根波動(近window根，含當根)之平均。
 * 四個量同時有值或同時為NaN，故只須檢查其一，四者亦取自相同之根；只要其中一個量時，可算之根仍受其餘三者所限。下列之根為NaN：任一視窗之有值者不足minShare × 其根數(歷史不足亦然)；某視窗全無漲跌；路徑之最高等於最低；兩條之漲跌逐根相同而只差捨入(含恰成固定倍數者；g之均方根不大於1e-8，或不大於由收盤之捨入推得之量，後者於每根波動約1e-7以下時較大)。
 * 缺值：各視窗層層相依，預設之minShare於缺值占5%時約八成之根可算，占一成以上時幾乎全無，須調低minShare。當根任一條缺值而有值者仍足者照算，取至該條最後已知之收盤；其lead之誤差為其他根之4倍以上，要求準確者自行略去。
 * 由讀數換成幅度：於一段資料以過原點之最小平方定slope(其後h根a比b多走之對數比例 ÷ vol，對value)，其後slope × value × vol即該對數比例之推估，須於時間上不重疊之另一段核對(例見README)。本套件不附任何係數。
 * 限制：兩條須為同一時間軸、同一週期(同一索引為同一時刻)；相鄰各根之視窗高度重疊，不是獨立樣本；只比兩條之相對強弱，不含整體漲跌；幅度常小於一買一賣兩條之成本。耗時與根數 × (window與leads之和)成正比，與places之大小無關。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-pairLead.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} closeA 輸入a各根之收盤陣列(有效數字須 > 0，數字字串可；非有效數字視為缺值)，無效時拋錯並帶索引
 * @param {Array} closeB 輸入b各根之收盤陣列，判準同closeA，長度須同closeA
 * @param {Integer} window 輸入標準化與波動所用之根數正整數(數字字串可)，無效時拋錯
 * @param {Array} leads 輸入判「誰領先」之各根數陣列(嚴格遞增之正整數，至少1個，數字字串可)，無效時拋錯並帶索引
 * @param {Array} places 輸入判「所在位置」之各根數陣列(嚴格遞增、大於1之整數，至少1個，數字字串可)，無效時拋錯並帶索引
 * @param {Object} [opt={}] 輸入設定物件，預設{}；給了而非一般物件時拋錯
 * @param {Number} [opt.minShare=0.8] 輸入各視窗之有值者之最低比例，大於0且不大於1之數(數字字串可；決定樣本集合之嚴格鍵，給了而無效時拋錯)，預設0.8
 * @param {Number} [opt.clip=3] 輸入各k之領先量之絕對值上限正數(數字字串可；改變讀數之嚴格鍵，給了而無效時拋錯)，預設3
 * @returns {Object} 回傳{ value, lead, place, vol }，皆為長度同closeA之陣列，不可算之根為NaN
 * @example
 *
 * let r = pairLead([1, 2, 4, 2, 4, 8, 16], [1, 2, 1, 2, 8, 4, 8], 2, [1], [3], { minShare: 1 })
 * console.log(r.value.map((v) => v.toFixed(4)))
 * // => [ 'NaN', 'NaN', 'NaN', 'NaN', 'NaN', '0.7060', '0.2715' ]
 *
 */
function pairLead(closeA, closeB, window, leads, places, opt) {
    let a = readPositives(closeA, 'closeA')
    let b = readPositives(closeB, 'closeB')
    if (b.length !== a.length) {
        throw fail('closeB', 'an array with the same length as closeA')
    }
    let W = readInt(window, 'window', ...POS_INT)
    let ks = readWindows(leads, 'leads')
    //1 根之路徑只有一點, 恆無高低
    let ps = readWindows(places, 'places', [{ min: 2 }, 'an integer greater than 1'])
    let rd = readOpt('pairLead', opt)
    let minShare = strictNum(rd, 'minShare', 0.8, { gt: 0, max: 1 }, 'a number within (0, 1]')
    let clip = strictNum(rd, 'clip', 3, { gt: 0 }, 'a positive number')

    let needW = needOf(minShare, W)
    let A = sideOf(a, W, needW)
    let B = sideOf(b, W, needW)
    let noise = A.noise.map((x, i) => x + B.noise[i])

    //各 k 之領先量: 以其前 W 根之均方根標準化後截尾
    let zs = ks.map((k) => {
        let need = needOf(minShare, k)
        let g = a.map((_, i) => (A.rate(i, k, need) - B.rate(i, k, need)) * k)
        let rms = rmsOf(g.map((x) => x * x), W, needW)
        //其前 W 根之 g 共用到第 i − W − k + 1 ~ i − 1 根之 r
        let worst = maxOf(noise, W + k - 1)
        return g.map((x, i) => (rms[i - 1] > Math.max(FLAT, ROUND * worst[i - 1]) ? Math.max(-clip, Math.min(clip, x / rms[i - 1])) : NaN))
    })
    //各 k 之位置: 兩條先相加(與兩條之次序無關, 對調後逐位相同)
    let qs = ps.map((k) => {
        let need = needOf(minShare, k)
        let pb = placeOf(B.r, k, need)
        return placeOf(A.r, k, need).map((x, i) => x + pb[i])
    })

    let out = { value: [], lead: [], place: [], vol: [] }
    a.forEach((_, i) => {
        let lead = zs.reduce((s, z) => s + z[i], 0) / ks.length
        let place = qs.reduce((s, q) => s + q[i], 0) / (2 * ps.length)
        let vol = (A.vol[i] + B.vol[i]) / 2
        //任一不可算者四者皆 NaN; 加 0 使 −0 記為 0
        let ok = !Number.isNaN(lead + place + vol)
        out.value.push(ok ? lead * place + 0 : NaN)
        out.lead.push(ok ? lead + 0 : NaN)
        out.place.push(ok ? place : NaN)
        out.vol.push(ok ? vol : NaN)
    })
    return out
}


export default pairLead
