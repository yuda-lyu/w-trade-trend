import pseudoRandom from 'wsemi/src/pseudoRandom.mjs'
import pm2resolve from 'wsemi/src/pm2resolve.mjs'
import { fail, readInt, readOpt } from './core/check.mjs'


//DESC_U, opt.rng 之回傳值之描述
let DESC_U = 'a function that returns numbers within [0, 1)'


/**
 * 產生可播種之反號旗標(供flipBars用)
 *
 * 回傳長度n之0、1陣列，各根獨立以機率1/2為1：依序逐根取一個[0, 1)之亂數u，u < 0.5為1(第0根亦取，故n不同之結果之前段相同；規則帳本R1)。
 * 亂數：預設以種子opt.seed之wsemi之pseudoRandom(seed, true)(Mersenne Twister MT19937，同種子得同結果；本套件不自寫產生器)；或以opt.rng自給[0, 1)之亂數函數(與opt.seed擇一)；選項之形同w-statistic之makeShifts。
 * 同一份旗標可交給多個標的之flipBars(同一時刻各標的同時反號，保留標的間之同步性)。非密碼學用途。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-flip.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Integer} n 輸入根數非負整數(數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；opt.seed與opt.rng為決定可重現性之嚴格鍵，給了而無效即拋錯(opt給了而非一般物件亦拋錯)
 * @param {Integer} [opt.seed=1] 輸入種子，0至4294967295之整數(數字字串可)，預設1
 * @param {Function} [opt.rng=null] 輸入自給之亂數函數，回傳[0, 1)之數，與opt.seed擇一，給了而非函數、拋錯或回傳值無效時拋錯，預設null
 * @returns {Array} 回傳旗標陣列(0或1)
 * @example
 *
 * let u = [0.1, 0.9, 0.5, 0.49]
 * let k = 0
 * console.log(flipFlags(4, { rng: () => u[k++] }))
 * // => [ 1, 0, 0, 1 ]
 *
 * console.log(flipFlags(6, { seed: 5489 }))
 * // => [ 0, 1, 0, 0, 1, 0 ]
 *
 */
function flipFlags(n, opt) {
    let N = readInt(n, 'n', { use: 'count' }, 'a non-negative integer')
    let rd = readOpt('flipFlags', opt)
    //種子之範圍由本函數檢測(pseudoRandom 另收字串與任意有限數字); 通過者為數值
    let seed = rd.strictInt('seed', null, { min: 0, max: 4294967295 }, 'an integer from 0 to 4294967295')
    let rng = rd.strict('rng', null, (v) => typeof v === 'function', 'a function')
    if (seed !== null && rng !== null) {
        throw fail('opt.rng', 'omitted when opt.seed is given')
    }
    let gen = rng !== null ? rng : pseudoRandom(seed === null ? 1 : seed, true)
    let out = new Array(N)
    for (let i = 0; i < N; i++) {
        //亂數函數之回傳值逐一檢查(拋錯或非 [0, 1) 之數皆拋固定訊息)
        let u
        try {
            u = gen()
        }
        catch (err) {
            throw fail('opt.rng', DESC_U)
        }
        if (!(typeof u === 'number' && u >= 0 && u < 1)) {
            //回傳拒絕中之 Promise(非同步之亂數函數)者須承接, 否則成為未處理之拒絕
            pm2resolve(() => u)()
            throw fail('opt.rng', DESC_U)
        }
        out[i] = u < 0.5 ? 1 : 0
    }
    return out
}


export default flipFlags
