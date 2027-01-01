import fs from 'fs'
import { format } from 'util'
import { compileFunction } from 'vm'
import assert from 'assert/strict'
import rollingRank from 'w-statistic/src/rollingRank.mjs'
import makeShifts from 'w-statistic/src/makeShifts.mjs'
import * as W from '../src/WTradeTrend.mjs'
import { lcg } from './tools/synth.mjs'


//規格出處: README〈用法〉之各範例(所註之輸出 // => 須與實際相同)、〈條件之判定與分級〉〈一〉第 9 點之範例(規則帳本 D2)


let text = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n')

//blocks, README 內某語言標記之各程式區塊
let blocks = (lang) => [...text.matchAll(new RegExp('^```' + lang + '\\n([\\s\\S]*?)^```$', 'gm'))].map((m) => m[1])

//run, 執行一段範例(匯入之二套件改由引數給; vars 為範例所稱自備之變數) ⇒ 各次 console.log 之文字
let run = (code, vars = {}) => {
    let out = []
    let args = {
        WTradeTrend: W,
        WStatistic: { rollingRank, makeShifts },
        console: { log: (...a) => out.push(format(...a)) },
        ...vars,
    }
    //範例只以此二行匯入
    let body = code.replace(/^import (WTradeTrend|WStatistic) from '(w-trade-trend|w-statistic)'$/gm, '')
    assert.ok(!/^import /m.test(body))
    compileFunction('"use strict";\n' + body, Object.keys(args))(...Object.values(args))
    return out
}


describe('unit-readme', function() {

    it('D2a 〈用法〉之範例可原樣執行, 各次輸出與所註者(// =>)相同', function() {
        let list = blocks('js')
        assert.equal(list.length, 7)
        for (let code of list) {
            let want = [...code.matchAll(/^ *\/\/ => (.*)$/gm)].map((m) => m[1])
            assert.ok(want.length >= 4)
            assert.deepEqual(run(code), want)
        }
    })

    it('D2b 〈方向與幅度〉之範例於含平盤段(連續 60 根高 = 低 = 收)之資料可執行, 輸出皆為有效之數; 最後一根為平盤者不出手', function() {
        let list = blocks('alias').filter((v) => v.includes('W.touchReward(') && v.includes('.sigma.'))
        assert.equal(list.length, 1)
        //平盤段起於 flat: 其收盤與前一根相同
        let make = (flat) => {
            let rnd = lcg(7)
            let [high, low, close, x] = [[], [], [], []]
            let p = 100
            for (let i = 0; i < 1200; i++) {
                let still = i >= flat && i < flat + 60
                let q = still ? p : p * (1 + (rnd() - 0.5) * 0.04)
                high.push(still ? p : Math.max(p, q) * (1 + rnd() * 0.01))
                low.push(still ? p : Math.min(p, q) * (1 - rnd() * 0.01))
                close.push(q)
                x.push(rnd())
                p = q
            }
            return { high, low, close, x, a0: 200, a1: 1000 }
        }
        //中段有平盤: 前提為 σ 確有 0; 兩次輸出(對照、方向與價格)皆為有效之數
        let mid = make(500)
        assert.ok(W.touchBalance(mid, 1).sigma.filter((v) => v === 0).length > 10)
        let out = run(list[0], mid)
        assert.equal(out.length, 3)
        assert.ok(!/NaN|undefined/.test(out.join()), out.join('\n'))
        //最後一根為平盤: 只印對照, 不印方向與價格
        let end = make(1140)
        assert.equal(W.touchBalance(end, 1).sigma[1199], 0)
        assert.equal(run(list[0], end).length, 1)
    })

})
