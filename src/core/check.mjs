import isenum from 'wsemi/src/isenum.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import isPlainObj from 'wsemi/src/isPlainObj.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import arrLength from 'wsemi/src/arrLength.mjs'


//內部共用(不對外匯出, 不入 src/WTradeTrend.mjs): 輸入之檢測(規則帳本 C1; dspec〈輸入參數之檢測機制〉)
//  - 數值序列之元素: wsemi isenum 為 true 者取 Number(…)(數字字串亦可, K7、K4), 其餘(null、undefined、標記字串、NaN、±Infinity、布林、物件等)視為缺值 NaN 並保留位置(不使入口失敗; 主控裁示 B)
//  - 事件旗標、位置、相位、時刻、段之結構: 元素無效即拋錯, 訊息帶索引(V19)
//  - 值域類之序列(收盤須為正、方向須為 −1 / 0 / 1): 非有效數字者為缺值 NaN; 有效數字而超出值域者拋錯並帶索引(值域外為誤用)
//  - 訊息一律 'invalid <名稱>: must be <描述>', 只含程式常數, 不含傳入之值(K9、V20)
//  - 輸出一律為一般陣列(與 w-statistic 一致; JSON 序列化可用)


//PKG, opt 讀取函數之標籤前綴
let PKG = 'w-trade-trend'


//fail, 固定訊息之錯誤
let fail = (name, desc) => new Error(`invalid ${name}: must be ${desc}`)


//isArrLike, 陣列或型別陣列(不含 DataView)
let isArrLike = (v) => Array.isArray(v) || (ArrayBuffer.isView(v) && !(v instanceof DataView))


//lengthOf, 陣列或型別陣列(呼叫端已判型)之可走訪長度(wsemi arrLength; 長度只讀一次): 讀不到、不是合法之陣列長度、少報(Proxy 回報之 length 小於實際)者拋 'a readable array'
//  arrLength 以 null 表不可用, 須明比(null >= 0 為 true, 不可以大小比較代之); 型別陣列取其內部之長度, 不受自訂之 length 影響
let lengthOf = (v, name) => {
    let n = arrLength(v)
    if (n === null) {
        throw fail(name, 'a readable array')
    }
    return n
}


//readArr, 逐元素讀取並轉換為一般陣列(每元素只讀一次, 其後只用副本): 非陣列拋 'an array'; 判型、讀長度或讀元素拋錯(已撤銷之 Proxy、存取器等)拋 'a readable array' 或帶索引之 'a readable value'; conv(x, i) 為元素之轉換(無效者由 conv 拋錯)
let readArr = (v, name, conv) => {
    let ok
    try {
        ok = isArrLike(v)
    }
    catch (err) {
        throw fail(name, 'a readable array')
    }
    if (!ok) {
        throw fail(name, 'an array')
    }
    let n = lengthOf(v, name)
    let out
    try {
        out = new Array(n)
    }
    catch (err) {
        //length 合法而無法配置: 原生之 RangeError 含長度之值, 改以固定訊息拋錯
        throw fail(name, 'a readable array')
    }
    for (let i = 0; i < n; i++) {
        let x
        try {
            x = v[i]
        }
        catch (err) {
            throw fail(`${name}[${i}]`, 'a readable value')
        }
        out[i] = conv(x, i)
    }
    return out
}


//toNum, 單一元素: 有效數字(isenum)取其值(-0 為 0), 其餘為 NaN(缺值)
let toNum = (x) => {
    if (!isenum(x)) {
        return NaN
    }
    let v = Number(x)
    return v === 0 ? 0 : v
}


//readNums, 數值序列(非有效數字為缺值 NaN, 保留位置)
let readNums = (v, name) => readArr(v, name, (x) => toNum(x))


//readPositives, 收盤類序列: 有效數字須 > 0, 非有效數字為缺值 NaN
let readPositives = (v, name) => readArr(v, name, (x, i) => {
    let u = toNum(x)
    if (Number.isNaN(u) || u > 0) {
        return u
    }
    throw fail(`${name}[${i}]`, 'a positive number or a missing value')
})


//readDirs, 方向序列: 有效數字須為 −1、0 或 1 之整數(wsemi iseint; 轉換有精度遺失之數字字串如 '1.00000000000000001' 不算), 非有效數字為缺值 NaN
let readDirs = (v, name) => readArr(v, name, (x, i) => {
    if (!isenum(x)) {
        return NaN
    }
    if (iseint(x, { min: -1, max: 1 })) {
        return toNum(x)
    }
    throw fail(`${name}[${i}]`, '-1, 0, 1 or a missing value')
})


