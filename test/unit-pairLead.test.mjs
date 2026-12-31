import assert from 'assert/strict'
import pairLead from '../src/pairLead.mjs'
import { lcg, sameArr, sameDeep, throwsMsg } from './tools/synth.mjs'
import { KEYS, refPair, pairCase } from './tools/refPair.mjs'


//規格出處: 規則帳本 E8(pairLead)、C1(輸入之檢測)、C2(因果)、C3(數值計算)與 src/pairLead.mjs 之 JSDoc


let SECRET = 'S3CRET-pair'


//walkPair, 兩條相關之收盤(共同之漲跌加各自之漲跌, 波動會聚集, 平均大小由 size 定); 逐根相異
let walkPair = (n, seed, size = 0.02) => {
    let rnd = lcg(seed)
    let level = 0
    let [pa, pb] = [100, 37]
    let [a, b] = [[], []]
    for (let i = 0; i < n; i++) {
        level = 0.95 * level + 0.6 * (rnd() - 0.5)
        let s = size * Math.exp(level)
        let common = s * (rnd() - 0.5)
        pa *= Math.exp(common + 0.7 * s * (rnd() - 0.5))
        pb *= Math.exp(common + 0.7 * s * (rnd() - 0.5))
        a.push(pa)
        b.push(pb)
    }
    return [a, b]
}

//holes, 依序列位置把某些根改為缺值
let holes = (x, at) => x.map((v, i) => (at.includes(i) ? NaN : v))

let finite = (x) => x.filter((v) => Number.isFinite(v)).length
let near = (x, y, tol = 1e-12) => Math.abs(x - y) < tol
let allNaN = (r, n) => KEYS.every((key) => r[key].length === n && r[key].every((v) => Number.isNaN(v)))


