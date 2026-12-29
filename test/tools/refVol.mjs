//fitVol、estimateVol 之獨立參考解(不匯入被測之 src): 每根每個視窗各自由收盤直算; 係數以 Householder 分解求, 另以整數運算之精確解互證


//refMeanSq, 至第 i 根止近 n 根對數漲跌平方之平均: 對數相減、由遠而近累加(被測者為 log1p、縮放後補償加總); 不足 n 根或含缺值者 NaN
let refMeanSq = (close, i, n) => {
    if (i - n < 0) {
        return NaN
    }
    let s = 0
    for (let k = i - n + 1; k <= i; k++) {
        s += (Math.log(close[k]) - Math.log(close[k - 1])) ** 2
    }
    return s / n
}


//refRow, 第 i 根之自變數(各視窗之平均變異之對數); 不可算者 null. 最長之視窗: 自第 i 根往前數連續有值之漲跌, 不足而達 minLongest 者取其根數
let refRow = (close, i, windows, minLongest) => {
    let run = 0
    while (i - run - 1 >= 0 && Number.isFinite(close[i - run]) && Number.isFinite(close[i - run - 1])) {
        run++
    }
    let row = windows.map((w, k) => {
        let n = k === windows.length - 1 && run < w && run >= minLongest ? run : w
        return Math.log(refMeanSq(close, i, n))
    })
    return row.every((v) => Number.isFinite(v)) ? row : null
}


//refRows, 計入之各根: A 為 [1, 自變數…], y 為其後 horizon 根之平均變異之對數
let refRows = (data, windows, horizon, minLongest) => {
    let A = []
    let y = []
    for (let { close, lo, hi } of data) {
        for (let i = lo; i <= hi - 1 - horizon; i++) {
            let row = refRow(close, i, windows, minLongest)
            let t = Math.log(refMeanSq(close, i + horizon, horizon))
            if (row !== null && Number.isFinite(t)) {
                A.push([1, ...row])
                y.push(t)
            }
        }
    }
    return { A, y }
}


//solveQr, 最小平方 min |A b − y| 之 Householder 分解(不組正規方程式)
let solveQr = (A, y) => {
    let R = A.map((r) => [...r])
    let q = [...y]
    let p = R[0].length
    for (let k = 0; k < p; k++) {
        let nrm = Math.sqrt(R.slice(k).reduce((s, r) => s + r[k] ** 2, 0))
        let alpha = R[k][k] > 0 ? -nrm : nrm
        let v = R.map((r, i) => (i < k ? 0 : r[k] - (i === k ? alpha : 0)))
        let vv = v.reduce((s, u) => s + u * u, 0)
        for (let j = k; j < p; j++) {
            let g = 2 * R.reduce((s, r, i) => s + v[i] * r[j], 0) / vv
            R.forEach((r, i) => {
                r[j] -= g * v[i]
            })
        }
        let g = 2 * q.reduce((s, u, i) => s + v[i] * u, 0) / vv
        q = q.map((u, i) => u - g * v[i])
    }
    let b = new Array(p).fill(0)
    for (let k = p - 1; k >= 0; k--) {
        b[k] = (q[k] - R[k].slice(k + 1).reduce((s, u, j) => s + u * b[k + 1 + j], 0)) / R[k][k]
    }
    return b
}


//toBig, 有限數 × 2^140 之整數(無捨入: 量級於 1e-10 ~ 1e3 之值其末位皆大於 2^-140)
let toBig = (v) => {
    let e = 0
    while (!Number.isInteger(v)) {
        v *= 2
        e++
    }
    return BigInt(v) << BigInt(140 - e)
}


//solveExact, 最小平方之精確解: 正規方程式之各元素以整數計(無捨入), 再以不含除法捨入之消去(Bareiss)與 Cramer 之比求解, 只在最後取商時捨入
let solveExact = (A, y) => {
    let B = A.map((r) => r.map(toBig))
    let t = y.map(toBig)
    let p = B[0].length
    let dot = (f, g) => B.reduce((s, r, i) => s + f(r, i) * g(r, i), 0n)
    let det = (M) => {
        let a = M.map((r) => [...r])
        let prev = 1n
        let sign = 1n
        for (let k = 0; k < p - 1; k++) {
            let r = a.findIndex((row, i) => i >= k && row[k] !== 0n)
            if (r < 0) {
                return 0n
            }
            if (r !== k) {
                [a[k], a[r]] = [a[r], a[k]]
                sign = -sign
            }
            for (let i = k + 1; i < p; i++) {
                for (let j = k + 1; j < p; j++) {
                    a[i][j] = (a[i][j] * a[k][k] - a[i][k] * a[k][j]) / prev
                }
            }
            prev = a[k][k]
        }
        return sign * a[p - 1][p - 1]
    }
    let G = Array.from({ length: p }, (_, a) => Array.from({ length: p }, (__, b) => dot((r) => r[a], (r) => r[b])))
    let c = Array.from({ length: p }, (_, a) => dot((r) => r[a], (r, i) => t[i]))
    let d = det(G)
    let ratio = (u) => Number((u << 200n) / d) / 2 ** 200
    return Array.from({ length: p }, (_, k) => ratio(det(G.map((r, a) => r.map((u, b) => (b === k ? c[a] : u))))))
}


//refFit, 同 fitVol 之 { base, coefs, smear, count }
let refFit = (data, windows, horizon, minLongest, solve = solveQr) => {
    let { A, y } = refRows(data, windows, horizon, minLongest)
    let b = solve(A, y)
    let smear = A.reduce((s, r, i) => s + Math.exp(y[i] - r.reduce((t, u, k) => t + u * b[k], 0)), 0) / y.length
    return { base: b[0] + Math.log(smear), coefs: b.slice(1), smear, count: y.length }
}


export {
    refMeanSq,
    refRow,
    refRows,
    solveQr,
    solveExact,
    refFit
}
