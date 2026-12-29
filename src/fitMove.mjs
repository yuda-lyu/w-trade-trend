import fitGradeProbs from 'w-statistic/src/fitGradeProbs.mjs'
import fitGradeMeans from 'w-statistic/src/fitGradeMeans.mjs'
import { fail, readNums, readPositives, readDirs, readInt, readObj, readList, readOpt, strictArr } from './core/check.mjs'
import { readAsc, readMultiples, DESC_ASC, QTYS, gradeOf } from './core/move.mjs'


//readRows, 各倍數之逐根序列 rows[k][i]: 列數須同倍數之個數 m, 各列之長度須為 n; 元素由 reader 檢測
let readRows = (v, name, m, n, reader) => {
    let L = readList(v, name)
    if (L.n !== m) {
        throw fail(name, 'an array with one row per multiple')
    }
    let rows = []
    for (let k = 0; k < m; k++) {
        let row = reader(L.at(k), `${name}[${k}]`)
        if (row.length !== n) {
            throw fail(`${name}[${k}]`, 'an array with the same length as score')
        }
        rows.push(row)
    }
    return rows
}


//readItem, 一條序列 { score, result, lo, hi }(result 為 touchReward 之結果, 可為經 JSON 往返者)
//  起訖點之判準與訊息同 w-statistic 之 fitGradeProbs(lo < hi <= 長度), 於此一次判定
let readItem = (x, nm) => {
    let get = readObj(x, nm, 'an object { score, result, lo, hi }')
    let score = readNums(get('score'), `${nm}.score`)
    let n = score.length
    let rs = `${nm}.result`
    let gr = readObj(get('result'), rs, 'an object { multiples, side, outcome, reward, bars } (the result of touchReward)')
    let multiples = readMultiples(gr('multiples'), `${rs}.multiples`)
    let m = multiples.length
    let side = readDirs(gr('side'), `${rs}.side`)
    if (side.length !== n) {
        throw fail(`${rs}.side`, 'an array with the same length as score')
    }
    let outcome = readRows(gr('outcome'), `${rs}.outcome`, m, n, readDirs)
    let reward = readRows(gr('reward'), `${rs}.reward`, m, n, readNums)
    let bars = readRows(gr('bars'), `${rs}.bars`, m, n, readPositives)
    let lo = readInt(get('lo'), `${nm}.lo`, { min: 0 }, 'a non-negative integer')
    let hi = readInt(get('hi'), `${nm}.hi`, { min: 0 }, 'a non-negative integer')
    if (!(lo < hi && hi <= n)) {
        throw fail(`${nm}.hi`, 'an integer with lo < hi <= the length of score')
    }
    return { score, multiples, side, outcome, reward, bars, lo, hi }
}


/**
 * 以一段資料定各級分數之方向與幅度之表(各級先達各倍數止損距離之比例、結果之平均與所需根數)
 *
 * 分數之號為方向(> 0看漲、< 0看跌)，|分數|依分界分級：級 = 嚴格小於|分數|之分界之個數，恰在分界者屬較低之級(規則帳本E1)。
 * 各級、各倍數之四個量：reach先達該倍數止損距離之比例、stop先碰止損之比例(1 − reach − stop為期滿之比例)、reward結果之平均(止損距離之倍數，含期滿者)、bars結果出現所需根數之平均。比例由w-statistic之fitGradeProbs、平均由其fitGradeMeans計算，結果與序列及各根之先後無關。
 * 只計「分數不為0、且全部倍數之結果皆可算」之根，故各倍數之樣本相同；可計之根為0者拋錯。根數 < opt.minCount之級(含沒有根之級)，四個量皆取全體之值並標示fallback，count仍為該級自己之根數。base為全部可計之根。
 * 起點至終點內，凡分數不為0之根，其號須等於result.side(不論結果是否可算)，不同者拋錯：防分數與結果錯開而用到其後之資料。只想排除某些根時，把分數與方向一併設為0或缺值。
 * 判讀：count含期限重疊之各根，亦含多條序列之同一時刻，不是獨立樣本數，不可據以計算誤差。有無優勢須以對照判斷(分數循環位移後，方向、touchReward與本函數整條重算，比較reward)，不以reach與1 ÷ (1 + m)之大小判斷：有期限時部分結果為期滿，後者不是打平點。reward未計成本，亦不計跳空越過止損價之額外損失。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-move.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} data 輸入資料陣列(至少1個)，每個元素為{ score, result, lo, hi }：score各根之分數(非有效數字視為缺值)、result為touchReward以該分數之號為方向之結果、lo起點(含)、hi終點(不含；lo < hi)；各元素之倍數須相同；無效時拋錯並帶索引
 * @param {Object} [opt={}] 輸入設定物件，預設{}；給了而非一般物件時拋錯
 * @param {Array} [opt.edges=[1/3,2/3]] 輸入|分數|之分界陣列(嚴格遞增之正數，可為空陣列即不分級，數字字串可；決定口徑之嚴格鍵，給了而無效時拋錯)，預設[1/3,2/3]
 * @param {Integer} [opt.minCount=30] 輸入一級之最少根數非負整數(不足者四個量皆退回全體之值，數字字串可；嚴格鍵，給了而無效時拋錯)，預設30
 * @returns {Object} 回傳{ multiples, edges, base, grades }：base為全體、grades依級由低至高(級數為分界之個數加1)，各為{ count, fallback, reach, stop, reward, bars }，後四者各為倍數之陣列；所含之數皆為有限數，可存為JSON後交給estimateMove
 * @example
 *
 * let bars = { close: [100, 100, 100, 100], high: [100, 103, 101, 101], low: [100, 99.5, 97, 99.5] }
 * let score = [0.9, 0.2, -0.1, NaN]
 * let result = touchReward(bars, score.map((v) => Math.sign(v)), [0.02, 0.02, 0.02, 0.02], 1, { multiples: [1] })
 * let model = fitMove([{ score, result, lo: 0, hi: 4 }], { edges: [0.5], minCount: 1 })
 * console.log(model.grades.map((g) => [g.count, g.reach[0], g.stop[0], g.reward[0]]))
 * // => [ [ 2, 0, 0.5, -0.5 ], [ 1, 1, 0, 1 ] ]
 *
 */
