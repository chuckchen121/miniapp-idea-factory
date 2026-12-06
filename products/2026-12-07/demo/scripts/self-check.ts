import assert from 'node:assert/strict'
import { listedPeople, normalizeFacts, preparePerson } from '../src/utils/dueFacts.ts'
import { isComplete, nextGhost, tryPlace, type Filled } from '../src/utils/supportSnap.ts'
import { nameShot } from '../src/utils/shotName.ts'

const wide = nameShot(10, 1.6)
assert.equal(wide.ok, true)
if (wide.ok) {
  assert.equal(wide.size, '远景')
  assert.equal(wide.pitch, '平')
  assert.equal(wide.intent, '拉开')
  assert.equal(wide.label, '平视远景')
}

const close = nameShot(1.0, 1.6)
assert.equal(close.ok, true)
if (close.ok) {
  assert.equal(close.size, '特写')
  assert.equal(close.intent, '靠近')
}

const down = nameShot(3, 2.4)
assert.equal(down.ok, true)
if (down.ok) {
  assert.equal(down.size, '中景')
  assert.equal(down.pitch, '俯')
  assert.equal(down.intent, '显小')
}

const up = nameShot(3, 0.8)
assert.equal(up.ok, true)
if (up.ok) {
  assert.equal(up.pitch, '仰')
  assert.equal(up.intent, '压人')
}

const tooClose = nameShot(0.2, 1.6)
assert.equal(tooClose.ok, false)
if (!tooClose.ok) assert.match(tooClose.reason, /太近/)

let filled: Filled = {}
const capFirst = tryPlace(filled, 'cap', 1, 2)
assert.equal(capFirst.ok, false)
if (!capFirst.ok) assert.equal(capFirst.reason, '下面还空着')

const wrongPiece = tryPlace(filled, 'post-m', 0, 0)
assert.equal(wrongPiece.ok, false)
if (!wrongPiece.ok) assert.equal(wrongPiece.reason, '这件不该放这里')

const post = tryPlace(filled, 'post-l', 0, 0)
assert.equal(post.ok, true)
filled = { ...filled, '0,0': 'post-l' }
const trayEarly = tryPlace({}, 'tray-l', 0, 1)
assert.equal(trayEarly.ok, false)
const tray = tryPlace(filled, 'tray-l', 0, 1)
assert.equal(tray.ok, true)
assert.equal(nextGhost(filled)?.pieceId, 'post-m')
assert.equal(isComplete(filled), false)

const today = '2026-12-07'
const soon = preparePerson(
  { name: '林', facts: ['喜欢窗边', '有一只猫', '不喝冰的'], due: '2026-12-09' },
  today,
  'a',
)
assert.equal(soon.ok, true)
if (soon.ok) assert.equal(soon.listed, true)

const later = preparePerson(
  { name: '周', facts: ['下个月才见', '', ''], due: '2026-12-20' },
  today,
  'b',
)
assert.equal(later.ok, true)
if (later.ok) assert.equal(later.listed, false)

const overdue = preparePerson({ name: '陈', facts: ['昨天该见'], due: '2026-12-06' }, today, 'c')
assert.equal(overdue.ok, true)
if (overdue.ok) assert.equal(overdue.listed, true)

const blank = preparePerson({ name: '  ', facts: ['有内容'], due: '2026-12-08' }, today, 'd')
assert.equal(blank.ok, false)

const dropped = normalizeFacts(['一', '二', '三', '四'])
assert.deepEqual(dropped, ['一', '二', '三'])

if (soon.ok && later.ok && overdue.ok) {
  const names = listedPeople([later.person, soon.person, overdue.person], today).map((person) => person.name)
  assert.deepEqual(names, ['陈', '林'])
}

console.log('self-check ok')
