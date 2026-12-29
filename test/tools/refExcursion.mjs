//fitExcursion 之獨立參考解(依規則帳本 E6 之定義撰寫, 不匯入 src; 供 unit-excursion)
//  - 與實作不同處: 逐根切出其後各根再取極值(不逐根累計)、對數各自取後相減(不用 log1p)、先除以波動再除以 √根數、全部排序後以兩點之加權平均內插(不用 arrQuantile7)


//ok, 有效之數(缺值以外)
let ok = (v) => typeof v === 'number' && Number.isFinite(v)


//quantile, 第 7 型分位: 排序後於位置 (n − 1) × r 內插
let quantile = (a, r) => {
    let x = [...a].sort((u, v) => u - v)
    let t = (x.length - 1) * r
    let k = Math.floor(t)
    return k + 1 < x.length ? x[k] * (k + 1 - t) + x[k + 1] * (t - k) : x[k]
}


//refExcursion, 各元素 { high, low, close, vol, horizon, lo, hi }(缺值為任意非有效數字) ⇒ { up, down, count, tol }
//  tol, 兩種算法之差之上界: 對數相減之捨入約 2^-52 × (|ln 價| + 1), 除以各根之 波動 × √根數 後取最大者, 乘 8 為數次運算之累積
let refExcursion = (items, probs) => {
    let us = []
    let ds = []
    let tol = 0
    for (let { high, low, close, vol, horizon, lo, hi } of items) {
        for (let i = lo; i <= hi - 1 - horizon; i++) {
            let hs = high.slice(i + 1, i + 1 + horizon)
            let ls = low.slice(i + 1, i + 1 + horizon)
            if (ok(close[i]) && ok(vol[i]) && vol[i] !== 0 && hs.every(ok) && ls.every(ok)) {
                let y = Math.log(close[i])
                us.push(Math.max(0, Math.log(Math.max(...hs)) - y) / vol[i] / horizon ** 0.5)
                ds.push(Math.max(0, y - Math.log(Math.min(...ls))) / vol[i] / horizon ** 0.5)
                tol = Math.max(tol, 8 * 2 ** -52 * (Math.abs(y) + 1) / vol[i] / horizon ** 0.5)
            }
        }
    }
    return { up: probs.map((p) => quantile(us, 1 - p)), down: probs.map((p) => quantile(ds, 1 - p)), count: us.length, tol }
}


export { refExcursion }
