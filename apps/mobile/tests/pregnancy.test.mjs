import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pregnancyLabel, diaryWeek } from '../src/services/pregnancy.ts';

test('한국 자정에 예정일과 주차가 바뀐다', () => {
  const due = '2027-01-01';
  assert.equal(pregnancyLabel(due, new Date('2026-12-31T14:59:59Z')), '임신 39주 6일 · D-1');
  assert.equal(pregnancyLabel(due, new Date('2026-12-31T15:00:00Z')), '임신 40주 0일 · 예정일 당일');
  assert.equal(pregnancyLabel(due, new Date('2027-01-01T15:00:00Z')), '임신 40주 1일 · D+1');
});

test('윤일을 포함하며 음수 주차를 표시하지 않는다', () => {
  assert.equal(pregnancyLabel('2028-03-01', new Date('2028-02-28T00:00:00Z')), '임신 39주 5일 · D-2');
  assert.equal(pregnancyLabel('2027-01-01', new Date('2026-01-01T00:00:00Z')), 'D-365');
});

test('기록 날짜별로 예정일 기준 주차를 나눈다', () => {
  assert.equal(diaryWeek('2027-01-01', '2026-12-31'), '임신 39주');
  assert.equal(diaryWeek('2027-01-01', '2027-01-01'), '임신 40주');
  assert.equal(diaryWeek('2027-01-01', '2026-01-01'), '임신 전');
});
