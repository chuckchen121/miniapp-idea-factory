import assert from 'node:assert/strict'
import { BOXES, judge, makeTiles, slotKey, isWon, type SlotMap } from '../src/utils/bothTraits.ts'
import { confirmDuplicate, propose } from '../src/utils/duplicateHold.ts'
import {
  OPENING,
  arriveGuest,
  clampBpm,
  dropGuest,
  finishBar,
  keepGuest,
  randomizeTake,
  signature,
} from '../src/utils/tempoTake.ts'

const red1 = makeTiles().find((tile) => tile.id === 'red-1-a')
const redBox = BOXES[0]
const red2 = BOXES[1]
const cyan = BOXES[2]
assert.ok(red1)
assert.equal(judge(red1, redBox, false).ok, true)
const wrongMark = judge(red1, red2, false)
assert.equal(wrongMark.ok, false)
if (!wrongMark.ok) assert.equal(wrongMark.reason, '颜色对了，刻痕不对')
const hueOnly = judge(red1, cyan, false)
assert.equal(hueOnly.ok, false)
if (!hueOnly.ok) assert.equal(hueOnly.reason, '刻痕对了，颜色不对')
const bothWrong = judge(red1, BOXES[3], false)
assert.equal(bothWrong.ok, false)
if (!bothWrong.ok) assert.equal(bothWrong.reason, '两处都不对')
const markOnly = judge(red1, { id: 'other', hue: '黄', notches: 1 }, false)
assert.equal(markOnly.ok, false)
if (!markOnly.ok) assert.equal(markOnly.reason, '刻痕对了，颜色不对')
const occupied = judge(red1, redBox, true)
assert.equal(occupied.ok, false)
if (!occupied.ok) assert.equal(occupied.reason, '这一格已经有了')

const slots: SlotMap = {}
for (const box of BOXES) {
  slots[slotKey(box.id, 0)] = 'a'
  slots[slotKey(box.id, 1)] = 'b'
}
assert.equal(isWon(slots), true)
delete slots[slotKey(BOXES[0].id, 1)]
assert.equal(isWon(slots), false)

const alwaysHigh = () => 0.99
const emptyRoll = randomizeTake(OPENING, alwaysHigh)
assert.equal(emptyRoll.ok, false)
if (!emptyRoll.ok) assert.match(emptyRoll.reason, /没换/)
const alwaysLow = () => 0
const filled = randomizeTake(OPENING, alwaysLow)
assert.equal(filled.ok, true)
if (filled.ok) {
  assert.equal(filled.take.bpm, OPENING.bpm)
  assert.notEqual(signature(filled.take), signature(OPENING))
  assert.equal(filled.take.guest, null)
}

assert.equal(clampBpm(100), 128)
assert.equal(clampBpm(180), 148)
assert.equal(clampBpm(133.4), 133)

let bars = 0
let take = OPENING
let arrived = false
for (let i = 0; i < 7; i += 1) {
  const step = finishBar(bars, take, alwaysLow)
  bars = step.barsIntoVisit
  take = step.take
  arrived = step.arrived
}
assert.equal(arrived, false)
assert.equal(take.guest, null)
const eighth = finishBar(bars, take, alwaysLow)
assert.equal(eighth.arrived, true)
assert.ok(eighth.take.guest?.some(Boolean))
const locked = keepGuest(eighth.take)
assert.equal(locked.guestLocked, true)
const rerolled = randomizeTake(locked, alwaysLow)
assert.equal(rerolled.ok, true)
if (rerolled.ok) assert.deepEqual(rerolled.take.guest, locked.guest)
const dropped = dropGuest(locked)
assert.equal(dropped.guest, null)
const guest = arriveGuest(OPENING, alwaysHigh)
assert.equal(guest.guest?.[0], true)

const now = 1_700_000_000_000
const first = propose([], 18, 'out', now)
assert.equal(first.status, 'save')
assert.equal(propose([], 0, 'out', now).status, 'reject')
assert.equal(propose([], 1.5, 'in', now).status, 'reject')
if (first.status === 'save') {
  const held = propose([first.entry], 18, 'out', now + 60_000)
  assert.equal(held.status, 'hold')
  const otherDir = propose([first.entry], 18, 'in', now + 60_000)
  assert.equal(otherDir.status, 'save')
  const later = propose([first.entry], 18, 'out', now + 120_000)
  assert.equal(later.status, 'save')
  const kept = confirmDuplicate(18, 'out', now + 60_000)
  assert.equal(kept.keptDuplicate, true)
  const again = propose([first.entry, kept], 18, 'out', now + 90_000)
  assert.equal(again.status, 'hold')
}

console.log('self-check ok')