//readFlags, 事件旗標: 元素須為 0 或 1 之整數(數字字串亦可; wsemi iseint), 其餘拋錯
let readFlags = (v, name) => readArr(v, name, (x, i) => {
    if (iseint(x, { min: 0, max: 1 })) {
        return toNum(x)
    }
    throw fail(`${name}[${i}]`, '0 or 1')
})


//readIntsIn, 整數序列(位置、相位、首根之根序): 元素須為 iseint(spec) 之整數(數字字串亦可), 其餘拋錯(desc 為程式常數)
let readIntsIn = (v, name, spec, desc) => readArr(v, name, (x, i) => {
    if (iseint(x, spec)) {
        let u = Number(x)
        return u === 0 ? 0 : u
    }
    throw fail(`${name}[${i}]`, desc)
})


//readTimes, 時刻序列(對位用): 元素須為有效數字且不減(數字字串亦可), 其餘拋錯
let readTimes = (v, name) => {
    let a = readArr(v, name, (x, i) => {
        if (!isenum(x)) {
            throw fail(`${name}[${i}]`, 'a valid number')
        }
        let u = Number(x)
        return u === 0 ? 0 : u
    })
    for (let i = 1; i < a.length; i++) {
        if (a[i] < a[i - 1]) {
            throw fail(`${name}[${i}]`, 'not less than the previous element')
        }
    }
    return a
}


//readInt, 整數之位置參數(iseint 之範圍 spec; 數字字串亦可), 無效拋錯
let readInt = (v, name, spec, desc) => {
    if (!iseint(v, spec)) {
        throw fail(name, desc)
    }
    let u = Number(v)
    return u === 0 ? 0 : u
}


//readNum, 數值之位置參數(isenum 之範圍 spec; 數字字串亦可), 無效拋錯
let readNum = (v, name, spec, desc) => {
    if (!isenum(v, spec)) {
        throw fail(name, desc)
    }
    let u = Number(v)
    return u === 0 ? 0 : u
}


//readStr, 非空字串之參數
let readStr = (v, name) => {
    if (!(typeof v === 'string' && v !== '')) {
        throw fail(name, 'a non-empty string')
    }
    return v
}


//readObj, 一般物件之自有欄位讀取函數: 非一般物件拋 'an object'(desc 可另給); 判型或讀欄位拋錯拋 'a readable object'; 回傳 get(key)(每欄只讀一次由呼叫端負責)
let readObj = (o, name, desc = 'an object') => {
    let ok
    try {
        if (o !== null && (typeof o === 'object' || typeof o === 'function')) {
            //判型即拋錯者(已撤銷之 Proxy、getPrototypeOf 陷阱拋錯)為不可讀(isPlainObj 對其回 false, 須先分辨)
            Object.getPrototypeOf(o)
        }
        ok = isPlainObj(o)
    }
    catch (err) {
        throw fail(name, 'a readable object')
    }
    if (!ok) {
        throw fail(name, desc)
    }
    let get = (key) => {
        try {
            return o[key]
        }
        catch (err) {
            throw fail(name, 'a readable object')
        }
    }
    return get
}


//readList, 物件或序列之容器(columns、axes、segments 等): 回傳 { n, at(i) }(at 讀取拋錯拋帶索引之 'a readable value')
let readList = (v, name) => {
    let ok
    try {
        ok = Array.isArray(v)
    }
    catch (err) {
        throw fail(name, 'a readable array')
    }
    if (!ok) {
        throw fail(name, 'an array')
    }
    let n = lengthOf(v, name)
    let at = (i) => {
        try {
            return v[i]
        }
        catch (err) {
            throw fail(`${name}[${i}]`, 'a readable value')
        }
    }
    return { n, at }
}


//readRange, 定式之一條序列之起訖點 { lo, hi }(fitVol、fitMove、fitExcursion、fitLagMove、fitRhythm、fitRhythmVol 共用): 非負整數且 lo < hi <= n
//  get 為 readObj 所回之讀取函數; of 為長度所依之欄名(程式常數, 只用於訊息)
let readRange = (get, nm, n, of) => {
    let lo = readInt(get('lo'), `${nm}.lo`, { min: 0 }, 'a non-negative integer')
    let hi = readInt(get('hi'), `${nm}.hi`, { min: 0 }, 'a non-negative integer')
    if (!(lo < hi && hi <= n)) {
        throw fail(`${nm}.hi`, `an integer with lo < hi <= the length of ${of}`)
    }
    return { lo, hi }
}


