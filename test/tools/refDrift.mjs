import touchReward from '../../src/touchReward.mjs'
import { lcg } from './synth.mjs'


//driftMove 之獨立參考解與對接 touchReward 之測試資料(皆不匯入 driftMove、firstPassage, 亦不用任何首達之公式)


//walkOnGrid, 整數格點上之隨機漫步之機率分佈逐步推進: 止損距離 stop 分為 cells 格(格距 h), 每步上或下一格, 每步之時間 h² ÷ vol² 根
//  每步往目標之機率 = ½ + μh ÷ (2 vol²)(μ 取該步中點時之漂移), 故每步之平均為 μ × 時間、變異數為 vol² × 時間(捨去 μ 之平方項); 兩者與連續過程之差皆為 h² 級
//  回傳 [先達目標之機率, 先碰止損之機率, 平均根數]; 尚未結束之機率低於 1e-13 時停止; m × cells 須為整數
let walkOnGrid = (drift, vol, stop, m, decay, cells) => {
    let h = stop / cells
    let dt = (h / vol) ** 2
    let top = cells + m * cells
    let P = new Float64Array(top + 1)
    P[cells] = 1
    let hit = 0
    let miss = 0
    let bars = 0
    let live = 1
    for (let j = 0; live > 1e-13; j++) {
        let mu = decay === null ? drift : drift * Math.exp(-(j + 0.5) * dt / decay)
        let up = 0.5 + mu * h / (2 * vol * vol)
        let Q = new Float64Array(top + 1)
        for (let i = 1; i < top; i++) {
            Q[i + 1] += P[i] * up
            Q[i - 1] += P[i] * (1 - up)
        }
        bars += live * dt
        miss += Q[0]
        hit += Q[top]
        Q[0] = 0
        Q[top] = 0
        P = Q
        live = Q.reduce((t, v) => t + v, 0)
    }
    return [hit, miss, bars]
}


//refineGrid, 格數 8、16、32(每次格距減半)之參考解及其離散誤差, 各量依序為先達目標之機率、先碰止損之機率、平均根數:
//  離散誤差為 c h² + O(h⁴), 故 f(16) − f(32) = 3 c h32², 最細者之誤差 = |f(16) − f(32)| ÷ 3; 外插 (4 f(32) − f(16)) ÷ 3 消去 h² 項, 其誤差至多為相鄰兩次外插之差
//  回傳 { grid: [格數 8、16、32 之值], err: 最細者之誤差, best: 外插值, errBest: 外插值之誤差之界 }
let refineGrid = (drift, vol, stop, m, decay) => {
    let grid = [8, 16, 32].map((cells) => walkOnGrid(drift, vol, stop, m, decay, cells))
    let ext = (a, b) => b.map((v, q) => (4 * v - a[q]) / 3)
    let first = ext(grid[0], grid[1])
    let best = ext(grid[1], grid[2])
    return {
        grid,
        err: grid[2].map((v, q) => Math.abs(grid[1][q] - v) / 3),
        best,
        errBest: best.map((v, q) => Math.abs(first[q] - v)),
    }
}


//tickWalk, 整數檔位之隨機漫步價格上以 touchReward 量得之實際結果: 每根恰上或下 1 檔(高、低為該根起訖兩價), 故必恰達界線而無跳空
//  每 H 根只取一個起點, 各起點之結果視窗不重疊, 彼此獨立; 每根往上之機率 ½ + bias ÷ 2 ⇒ 每根平均 bias 檔、標準差 √(1 − bias²) 檔; 止損距離為 K 檔 ÷ 該根之收
//  回傳 { price, outcome, bars }: price 為起始價, 後二者為 [倍數][起點]
let tickWalk = ({ seed, bias, side, K, H, multiples, starts }) => {
    let rnd = lcg(seed)
    let price = 2 ** 20
    let n = starts * H + 1
    let close = [price]
    for (let i = 1; i < n; i++) {
        close.push(close[i - 1] + (rnd() < 0.5 + bias / 2 ? 1 : -1))
    }
    let prev = (i) => close[Math.max(i - 1, 0)]
    let r = touchReward({
        high: close.map((c, i) => Math.max(c, prev(i))),
        low: close.map((c, i) => Math.min(c, prev(i))),
        close,
    }, close.map((_, i) => (i % H === 0 ? side : 0)), close.map((c) => K / c), H, { multiples })
    let at = (rows) => rows.map((row) => row.filter((_, i) => i % H === 0 && i < starts * H))
    return { price, outcome: at(r.outcome), bars: at(r.bars) }
}


export { walkOnGrid, refineGrid, tickWalk }