describe('unit-pairLead', function() {

    it('E8a 手算: 兩條收盤依倍數漲跌者, 四個量與手算相符; 首個可算之根之前四者皆 NaN; 截尾取 ±clip', function() {
        //規格: E8 之定義. 以 ln 2 為單位, a 之漲跌 = +1 +1 −1 +1 +1 +1, b = +1 −1 +1 +2 −1 +1; window 2 ⇒ 第 3 根起 r: a = −1 1 1 1, b = 1 2 −s s(s = 1 ÷ √2.5)
        let a = [1, 2, 4, 2, 4, 8, 16]
        let b = [1, 2, 1, 2, 8, 4, 8]
        let s = 1 / Math.sqrt(2.5)
        //g(第 3 根起) = −2、−1、1 + s、1 − s; 第 5 根起有前 2 根之 g
        let lead = [(1 + s) / Math.sqrt(2.5), (1 - s) / Math.sqrt((1 + (1 + s) ** 2) / 2)]
        //近 3 根之路徑: 第 5 根 a = −1 0 1(末值最高)、b = 1 3 3 − s; 第 6 根兩條皆末值最高
        let place = [1 - s / 2, 1]
        let vol = [Math.LN2 * (1 + Math.sqrt(2.5)) / 2, Math.LN2]
        let r = pairLead(a, b, 2, [1], [3], { minShare: 1 })
        assert.deepEqual(Object.keys(r), KEYS)
        for (let key of KEYS) {
            assert.ok(r[key].slice(0, 5).every((v) => Number.isNaN(v)), key)
        }
        for (let k of [0, 1]) {
            let i = 5 + k
            assert.ok(near(r.lead[i], lead[k]) && near(r.place[i], place[k]) && near(r.vol[i], vol[k]) && near(r.value[i], lead[k] * place[k]), `${i}`)
        }
        //截尾: 第 5 根之領先量 1.03 超過 1; 對調者取 −1
        let up = pairLead(a, b, 2, [1], [3], { minShare: 1, clip: 1 })
        let down = pairLead(b, a, 2, [1], [3], { minShare: 1, clip: 1 })
        assert.deepEqual([up.lead[5], down.lead[5]], [1, -1])
        assert.ok(near(up.value[5], place[0]) && near(up.lead[6], lead[1]))
    })

    it('E8b 與獨立參考解逐值相符: 亂數 2,000 組(缺值、常數段、極端價格、恰成固定倍數、差異在近零門檻附近、波動忽大忽小; 各種視窗、minShare、clip), 有值者皆為有限數', function() {
        //規格: E8 之全部. 容差為收盤之捨入經標準化放大所能造成之差, 由參考解逐根給出(test/tools/refPair.mjs)
        let rnd = lcg(20)
        let some = {}
        let count = [0, 0, 0]
        for (let q = 0; q < 2000; q++) {
            let { kind, args } = pairCase(rnd)
            let [a, b, W, ls, ps, minShare, clip] = args
            let got = pairLead(a, b, W, ls, ps, { minShare, clip })
            let want = refPair(...args)
            for (let key of KEYS) {
                assert.equal(got[key].length, a.length)
                want[key].forEach((w, i) => {
                    let g = got[key][i]
                    //均方根距門檻不到一成者, 兩種算法之捨入可使有無值不同
                    if (want.edge[i] && Number.isNaN(w) !== Number.isNaN(g)) {
                        count[2]++
                        return
                    }
                    let ok = Number.isNaN(w) ? Number.isNaN(g) : Number.isFinite(g) && Math.abs(g - w) <= want.tol[key][i]
                    assert.ok(ok, `${q} ${kind} ${key}[${i}] ${g} ${w}`)
                    count[Number.isNaN(w) ? 0 : 1]++
                })
            }
            some[kind] = (some[kind] || 0) + (finite(want.value) > 0 ? 1 : 0)
        }
        //各類皆有可算者(否則比對無鑑別力); 恰成固定倍數者須有缺值而兩條之缺值不同處才可算
        assert.ok(['usual', 'same', 'near', 'flat', 'extreme', 'shift'].every((kind) => some[kind] > 70), JSON.stringify(some))
        assert.ok(count[0] > 1e5 && count[1] > 1e5 && count[2] < 400, `${count}`)
    })

    it('E8c a、b 對調: value、lead 變號, place、vol 不變(逐位)', function() {
        //規格: g 對調後恰為相反數; place、vol 對兩條對稱
        let [a, b] = walkPair(400, 21)
        a = holes(a, [120, 121, 260])
        let r = pairLead(a, b, 50, [4, 16], [20, 80])
        let s = pairLead(b, a, 50, [4, 16], [20, 80])
        let neg = (x) => x.map((v) => (v === 0 ? 0 : -v))
        assert.ok(finite(r.value) > 200 && r.value.some((v) => v > 0) && r.value.some((v) => v < 0))
        assert.ok(sameArr(s.value, neg(r.value)) && sameArr(s.lead, neg(r.lead)))
        assert.ok(sameArr(s.place, r.place) && sameArr(s.vol, r.vol))
    })

    it('E8d 兩條各乘正數(含 1e200 級): 四個量不變(只差比值之捨入)', function() {
        //規格: 只用收盤之比值
        let [a, b] = walkPair(400, 31)
        let r = pairLead(a, b, 50, [4, 16], [20, 80])
        assert.ok(finite(r.value) > 200)
        for (let [ka, kb] of [[3.7, 1], [1, 1000], [1e-200, 7], [0.125, 1e200]]) {
            let s = pairLead(a.map((v) => v * ka), b.map((v) => v * kb), 50, [4, 16], [20, 80])
            assert.ok(KEYS.every((key) => s[key].every((v, i) => (Number.isNaN(r[key][i]) ? Number.isNaN(v) : near(v, r[key][i], 1e-10)))), `${ka} ${kb}`)
        }
    })

    it('E8e(C2) 只用當根及其以前之收盤: 截短或改動第 K 根以後之收盤(含改為缺值), 第 K 根以前四個量逐位相同, 第 K 根起有變', function() {
        let [a, b] = walkPair(420, 41)
        a = holes(a, [70, 238])
        let run = (x, y) => pairLead(x, y, 40, [4, 16], [20, 60])
        let full = run(a, b)
        //K 恰為與不為位置根數之倍數者各一
        for (let K of [240, 251]) {
            assert.ok(finite(full.value.slice(0, K)) > 100)
            let cut = run(a.slice(0, K), b.slice(0, K))
            for (let key of KEYS) {
                assert.ok(sameArr(cut[key], full[key].slice(0, K)), key)
            }
            let mods = [
                [(v, i) => (i >= K ? v * (1 + 0.01 * (i % 7)) : v), (v) => v],
                [(v) => v, (v, i) => (i >= K ? v * (1 + 0.02 * (i % 5)) : v)],
                [(v, i) => (i >= K && i % 3 === 0 ? NaN : v), (v, i) => (i >= K ? v * 1e6 : v)],
            ]
            for (let [fa, fb] of mods) {
                let r = run(a.map(fa), b.map(fb))
                for (let key of KEYS) {
                    assert.ok(sameArr(r[key].slice(0, K), full[key].slice(0, K)), key)
                    assert.ok(!sameArr(r[key].slice(K), full[key].slice(K)), key)
                }
            }
        }
    })

    it('E8f 缺值: 漲跌對前一個已知之收盤; 跨 m 根者之變異以每根計(÷ m), 平均以所跨之根數為分母; 當根缺值者無漲跌; 各種缺值之寫法同結果', function() {
        //規格: E8〈缺值〉. 以 ln 2 為單位, a 之漲跌 = 1、無、2(第 3 根對第 1 根, 跨 2 根)、1、−1; b = 1 1 −1 1 −1; window 2、minShare 0.5 ⇒ 視窗有 1 個即可
        let a = [1, 2, NaN, 8, 16, 8]
        let b = [1, 2, 4, 2, 4, 2]
        let r = pairLead(a, b, 2, [1], [2], { minShare: 0.5 })
        //a 之每根波動: 第 2 根 1、第 3 根 √(4 ÷ 2) = √2、第 4 根 √((2 + 1) ÷ 2) ⇒ r_a(第 3 ~ 5 根) = 2、1 ÷ √2、−1 ÷ √1.5; r_b = −1、1、−1
        //g(第 3 根) = 2 ÷ 2 + 1 = 2, g(第 4 根) = 1 ÷ √2 − 1, g(第 5 根) = 1 − 1 ÷ √1.5; 第 2 根 a 無漲跌故 g 無值
        let g = [2, Math.SQRT1_2 - 1, 1 - 1 / Math.sqrt(1.5)]
        assert.ok(KEYS.every((key) => [0, 1, 2, 3].every((i) => Number.isNaN(r[key][i]))))
        assert.ok(near(r.lead[4], g[1] / 2) && near(r.lead[5], g[2] / Math.sqrt((g[0] ** 2 + g[1] ** 2) / 2)), `${r.lead}`)
        //近 2 根之路徑: 第 4 根兩條皆漲 ⇒ 1, 第 5 根皆跌 ⇒ −1
        assert.deepEqual(r.place.slice(4), [1, -1])
        assert.ok(near(r.vol[4], Math.LN2 * (Math.sqrt(1.5) + 1) / 2) && near(r.vol[5], Math.LN2))
        //多根合計: 第 5 根之近 3 根, a 之和 = 2 + 1 ÷ √2 − 1 ÷ √1.5 而所跨為 4 根(第 2 根亦在內), b 為 −1 ÷ 3
        let three = pairLead(a, b, 5, [1, 3], [2], { minShare: 0.2, clip: 1e9 })
        let one = pairLead(a, b, 5, [1], [2], { minShare: 0.2, clip: 1e9 })
        let want = refPair(a, b, 5, [1, 3], [2], 0.2, 1e9)
        assert.ok(near(three.lead[5], want.lead[5]) && !near(three.lead[5], one.lead[5], 1e-3))
        //首根缺值者: 第一個已知之收盤無漲跌, 其餘與去掉首根者相同
        let shifted = pairLead([NaN, ...a], [NaN, ...b], 2, [1], [2], { minShare: 0.5 })
        assert.ok(KEYS.every((key) => sameArr(shifted[key].slice(1), r[key])))
        for (let mark of [null, undefined, '-', '', Infinity, true, {}]) {
            let got = pairLead(a.map((v) => (Number.isNaN(v) ? mark : v)), b, 2, [1], [2], { minShare: 0.5 })
            assert.ok(sameDeep(got, r), String(mark))
        }
    })

    it('E8f2 缺值不使每根波動偏大: 缺值一成五時, vol 相對於無缺值者之平均偏差在 1% 內(跨根之漲跌當成一根者約偏大 8%)', function() {
        //規格: E8〈缺值〉之理由. 漲跌逐根獨立者, 每根波動之期望不因缺值而變
        let rnd = lcg(33)
        let [pa, pb] = [100, 100]
        let [a, b] = [[], []]
        for (let i = 0; i < 6000; i++) {
            pa *= Math.exp(0.02 * (rnd() - 0.5))
            pb *= Math.exp(0.02 * (rnd() - 0.5))
            a.push(pa)
            b.push(pb)
        }
        let gone = (x) => x.map((v) => (rnd() < 0.15 ? NaN : v))
        let full = pairLead(a, b, 200, [4], [20], { minShare: 0.3 })
        let miss = pairLead(gone(a), gone(b), 200, [4], [20], { minShare: 0.3 })
        let bias = []
        miss.vol.forEach((v, i) => {
            if (Number.isFinite(v) && Number.isFinite(full.vol[i])) {
                bias.push(v / full.vol[i] - 1)
            }
        })
        assert.ok(bias.length > 5000)
        assert.ok(Math.abs(bias.reduce((s, v) => s + v, 0) / bias.length) < 0.01)
    })

    it('E8g 缺值之界線(恰足、差一): 標準化之視窗、波動之視窗、領先之根數、領先量之視窗、位置之根數各自恰足者可算、少一個者四個量皆 NaN', function() {
        //規格: 各視窗之有值者不足 minShare × 根數者無值(minShare 預設 0.8). 一個缺值使該根之漲跌無值(次根之漲跌跨過它)
        let [a, b] = walkPair(600, 51)
        let i = 500
        let at = (W, ls, ps, miss, side) => {
            let r = pairLead(side === 0 ? holes(a, miss) : a, side === 1 ? holes(b, miss) : b, W, ls, ps)
            let ok = Number.isFinite(r.value[i])
            assert.ok(KEYS.every((key) => Number.isFinite(r[key][i]) === ok))
            return ok
        }
        for (let side of [0, 1]) {
            //標準化之視窗(第 i 根之前 10 根, 需 8): 缺 2 可算、缺 3 不可算; 波動之視窗(第 i − 9 ~ i 根)兩者皆只缺 2
            assert.equal(at(10, [1], [40], [i - 2, i - 1], side), true)
            assert.equal(at(10, [1], [40], [i - 10, i - 2, i - 1], side), false)
            //波動之視窗(含第 i 根): 缺 2 可算、缺 3 不可算; 其前 10 根皆只缺 2
            assert.equal(at(10, [20], [40], [i - 2, i], side), true)
            assert.equal(at(10, [20], [40], [i - 2, i - 1, i], side), false)
            //領先之根數 10(需 8): 缺 2 可算、缺 3 不可算
            assert.equal(at(200, [10], [100], [i - 2, i - 1], side), true)
            assert.equal(at(200, [10], [100], [i - 3, i - 2, i - 1], side), false)
            //領先量之視窗(前 10 根之 g, 需 8; 領先 2 根者一個缺值使 2 個 g 無值): 有值者 8 可算、7 不可算
            assert.equal(at(10, [2], [40], [i - 6], side), true)
            assert.equal(at(10, [2], [40], [i - 3, i - 2], side), false)
            //位置之根數 50(需 40): 缺 10 可算、缺 11 不可算
            let miss = Array.from({ length: 11 }, (_, k) => i - 11 + k)
            assert.equal(at(200, [1], [50], miss.slice(1), side), true)
            assert.equal(at(200, [1], [50], miss, side), false)
        }
    })

    it('E8h minShare 之界: 首個可算之根隨所需根數; 浮點乘積略大於整數者(0.07 × 100)恰足即可算; 未給者為 0.8、clip 為 3', function() {
        //規格: 漲跌自第 1 根起; 標準化需前 W 根有 need 個 ⇒ 第 need + 1 根起; 領先量又需前 W 根有 need 個 g ⇒ 第 2 × need + 1 根起
        let [a, b] = walkPair(200, 61)
        let first = (W, share, k = 2) => pairLead(a, b, W, [1], [k], { minShare: share }).value.findIndex((v) => Number.isFinite(v))
        assert.equal(first(100, 0.07, 100), 15)
        assert.equal(first(100, 0.075, 100), 17)
        assert.equal(first(10, 1), 21)
        assert.equal(first(10, 0.8), 17)
        assert.equal(first(10, 0.71), 17)
        //容許恰為 4 × 2^-52: minShare × 2 為 1 + 4 × 2^-52 者視為 1, 多 1 × 2^-52 者即為 2
        assert.equal(first(2, 0.5 * (1 + 4 * Number.EPSILON)), 3)
        assert.equal(first(2, 0.5 * (1 + 5 * Number.EPSILON)), 5)
        //位置之根數大於前二者之所需者由其決定: minShare 1、位置 30 根 ⇒ 標準化漲跌第 11 根起, 滿 30 個於第 40 根
        assert.equal(first(10, 1, 30), 40)
        //預設值: 前提為截尾確有作用
        let base = pairLead(a, b, 10, [1], [20])
        assert.ok(base.lead.some((v) => Math.abs(v) === 3))
        assert.ok(sameDeep(base, pairLead(a, b, 10, [1], [20], { minShare: 0.8, clip: 3 })))
    })

    it('E8i 截尾: 各 k 之領先量先各自截於 ±clip 再平均; 單一 k 者為未截之值夾於 ±clip', function() {
        //規格: E8 之 lead
        let [a, b] = walkPair(500, 71)
        let run = (ls, clip) => pairLead(a, b, 40, ls, [20], { clip })
        let raw = run([8], 1e9)
        let cut = run([8], 0.5)
        assert.ok(raw.lead.filter((v) => Math.abs(v) > 0.5).length > 50 && raw.lead.filter((v) => Math.abs(v) < 0.5).length > 50)
        assert.ok(sameArr(cut.lead, raw.lead.map((v) => Math.max(-0.5, Math.min(0.5, v)))))
        let both = run([2, 8], 0.5)
        let two = run([2], 0.5)
        let i = both.lead.findIndex((v, j) => Math.abs(two.lead[j]) === 0.5 && Math.abs(cut.lead[j]) < 0.5)
        assert.ok(i > 0 && finite(both.lead) > 300)
        assert.ok(both.lead.every((v, j) => Number.isNaN(v) || near(v, (two.lead[j] + cut.lead[j]) / 2)))
    })

    it('E8j 無從判斷誰領先者 NaN: 任一條收盤固定; 兩條之漲跌相同而只差捨入(固定倍數、平方), 不論波動多小、視窗多短; 波動同樣小而各自漲跌者可算', function() {
        //規格: E8〈近零之領先量〉. 每根波動 1e-8 時捨入約為波動之 2e-8 倍, 只用固定之 1e-8 者擋不住
        for (let size of [1e-8, 1e-6, 1e-2]) {
            let [a, b] = walkPair(300, 81, size)
            for (let [W, ls] of [[30, [1, 24]], [5, [24]], [1, [1]], [1, [40]]]) {
                let run = (x, y) => pairLead(x, y, W, ls, [3, 40])
                let flat = a.map(() => 100)
                assert.ok(allNaN(run(flat, flat), 300) && allNaN(run(a, flat), 300) && allNaN(run(flat, b), 300))
                for (let same of [(v) => v, (v) => v * 3, (v) => v / 7, (v) => v * 0.9999, (v) => v * v]) {
                    assert.ok(allNaN(run(a, a.map(same)), 300), `${size} ${W} ${ls} ${same}`)
                }
                assert.ok(finite(run(a, b).value) > 190, `${size} ${W} ${ls}`)
            }
        }
        //波動由大轉小: 捨入量取所涉各根之最大者, 不只看當根
        let [a] = walkPair(300, 83, 1e-2)
        let [quiet] = walkPair(300, 84, 1e-9)
        let turn = a.map((v, i) => (Math.floor(i / 60) % 2 === 1 ? 100 * quiet[i] / quiet[0] : v))
        assert.ok(allNaN(pairLead(turn, turn.map((v) => v * 3), 5, [24], [40]), 300))
        //一般之波動下, 只差 1e-12 者(遠大於捨入)為固定門檻所擋, 差 1e-8 者可算
        let rnd = lcg(82)
        let noise = a.map(() => rnd() - 0.5)
        let part = (d) => pairLead(a, a.map((v, i) => v * 3 * (1 + d * noise[i])), 30, [1, 24], [10, 40])
        assert.ok(allNaN(part(1e-12), 300) && finite(part(1e-8).value) > 150)
        //恰等於 1e-8 者無值(須大於), 略大者有值: b 於第 2 根不變而其前無領先量 ⇒ 第 3 根所用之均方根 = a 第 2 根之漲跌 ÷ 第 1 根之漲跌
        let ln = (c, p) => Math.log1p((c - p) / p)
        let exact = 0
        for (let m = 1; m <= 200; m++) {
            let p2 = 100 + m * Math.pow(2, -30)
            let p0 = 100 / Math.exp(ln(p2, 100) / 1e-8)
            let at = (p) => pairLead([p, 100, p2, 101], [50, 51, 51, 50.5], 2, [1], [2], { minShare: 0.5 }).value[3]
            if (ln(p2, 100) / ln(100, p0) === 1e-8) {
                assert.ok(Number.isNaN(at(p0)) && Number.isFinite(at(p0 * (1 + 1e-12))), `${m}`)
                exact++
            }
        }
        assert.ok(exact > 0)
    })

    it('E8k 位置: 自窗內第一個有值者起算, 不把其前之 0 當成一點; 同向者 ±1; 只有一根有值、最高等於最低者無值; lead 為 0 而 place 為負者 value 為 0(不為 −0)', function() {
        //規格: E8 之 place. 第 299 根兩條皆跌, 第 300 根起收盤不再變動(漲跌為 0)
        let [a, b] = walkPair(380, 91)
        let flatten = (x, down) => x.map((v, i) => (i < 299 ? v : x[298] * down))
        let x = flatten(a, 0.99)
        let y = flatten(b, 0.98)
        let r = pairLead(x, y, 100, [3], [5])
        //第 302 根: 近 3 根漲跌皆 0 ⇒ lead 0; 近 5 根之路徑 = r298、其後四點同值(第 299 根之下跌)⇒ 兩條皆末值最低
        assert.ok(Object.is(r.lead[302], 0) && r.place[302] === -1 && Object.is(r.value[302], 0), `${r.lead[302]} ${r.place[302]} ${r.value[302]}`)
        //第 303 根起: 近 5 根之路徑各點同值(首點即第 299 根之下跌)⇒ 無值; 若把其前之 0 當成一點則會算出 −1
        for (let i = 303; i < 330; i++) {
            assert.ok(KEYS.every((key) => Number.isNaN(r[key][i])), `${i}`)
        }
        //只有一條全平者亦無值
        let one = pairLead(x, b, 100, [3], [5])
        assert.ok(Number.isNaN(one.value[303]) && Number.isFinite(one.value[302]))
        //各根皆漲者為 1; 位置取 2 根者只有 ±1
        let up = Array.from({ length: 60 }, (_, i) => Math.exp(0.01 * i + 0.004 * Math.sin(i)))
        let faster = up.map((v, i) => v ** 1.5 * (1 + 0.001 * Math.sin(2 * i)))
        assert.ok(pairLead(up, faster, 10, [3], [7]).place.slice(30).every((v) => v === 1))
        assert.ok(pairLead(a, b, 100, [3], [2]).place.slice(250).every((v) => [-1, 0, 1].includes(v)))
        //窗內只有一根有值(minShare 使一根即足): 第 200 根之近 3 根只有當根有漲跌
        let gap = pairLead(holes(a, [198, 199]), b, 100, [3], [3], { minShare: 0.3 })
        assert.ok(Number.isNaN(gap.value[200]) && Number.isFinite(gap.value[201]) && Number.isFinite(gap.value[197]))
    })

    it('E8l(C3) 量級懸殊者不失精度: 大波動之後之小波動; 窗外與窗內第一根之極大漲跌不影響其後之位置', function() {
        //規格: 視窗逐窗直算、位置只累加窗內之值. 波動 1e-9 之序列於第 200 根跳動五成, 其標準化漲跌約 1e9, 其後者約 1e-8
        let size = (i) => (i === 200 ? 1 : 1e-9)
        let make = (seed) => {
            let rnd = lcg(seed)
            let p = 100
            return Array.from({ length: 260 }, (_, i) => {
                p *= Math.exp(size(i) * (i === 200 ? 0.5 : rnd() - 0.5))
                return p
            })
        }
        let [a, b] = [make(95), make(96)]
        let k = 12
        let r = pairLead(a, b, 80, [4], [k])
        //跳動之根離開或位於窗首後, 各根之分母相同(皆由跳動決定), 位置即近 k 根收盤之高低位
        let posOf = (x, i) => {
            let v = x.slice(i - k + 1, i + 1).map((c) => c - x[i])
            let [lo, hi] = [Math.min(...v), Math.max(...v)]
            return (0 - lo) / (hi - lo) * 2 - 1
        }
        let n = 0
        for (let i = 200 + k - 1; i < 260; i++) {
            assert.ok(near(r.place[i], (posOf(a, i) + posOf(b, i)) / 2, 1e-5), `${i} ${r.place[i]}`)
            n++
        }
        assert.equal(n, 49)
        //前段之漲跌為後段之 1e6 倍: 後段之每根波動仍準(以前綴和相減者失準)
        let rnd = lcg(97)
        let calm = [[100], [50]].map(([p]) => Array.from({ length: 700 }, (_, i) => {
            p *= Math.exp((i < 300 ? 0.05 : 5e-8) * (rnd() - 0.5))
            return p
        }))
        let late = pairLead(...calm, 40, [4, 12], [16, 48])
        let alone = pairLead(...calm.map((x) => x.slice(300)), 40, [4, 12], [16, 48])
        for (let i = 200; i < 400; i++) {
            assert.ok(near(late.vol[300 + i] / alone.vol[i], 1, 1e-12) && near(late.lead[300 + i], alone.lead[i], 1e-6) && near(late.place[300 + i], alone.place[i], 1e-6), `${i}`)
        }
    })

    it('E8m 回傳之形: 四個等長之一般陣列; 空陣列、歷史不足者; 數字字串與數值同結果; 不改動傳入者', function() {
        //規格: C1(數字字串可、陣列先複製); 輸出一律為一般陣列
        let [a, b] = walkPair(120, 97)
        assert.deepEqual(pairLead([], [], 5, [2], [4]), { value: [], lead: [], place: [], vol: [] })
        assert.ok(allNaN(pairLead(a.slice(0, 1), b.slice(0, 1), 5, [2], [4]), 1))
        assert.ok(allNaN(pairLead(a.slice(0, 8), b.slice(0, 8), 30, [2], [4]), 8))
        //各視窗大於序列之長度者(含極大之整數)
        assert.ok(allNaN(pairLead(a, b, 20, [2], [4, Number.MAX_SAFE_INTEGER]), 120))
        let before = JSON.stringify([a, b])
        let ls = [2, 6]
        let ps = [4, 12]
        let r = pairLead(a, b, 20, ls, ps, { minShare: 0.9, clip: 2 })
        assert.ok(finite(r.value) > 50)
        assert.ok(sameDeep(pairLead(a.map(String), b.map(String), '20', ['2', '6'], ['4', '12'], { minShare: '0.9', clip: '2' }), r))
        assert.ok(sameDeep(pairLead(Float64Array.from(a), Float64Array.from(b), 20, ls, ps, { minShare: 0.9, clip: 2 }), r))
        assert.ok(sameDeep(pairLead(a, b, 20, ls, ps, { minShare: null, clip: undefined }), pairLead(a, b, 20, ls, ps)))
        assert.equal(JSON.stringify([a, b]), before)
        assert.deepEqual([ls, ps], [[2, 6], [4, 12]])
    })

    it('E8n(C1) 輸入無效者拋錯: 訊息固定、帶名稱與索引而不含傳入之值', function() {
        let x = [1, 2, 3]
        let share = 'invalid opt.minShare: must be a number within (0, 1]'
        let clip = 'invalid opt.clip: must be a positive number'
        let bad = [
            [[SECRET, x, 2, [1], [2]], 'invalid closeA: must be an array'],
            [[x, SECRET, 2, [1], [2]], 'invalid closeB: must be an array'],
            [[[1, 0], x, 2, [1], [2]], 'invalid closeA[1]: must be a positive number or a missing value'],
            [[x, [-5, 1, 2], 2, [1], [2]], 'invalid closeB[0]: must be a positive number or a missing value'],
            [[x, [1, 2], 2, [1], [2]], 'invalid closeB: must be an array with the same length as closeA'],
            [[x, x, 0, [1], [2]], 'invalid window: must be a positive integer'],
            [[x, x, 1.5, [1], [2]], 'invalid window: must be a positive integer'],
            [[x, x, SECRET, [1], [2]], 'invalid window: must be a positive integer'],
            [[x, x, undefined, [1], [2]], 'invalid window: must be a positive integer'],
            [[x, x, 2, 5, [2]], 'invalid leads: must be an array'],
            [[x, x, 2, [], [2]], 'invalid leads: must be a non-empty array'],
            [[x, x, 2, [0], [2]], 'invalid leads[0]: must be a positive integer'],
            [[x, x, 2, [1, SECRET], [2]], 'invalid leads[1]: must be a positive integer'],
            [[x, x, 2, [3, 3], [2]], 'invalid leads[1]: must be greater than the previous element'],
            [[x, x, 2, [1], undefined], 'invalid places: must be an array'],
            [[x, x, 2, [1], []], 'invalid places: must be a non-empty array'],
            [[x, x, 2, [1], [1, 5]], 'invalid places[0]: must be an integer greater than 1'],
            [[x, x, 2, [1], [0]], 'invalid places[0]: must be an integer greater than 1'],
            [[x, x, 2, [1], [2, SECRET]], 'invalid places[1]: must be an integer greater than 1'],
            [[x, x, 2, [1], [5, 2]], 'invalid places[1]: must be greater than the previous element'],
            [[x, x, 2, [1], [2], SECRET], 'invalid opt: must be a readable object'],
            [[x, x, 2, [1], [2], { minShare: 0 }], share],
            [[x, x, 2, [1], [2], { minShare: 1.0000001 }], share],
            [[x, x, 2, [1], [2], { minShare: NaN }], share],
            [[x, x, 2, [1], [2], { minShare: SECRET }], share],
            [[x, x, 2, [1], [2], { clip: 0 }], clip],
            [[x, x, 2, [1], [2], { clip: -1 }], clip],
            [[x, x, 2, [1], [2], { clip: Infinity }], clip],
            [[x, x, 2, [1], [2], { clip: SECRET }], clip],
        ]
        for (let [args, msg] of bad) {
            throwsMsg(assert, () => pairLead(...args), msg, SECRET)
        }
        let o = {}
        Object.defineProperty(o, 'clip', {
            get: () => {
                throw new Error(SECRET)
            },
            enumerable: true,
        })
        throwsMsg(assert, () => pairLead(x, x, 2, [1], [2], o), clip, SECRET)
        //界上之值可用
        assert.ok(allNaN(pairLead(x, x, 1, [1], [2], { minShare: 1, clip: 1e-300 }), 3))
    })

    it('E8o 極端價格: 收盤於最大與最小之浮點數之間來回(比值溢位)者, 四個量皆為有限數或 NaN, 且有可算者', function() {
        //規格: E8〈數值〉. 漲跌取對數之差, 最大約 1454
        let rnd = lcg(99)
        let far = [Number.MAX_VALUE, Number.MIN_VALUE, 1e308, 1e-300, 1]
        let make = () => Array.from({ length: 300 }, () => far[Math.floor(rnd() * 5)])
        for (let clip of [3, 1e308]) {
            let r = pairLead(make(), make(), 20, [1, 5], [4, 30], { clip })
            assert.ok(KEYS.every((key) => r[key].every((v) => Number.isNaN(v) || Number.isFinite(v))))
            assert.ok(finite(r.value) > 200 && r.vol.some((v) => v > 300))
        }
    })

})
