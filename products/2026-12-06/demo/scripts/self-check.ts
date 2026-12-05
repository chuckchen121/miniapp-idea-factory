import assert from 'node:assert/strict'
import { judgeHz } from '../src/utils/earMatch.ts'
import { arrivalGap, shotClears, summary } from '../src/utils/gapTap.ts'
import { crossWrapCm, findSlantDeg, runPreset } from '../src/utils/ribbon.ts'

const narrow = runPreset('narrow', 30, 20, 12)
assert.equal(narrow.closed, true)
assert.equal(narrow.lengthCm, 64)
assert.deepEqual(narrow.order, ['front', 'top', 'back', 'bottom', 'front'])

const belt = runPreset('belt', 30, 20, 12)
assert.equal(belt.closed, true)
assert.equal(belt.lengthCm, 100)

const long = runPreset('long', 30, 20, 12)
assert.equal(long.closed, true)
assert.equal(long.lengthCm, 84)
assert.equal(crossWrapCm(30, 20, 12), 148)
assert.equal(crossWrapCm(35, 25, 10), 160)
assert.equal(narrow.lengthCm + long.lengthCm, crossWrapCm(30, 20, 12))

const slant = findSlantDeg(30, 20, 12)
assert.equal(slant, 16)
const slantTrace = runPreset('slant', 30, 20, 12, 16)
assert.equal(slantTrace.closed, true)
assert.ok(slantTrace.lengthCm > long.lengthCm)
const miss = runPreset('slant', 30, 20, 12, 40)
assert.equal(miss.closed, false)
assert.equal(findSlantDeg(18, 18, 18), null)
assert.match(runPreset('narrow', 0, 20, 12).note, /大于 0/)

const close = judgeHz(5.5, 5)
assert.equal(close.pass, true)
const far = judgeHz(5.5, 8)
assert.equal(far.pass, false)
assert.equal(judgeHz(2.4, 2.4).pass, true)

assert.equal(arrivalGap(6), 0)
assert.equal(shotClears(6), true)
assert.equal(shotClears(0), false)
assert.match(summary(2, 3), /过了/)
assert.match(summary(1, 3), /再来/)

console.log('self-check ok')
