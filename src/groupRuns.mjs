import { fail, readArr } from './core/check.mjs'


/**
 * 連續相同之鍵分組
 *
 * 例如以各根之日期為鍵，得各日之第一根(first，供trendStates、turningPoints之opt.firstIndex)、各日之最後一根(last，供其opt.lastIndex，亦可取各日之收盤)與根數(規則帳本S1)。
 * 鍵須為字串或有限數，以===比較(數字1與字串'1'為不同之鍵，鍵不做數字字串之轉換；−0與0相同，輸出為0)；只合併相鄰之相同鍵(序列須已依時間排序)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-groupRuns.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} keys 輸入各根之鍵陣列(字串或有限數)，元素無效時拋錯並帶索引
 * @returns {Object} 回傳{ keys, first, last, count }：各組之鍵、各組之第一根之根序、各組之最後一根之根序、各組之根數
 * @example
 *
 * console.log(groupRuns(['d1', 'd1', 'd2', 'd2', 'd2', 'd3']))
 * // => { keys: [ 'd1', 'd2', 'd3' ], first: [ 0, 2, 5 ], last: [ 1, 4, 5 ], count: [ 2, 3, 1 ] }
 *
 */
function groupRuns(keys) {
    let ks = readArr(keys, 'keys', (k, i) => {
        if (typeof k === 'string' || (typeof k === 'number' && Number.isFinite(k))) {
            return k === 0 ? 0 : k //−0 記為 0
        }
        throw fail(`keys[${i}]`, 'a string or a finite number')
    })
    let out = { keys: [], first: [], last: [], count: [] }
    for (let i = 0; i < ks.length; i++) {
        if (i === 0 || ks[i] !== ks[i - 1]) {
            out.keys.push(ks[i])
            out.first.push(i)
            out.last.push(i)
            out.count.push(1)
        }
        else {
            out.last[out.last.length - 1] = i
            out.count[out.count.length - 1]++
        }
    }
    return out
}


export default groupRuns
