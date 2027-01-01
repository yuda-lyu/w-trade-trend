import { readObj, readInt, readNum } from './check.mjs'
import { winMean } from './num.mjs'
import { POS_INT, ROUNDING, lnRatio, squaresOf } from './vol.mjs'


//內部共用(不對外匯出): 剛好相隔 lag 根之漲跌(fitLagMove、estimateLagMove 共用之自變數與模型之讀取; 規則帳本 E12、E13)


//CAP, opt.cap 與 model.cap 之描述: null 為有效值(不截)
let CAP = 'a positive number or null'


//standardOf, 收盤(正數或 NaN)⇒ { sd, z }; 只差捨入之漲跌(見 core/vol 之 ROUNDING)記為 0
//  sd[i] = 近 W 根(含當根)對數漲跌之均方根(不足 W 根、其中有缺值或全無漲跌者 NaN)
//  z[i] = 第 i 根之對數漲跌 ÷ sd[i − 1], 截於 ±cap(cap 為 null 不截); 漲跌或 sd[i − 1] 缺值者 NaN
let standardOf = (close, W, cap) => {
    let s = squaresOf(close)
    let sd = s.run.map((n, i) => {
        let v = n >= W ? winMean(s.sq, i - W + 1, i) : 0
        return v > 0 ? Math.sqrt(v) : NaN
    })
    let z = sd.map((_, i) => {
        if (!(i > 0 && sd[i - 1] > 0)) {
            return NaN
        }
        let u = lnRatio(close[i], close[i - 1])
        let v = (Math.abs(u) <= ROUNDING ? 0 : u) / sd[i - 1]
        //NaN 經 Math.min、Math.max 仍為 NaN
        return cap === null ? v : Math.max(-cap, Math.min(cap, v))
    })
    return { sd, z }
}


//readLagModel, fitLagMove 之結果(可為經 JSON 往返者) ⇒ { lag, scaleWindow, cap, slope }(其餘欄不讀); cap 之 null 為不截, 欄位不存在者為損毀
let readLagModel = (model) => {
    let get = readObj(model, 'model', 'an object { lag, scaleWindow, cap, slope } (the result of fitLagMove)')
    let lag = readInt(get('lag'), 'model.lag', ...POS_INT)
    let scaleWindow = readInt(get('scaleWindow'), 'model.scaleWindow', ...POS_INT)
    let c = get('cap')
    let cap = c === null ? null : readNum(c, 'model.cap', { gt: 0 }, CAP)
    let slope = readNum(get('slope'), 'model.slope', {}, 'a valid number')
    return { lag, scaleWindow, cap, slope }
}


export {
    CAP,
    standardOf,
    readLagModel
}
