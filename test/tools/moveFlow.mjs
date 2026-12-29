import touchReward from '../../src/touchReward.mjs'
import fitMove from '../../src/fitMove.mjs'
import { lcg } from './synth.mjs'


//整條流程之測試資料與統計量: 分數 ⇒ 方向 ⇒ touchReward ⇒ fitMove ⇒ 最高級之 2 倍目標之 reward, 與分數循環位移後整條重算之對照


//N、STOP、HORIZON、MULTIPLES, 固定之設定; SHIFTS, 對照之 40 種循環位移
let N = 2400
let STOP = 0.01
let HORIZON = 3
let MULTIPLES = [1, 2]
let SHIFTS = Array.from({ length: 40 }, (_, q) => 50 + q * 58)


//makeFlow, 合成之 { score, bars }: 分數逐根獨立、均勻於 (−1, 1); 第 i 根之報酬 = ±1% 之均勻雜訊 + edge × 第 i − 1 根之分數(edge 為 0 即未植入)
let makeFlow = (seed, edge) => {
    let rnd = lcg(seed)
    let score = Array.from({ length: N }, () => rnd() * 2 - 1)
    let close = [100]
    let high = [100.1]
    let low = [99.9]
    for (let i = 1; i < N; i++) {
        let p = close[i - 1]
        let c = p * (1 + (rnd() - 0.5) * 0.02 + edge * score[i - 1])
        close.push(c)
        high.push(Math.max(p, c) * 1.001)
        low.push(Math.min(p, c) * 0.999)
    }
    return { score, bars: { high, low, close } }
}


//runFlow, { top, bottom, min, max }: 最高級與最低級之 2 倍目標之 reward, 及對照(位移後整條重算)之最高級之最小、最大
let runFlow = (seed, edge) => {
    let { score, bars } = makeFlow(seed, edge)
    let stop = new Array(N).fill(STOP)
    let fit = (shift) => {
        let s = score.map((_, i) => score[(i + shift) % N])
        let result = touchReward(bars, s.map((v) => Math.sign(v)), stop, HORIZON, { multiples: MULTIPLES })
        return fitMove([{ score: s, result, lo: 0, hi: N }]).grades.map((g) => g.reward[1])
    }
    let real = fit(0)
    let nul = SHIFTS.map((h) => fit(h)[2])
    return { top: real[2], bottom: real[0], min: Math.min(...nul), max: Math.max(...nul) }
}


export { runFlow }
