import regMpLine from 'w-statistic/src/regMpLine.mjs'
import { ssSum } from './num.mjs'


//內部共用(不對外匯出): 對數變異為自變數之最小平方(fitVol、fitRhythmVol 共用; 規則帳本 E4、E10)


//lineOf, 最小平方(w-statistic 之 regMpLine) ⇒ { m, resid, tolerances }: m 為各欄之係數、末為截距; resid 為各列之殘差; tolerances 為各欄對其餘各欄之 1 − R²
let lineOf = (xs, ys) => {
    let r = regMpLine(xs, ys.map((y) => [y]), { useRegIntercept: true, useSync: true })
    let m = r.coes.map((c) => c[0])
    return { m, resid: ys.map((y, i) => xs[i].reduce((s, x, k) => s - m[k] * x, y - m[xs[i].length])), tolerances: r.tolerances }
}


//TIED, 某欄對其前各欄之 1 − R² 不大於此者視為可由其前各欄算得
let TIED = 1e-9


//fitLnVars, xs[q] 為第 q 列之自變數(各欄為某種近期變異之自然對數), ys[q] 為其應變數(列數須大於欄數 + 1, 由呼叫端先檢) ⇒ { coefs, base, resid }; 係數無從定出者回 null(拋錯之訊息由呼叫端定)
let fitLnVars = (xs, ys) => {
    let count = ys.length
    let p = xs[0].length
    let cols = Array.from({ length: p }, (_, k) => k)

    //各欄先減其平均並除以其標準差再配適(係數再換回), 係數之精度不受量級與平移影響
    let meanOf = (f) => ssSum(ys.map((_, i) => f(i))) / count
    let my = meanOf((i) => ys[i])
    let ms = cols.map((k) => meanOf((i) => xs[i][k]))
    let ss = cols.map((k) => Math.sqrt(meanOf((i) => (xs[i][k] - ms[k]) ** 2)))
    let zs = xs.map((row) => row.map((x, k) => (x - ms[k]) / ss[k]))
    //無從定出: 某欄之變動只有捨入之量級(價格之捨入於漲跌之平均大小為 r 時, 使變異之對數有約 2^-52 ÷ r 之誤差), 或某欄可由其前各欄算得(殘差之平方平均為 1 − R²)
    let flat = (k) => !(ss[k] > Math.max(1e-9, 2 ** -46 * Math.exp(-ms[k] / 2)))
    let tied = (k) => k > 0 && !(lineOf(zs.map((z) => z.slice(0, k)), zs.map((z) => z[k])).resid.reduce((s, u) => s + u * u, 0) / count > TIED)
    if (cols.some((k) => flat(k))) {
        return null
    }
    let { m, resid, tolerances } = lineOf(zs, ys.map((y) => y - my))
    //逐欄對其前各欄再迴歸(tied)只在需要時做: 對其前各欄之 1 − R² 不小於對其餘各欄者(tolerances), 後者皆大於門檻之 10 倍(留捨入之餘裕)者必無一欄可由其前各欄算得
    //  判定與逐欄全做相同, 一般資料省去欄數 − 1 次迴歸(7 萬列 5 欄: 記憶體約少一半); 不可直接以 tolerances 判定(近共線者兩法不同: 4000 組中 116 組)
    if (!tolerances.every((t) => t > 10 * TIED) && cols.some((k) => tied(k))) {
        return null
    }
    let coefs = cols.map((k) => m[k] / ss[k])
    let base = my + m[p] - coefs.reduce((s, c, k) => s + c * ms[k], 0)
    return { coefs, base, resid }
}


export {
    fitLnVars
}
