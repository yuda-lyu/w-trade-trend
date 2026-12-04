import assert from 'assert'
import baseReturn from '../src/baseReturn.mjs'
import baseMaRatio from '../src/baseMaRatio.mjs'
import baseReturnFlat from '../src/baseReturnFlat.mjs'
import baseMaFlat from '../src/baseMaFlat.mjs'
import { barsOf, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 B3(無趨勢之目標之簡單基準: −|ln(收 ÷ S 期均線)|、−|ln(收_t ÷ 收_{t − S})|)、B1、B2、C1(輸入之檢測)、C2(因果)與各函數之 JSDoc


//refFlat, 獨立之參考解(不經 baseMaRatio、baseReturn、log1p): 以收盤直接計算 −|ln(比)|; 缺值 NaN
let refMa = (c, S) => c.map((v, i) => {
    if (i < S - 1) {
        return NaN
    }
    let w = c.slice(i - S + 1, i + 1)
    if (w.some((x) => !Number.isFinite(x))) {
        return NaN
    }
    let m = w.reduce((u, x) => u + x, 0) / S
    return -Math.abs(Math.log(v) - Math.log(m))
})
let refRet = (c, S) => c.map((v, i) => (i < S || !Number.isFinite(v) || !Number.isFinite(c[i - S]) ? NaN : -Math.abs(Math.log(v) - Math.log(c[i - S]))))
let near = (a, b, tol) => a.length === b.length && a.every((x, i) => (Number.isNaN(x) && Number.isNaN(b[i])) || Math.abs(x - b[i]) <= tol)


describe('unit-baseFlat', function() {

    it('B3a baseMaFlat = −|ln(close[i] ÷ 近 S 根(含當根)之平均)|; 視窗不足或含缺值者 NaN; 與獨立之參考解於 1e-13 內相同', function() {
        //規格: 無趨勢之目標之基準 = −|ln(收 ÷ S 日均)|(以零為中心; 收 = 均線時最大 = 0)
        let c = barsOf(300, 8).close
        for (let S of [1, 2, 7, 14]) {
            let r = baseMaFlat(c, S)
            assert.ok(Array.isArray(r) && r.length === c.length)
            assert.ok(near(r, refMa(c, S), 1e-13), `S ${S}`)
            assert.ok(r.slice(0, S - 1).every(Number.isNaN) && Number.isFinite(r[S - 1]))
        }
        //缺值: 含缺值之視窗為 NaN, 移出後恢復
        let d = c.slice()
        d[100] = null
        let q = baseMaFlat(d, 14)
        for (let i = 100; i < 114; i++) {
            assert.ok(Number.isNaN(q[i]), `i ${i}`)
        }
        assert.ok(Number.isFinite(q[99]) && Number.isFinite(q[114]))
        assert.ok(near(q, refMa(d.map((v) => (v === null ? NaN : v)), 14), 1e-13))
        //鑑別之前提: 有趨近 0 者與明顯偏離者(取 abs 或取符號錯者測得出)
        let r14 = baseMaFlat(c, 14).filter(Number.isFinite)
        assert.ok(r14.some((v) => v > -0.01) && r14.some((v) => v < -0.1))
    })

    it('B3b baseReturnFlat = −|ln(close[i] ÷ close[i − S])|; i < S 或用到缺值者 NaN; 與獨立之參考解於 1e-13 內相同', function() {
        //規格: 無趨勢之目標之另一基準 = −|ln(收_t ÷ 收_{t − S})|
        let c = barsOf(300, 11).close
        for (let S of [1, 3, 14]) {
            let r = baseReturnFlat(c, S)
            assert.ok(Array.isArray(r) && r.length === c.length)
            assert.ok(near(r, refRet(c, S), 1e-13), `S ${S}`)
            assert.ok(r.slice(0, S).every(Number.isNaN) && Number.isFinite(r[S]))
        }
        for (let bad of [NaN, null, '-', 'NP', undefined]) {
            let q = baseReturnFlat([100, bad, 99, 121, 130], 2)
            assert.ok(Number.isNaN(q[1]) && Number.isNaN(q[3]) && Number.isFinite(q[2]) && Number.isFinite(q[4]), String(bad))
        }
        assert.ok(near(baseReturnFlat([100, 110, 99, 121], 2), [NaN, NaN, -Math.log(100 / 99), -Math.log(121 / 110)], 1e-13))
    })

    it('B3c 單一來源: 輸出 = 既有基準(baseMaRatio、baseReturn)之輸出經 −|log1p(v)| 轉換(不另寫均線; 兩函數不互換)', function() {
        //規格: 以既有之 baseMaRatio、baseReturn 之輸出做 −|log1p(v)|
        let c = barsOf(260, 5).close
        let tr = (a) => a.map((v) => (Number.isFinite(v) ? (Math.log1p(v) === 0 ? 0 : -Math.abs(Math.log1p(v))) : NaN))
        for (let S of [2, 14]) {
            assert.ok(sameArr(baseMaFlat(c, S), tr(baseMaRatio(c, S))), `ma S ${S}`)
            assert.ok(sameArr(baseReturnFlat(c, S), tr(baseReturn(c, S))), `ret S ${S}`)
        }
        //兩基準於同一輸入不同(前提: 接錯來源者測得出)
        assert.ok(!sameArr(baseMaFlat(c, 14), baseReturnFlat(c, 14)))
    })

    it('B3d 以零為中心且對數對稱: 收 = 基準點者恰為 0(不為 −0); 漲 10% 與跌至 1 ÷ 1.1 同值; 恆為非正', function() {
        //規格: 收 = 均線(或 S 期前之收)時最大 = 0; 偏離愈大愈負; 漲與跌於對數上對稱
        let z1 = baseMaFlat([5, 5, 5, 5], 2)
        let z2 = baseReturnFlat([5, 5, 5, 5], 2)
        assert.ok(sameArr(z1, [NaN, 0, 0, 0]) && sameArr(z2, [NaN, NaN, 0, 0]))
        let up = baseReturnFlat([100, 110], 1)[1]
        let dn = baseReturnFlat([110, 100], 1)[1]
        assert.ok(up < 0 && Math.abs(up - dn) < 1e-15 && Math.abs(up + Math.log(1.1)) < 1e-15)
        let c = barsOf(400, 3).close
        for (let r of [baseMaFlat(c, 14), baseReturnFlat(c, 14)]) {
            assert.ok(r.every((v) => Number.isNaN(v) || v <= 0))
            assert.ok(!r.some((v) => Object.is(v, -0)))
        }
        //持續之漲勢(每根固定漲 2%): 近 S 期報酬之偏離恆為 S × ln(1.02)(離零甚遠), 而非隨序列自身之中位歸零
        let g = Array.from({ length: 60 }, (_, i) => 100 * Math.pow(1.02, i))
        let f = baseReturnFlat(g, 5).filter(Number.isFinite)
        assert.strictEqual(f.length, 55)
        assert.ok(f.every((v) => Math.abs(v + 5 * Math.log(1.02)) < 1e-13))
    })

    it('B3e 數字字串可(K7); 一般參數之檢測同既有基準(訊息固定、不含輸入值); close 之無效元素為缺值、≤ 0 拒收(帶索引)', function() {
        //規格: 輸入之檢測同 baseReturn、baseMaRatio(單一來源)
        let c = barsOf(80, 21).close
        assert.ok(sameArr(baseMaFlat(c.map(String), '5'), baseMaFlat(c, 5)))
        assert.ok(sameArr(baseReturnFlat(c.map((v) => ` ${v} `), '5'), baseReturnFlat(c, 5)))
        for (let f of [baseMaFlat, baseReturnFlat]) {
            throwsMsg(assert, () => f([1, 0], 1), 'invalid close[1]: must be a positive number or a missing value')
            throwsMsg(assert, () => f([1, -3], 1), 'invalid close[1]: must be a positive number or a missing value')
            throwsMsg(assert, () => f([1, 2], 0), 'invalid window: must be a positive integer')
            throwsMsg(assert, () => f([1, 2], 2.5), 'invalid window: must be a positive integer')
            throwsMsg(assert, () => f([1, 2], 'S3CRET'), 'invalid window: must be a positive integer', 'S3CRET')
            throwsMsg(assert, () => f('S3CRET', 1), 'invalid close: must be an array', 'S3CRET')
            throwsMsg(assert, () => f([1, 2]), 'invalid window: must be a positive integer')
            assert.deepStrictEqual(f([], 3), [])
        }
        //輸入不被改動
        let keep = c.slice()
        baseMaFlat(c, 7)
        baseReturnFlat(c, 7)
        assert.deepStrictEqual(c, keep)
    })

    it('B3g 比 − 1 捨入為 −1 之界: 比 = 2^−54 者 NaN, 比 = 2^−53 者有限(兩基準皆然)', function() {
        //規格: 「比 − 1」捨入為 −1(比約 5.6e-17 以下)者 NaN
        let lo = Math.pow(2, -54)
        let hi = Math.pow(2, -53)
        //前提: 兩比值皆非 0, 只有前者之 比 − 1 捨入為 −1
        assert.ok(lo > 0 && lo - 1 === -1 && hi - 1 !== -1)
        assert.ok(Number.isNaN(baseReturnFlat([1, lo], 1)[1]))
        assert.ok(Math.abs(baseReturnFlat([1, hi], 1)[1] + 53 * Math.log(2)) < 1e-12)
        //收對均線: 均線 = (1 + x) ÷ 2, 比 = 2x ÷ (1 + x) ≈ 2x
        assert.ok(Number.isNaN(baseMaFlat([1, lo / 4], 2)[1]))
        assert.ok(Number.isFinite(baseMaFlat([1, hi], 2)[1]))
    })

    it('B3f 比值溢位: 比上溢為無限大或下溢為 0 者為 NaN(不輸出 ±Infinity); 其餘有限', function() {
        //規格: 比值上溢為無限大或下溢為 0 者 NaN
        //前提: 既有基準於此二輸入各得 Infinity 與 −1
        assert.strictEqual(baseReturn([1e-320, 1e300], 1)[1], Infinity)
        assert.strictEqual(baseReturn([1e300, 1e-320], 1)[1], -1)
        assert.ok(Number.isNaN(baseReturnFlat([1e-320, 1e300], 1)[1]))
        assert.ok(Number.isNaN(baseReturnFlat([1e300, 1e-320], 1)[1]))
        //量級極大但比值正常者有限
        let r = baseReturnFlat([1e300, 1.5e300], 1)
        assert.ok(Math.abs(r[1] + Math.log(1.5)) < 1e-15)
        let m = baseMaFlat([1.5e308, 1.5e308, 1.2e308], 2)
        assert.strictEqual(m[1], 0)
        assert.ok(Math.abs(m[2] + Math.abs(Math.log(1.2 / 1.35))) < 1e-15)
    })

    it('C2 因果: 截短於第 K 根 ⇒ 其前之輸出不變; 改動第 K 根以後之輸入(逐根不同) ⇒ 其前不變、其後有變', function() {
        //規格: 特徵類函數只用當根及其以前之資料(規則帳本 C2)
        let N = 300
        let K = 220
        let c = barsOf(N, 17).close
        let mod = c.map((v, i) => (i >= K ? v * (1 + (i - K + 1) * 0.07) : v))
        let same = (a, b, n) => a.slice(0, n).every((v, i) => Object.is(v, b[i]))
        for (let [nm, f] of [['baseMaFlat', baseMaFlat], ['baseReturnFlat', baseReturnFlat]]) {
            let full = f(c, 14)
            let cut = f(c.slice(0, K), 14)
            let aft = f(mod, 14)
            assert.strictEqual(cut.length, K)
            assert.ok(same(full, cut, K), `${nm} 截短`)
            assert.ok(same(full, aft, K), `${nm} 改動`)
            assert.ok(!same(full.slice(K), aft.slice(K), N - K), `${nm} 其後有變`)
            assert.ok(full.slice(0, K).some(Number.isFinite))
        }
    })

})