//readCloseRange, 定式之一條序列 { close, lo, hi }(fitVol、fitLagMove 共用): 收之有效數字須 > 0, 起訖點同 readRange
let readCloseRange = (x, nm) => {
    let get = readObj(x, nm, 'an object { close, lo, hi }')
    let close = readPositives(get('close'), `${nm}.close`)
    return { close, ...readRange(get, nm, close.length, 'close') }
}


//readOpt, opt 之讀取函數(wsemi getOptReader): 嚴格鍵以 rd.strict / rd.strictInt 讀(opt 給了而非一般物件即拋 'invalid opt: must be a readable object'), 一般鍵(調校值)以 rd / rd.int 讀(非預期改用預設, opt.debug 為 true 時警告)
let readOpt = (fn, opt) => getOptReader(`${PKG} ${fn}`, opt)


//optNum, 一般鍵(調校值)之數值: isenum(spec) 為 true 者轉為數值, 其餘取 def(opt.debug 為 true 時警告)
let optNum = (rd, key, def, spec, desc, defDesc) => {
    let v = rd(key, def, (u) => isenum(u, spec), desc, defDesc)
    if (v === def) {
        return def
    }
    let u = Number(v)
    return u === 0 ? 0 : u
}


//strictNum, 嚴格鍵之數值: 未給取 def; 給了須 isenum(spec), 否則拋錯; 通過者轉為數值
let strictNum = (rd, key, def, spec, desc) => {
    let v = rd.strict(key, def, (u) => isenum(u, spec), desc)
    if (v === def) {
        return def
    }
    let u = Number(v)
    return u === 0 ? 0 : u
}


//strictBool, 嚴格鍵之布林(B1): 未給取 def; 給了須恰為 true 或 false
let strictBool = (rd, key, def) => rd.strict(key, def, (u) => u === true || u === false, 'a boolean')


//strictArr, 陣列型之嚴格鍵: 未給回 null; 給了者以 reader(v, 'opt.<key>') 檢測(元素無效之訊息帶索引)
let strictArr = (rd, key, reader, desc) => {
    //rd.strict 先檢 opt 本身與該鍵之讀取: opt 非一般物件拋 'invalid opt: must be a readable object', 讀取拋錯拋 'invalid opt.<key>: must be <desc>'(其後只剩未給與已給兩種)
    rd.strict(key, null, () => true, desc)
    if (rd.status(key) === 'absent') {
        return null
    }
    return reader(rd.read(key), `opt.${key}`)
}


//pow2Of, 使最大絕對值 M 落在 [1, 2) 之 2 之冪(縮放為精確運算; 指數限於 ±1020 使縮放因子為正規數); M 非正或非有限者 1
let pow2Of = (M) => {
    if (!(M > 0) || !Number.isFinite(M)) {
        return 1
    }
    let e = Math.floor(Math.log2(M))
    if (e > 1020) {
        e = 1020
    }
    if (e < -1020) {
        e = -1020
    }
    return Math.pow(2, -e)
}


//maxAbsFinite, 有限值之最大絕對值(無有限值者 0)
let maxAbsFinite = (a) => {
    let m = 0
    for (let i = 0; i < a.length; i++) {
        let u = Math.abs(a[i])
        if (u > m && u !== Infinity) {
            m = u
        }
    }
    return m
}


//missingPrefix, 缺值(非有限)之個數之前綴和(視窗內是否有缺值 O(1) 判定)
let missingPrefix = (a) => {
    let p = new Array(a.length + 1)
    p[0] = 0
    for (let i = 0; i < a.length; i++) {
        p[i + 1] = p[i] + (Number.isFinite(a[i]) ? 0 : 1)
    }
    return p
}


export {
    PKG,
    fail,
    isArrLike,
    readArr,
    toNum,
    readNums,
    readPositives,
    readDirs,
    readFlags,
    readIntsIn,
    readTimes,
    readInt,
    readNum,
    readStr,
    readObj,
    readList,
    readRange,
    readCloseRange,
    readOpt,
    optNum,
    strictNum,
    strictBool,
    strictArr,
    pow2Of,
    maxAbsFinite,
    missingPrefix
}
