import assert from 'node:assert/strict'
import { formatNumber, parseLine } from '../src/utils/digitNext.ts'
import { answerTeeth, judgeTeeth } from '../src/utils/gearRatio.ts'
import { PROBLEMS, cloneEquation, isSolved, moveTerm } from '../src/utils/termSlide.ts'

const morning = new Date(2026, 11, 5, 10, 0, 0, 0).getTime()
const alarm = parseLine('630', morning)
assert.equal(alarm.type, 'alarm')
if (alarm.type === 'alarm') {
  assert.equal(alarm.label, '早上 06:30')
  assert.equal(alarm.hour, 6)
  assert.equal(alarm.minute, 30)
  assert.ok(alarm.at > morning)
  const at = new Date(alarm.at)
  assert.equal(at.getHours(), 6)
  assert.equal(at.getMinutes(), 30)
  assert.equal(at.getDate(), 6)
}

const sameMorning = new Date(2026, 11, 5, 5, 0, 0, 0).getTime()
const soon = parseLine('630', sameMorning)
assert.equal(soon.type, 'alarm')
if (soon.type === 'alarm') assert.equal(new Date(soon.at).getDate(), 5)

const evening = parseLine('1830', morning)
assert.equal(evening.type, 'alarm')
if (evening.type === 'alarm') {
  assert.equal(evening.label, '18:30')
  assert.equal(new Date(evening.at).getHours(), 18)
}

assert.equal(parseLine('675', morning).type, 'invalid')
assert.equal(parseLine('63', morning).type, 'invalid')
const math = parseLine('12+3×4', morning)
assert.equal(math.type, 'math')
if (math.type === 'math') assert.equal(math.value, 24)
assert.equal(formatNumber(1 / 2), '0.5')
const div = parseLine('1/0', morning)
assert.equal(div.type, 'invalid')

const first = cloneEquation(PROBLEMS[0].equation)
const illegal = moveTerm(first, 'x', 'right')
assert.equal(illegal.ok, false)
const moved = moveTerm(first, 'a', 'right')
assert.equal(moved.ok, true)
assert.equal(isSolved(moved.equation, PROBLEMS[0].answer), true)

const second = cloneEquation(PROBLEMS[1].equation)
const step1 = moveTerm(second, 'c', 'right')
assert.equal(step1.ok, true)
assert.equal(isSolved(step1.equation, PROBLEMS[1].answer), false)
const five = step1.equation.left.find((term) => term.kind === 'n')
assert.ok(five)
const step2 = moveTerm(step1.equation, five.id, 'right')
assert.equal(isSolved(step2.equation, PROBLEMS[1].answer), true)

assert.equal(answerTeeth(6), 12)
assert.equal(answerTeeth(4), 18)
assert.equal(answerTeeth(8), 9)
assert.equal(judgeTeeth(12, 6), 'exact')
assert.equal(judgeTeeth(24, 6), 'fast')
assert.equal(judgeTeeth(8, 6), 'slow')
assert.equal(judgeTeeth(7, 6), 'invalid')

console.log('self-check ok')