function fitMove(data, opt) {
    let D = readList(data, 'data')
    if (D.n < 1) {
        throw fail('data', 'a non-empty array of { score, result, lo, hi }')
    }
    let items = []
    for (let d = 0; d < D.n; d++) {
        items.push(readItem(D.at(d), `data[${d}]`))
        //兩者皆為有限正數之陣列, 轉為字串比對即逐值比對
        if (String(items[d].multiples) !== String(items[0].multiples)) {
            throw fail(`data[${d}].result.multiples`, 'the same as data[0].result.multiples')
        }
    }
    let multiples = items[0].multiples
    let rd = readOpt('fitMove', opt)
    let edges = strictArr(rd, 'edges', readAsc, DESC_ASC) || [1 / 3, 2 / 3]
    let minCount = rd.strictInt('minCount', 30, { min: 0 }, 'a non-negative integer')

    //可計之根合併為一條: grade[q] 為其級, cols[k] 為其於第 k 個倍數之四個量
    let grade = []
    let cols = multiples.map(() => ({ reach: [], stop: [], reward: [], bars: [] }))
    items.forEach((it, d) => {
        for (let i = it.lo; i < it.hi; i++) {
            let s = it.score[i]
            if (Number.isNaN(s) || s === 0) {
                continue
            }
            if (Math.sign(s) !== it.side[i]) {
                throw fail(`data[${d}].score[${i}]`, `a number with the same sign as data[${d}].result.side[${i}]`)
            }
            //任一倍數之任一個量不可算者, 全部倍數皆不計(各倍數之樣本相同)
            if (multiples.some((_, k) => [it.outcome, it.reward, it.bars].some((rows) => Number.isNaN(rows[k][i])))) {
                continue
            }
            grade.push(gradeOf(s, edges))
            cols.forEach((c, k) => {
                c.reach.push(it.outcome[k][i] === 1 ? 1 : 0)
                c.stop.push(it.outcome[k][i] === -1 ? 1 : 0)
                c.reward.push(it.reward[k][i])
                c.bars.push(it.bars[k][i])
            })
        }
    })
    if (grade.length < 1) {
        throw fail('data', 'data with at least one bar whose score is not 0 and whose results are all given')
    }

    //fit, 一個量之全體與各級: 比例與平均皆由 w-statistic 計算(退回全體之判準相同: 根數 < minCount 或沒有根)
    let fit = (f, key, v) => f([{ grade, [key]: v, lo: 0, hi: grade.length }], edges.length + 1, { minCount })
    let fits = cols.map((c) => {
        let [reach, stop] = [c.reach, c.stop].map((v) => fit(fitGradeProbs, 'label', v))
        let [reward, bars] = [c.reward, c.bars].map((v) => fit(fitGradeMeans, 'value', v))
        return {
            count: reach.count,
            fallback: reach.fallback,
            base: { reach: reach.base, stop: stop.base, reward: reward.base, bars: bars.base },
            grades: { reach: reach.prob, stop: stop.prob, reward: reward.mean, bars: bars.mean },
        }
    })
    //table, { count, fallback, reach, stop, reward, bars }: 後四者各為倍數之陣列
    let table = (count, fallback, pick) => {
        let out = { count, fallback }
        for (let key of QTYS) {
            out[key] = fits.map((f) => pick(f, key))
        }
        return out
    }
    //各倍數之樣本相同, 根數與退回之標示取第一個倍數者
    let { count, fallback } = fits[0]
    return {
        multiples,
        edges,
        base: table(grade.length, false, (f, key) => f.base[key]),
        grades: count.map((c, g) => table(c, fallback[g], (f, key) => f.grades[key][g])),
    }
}


export default fitMove
