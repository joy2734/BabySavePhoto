import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pregnancyLabel, diaryWeek, diaryPrompt } from '../src/services/pregnancy.ts';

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

test('임신 0~40주에 서로 다른 일기 주제를 제공하고 잘못된 날짜는 건너뛴다', () => {
  const due = '2027-01-01';
  const questions = Array.from({ length: 41 }, (_, week) =>
    diaryPrompt(due, new Date(Date.parse(due) - (40 - week) * 604800000).toISOString().slice(0, 10)));
  assert.ok(questions.every(Boolean));
  assert.equal(new Set(questions).size, 41);
  assert.equal(diaryPrompt(due, '2026-02-30'), null);
  assert.equal(diaryPrompt(due, ''), null);
  assert.equal(diaryPrompt(due, '2027-01-06'), questions[40]);
  assert.notEqual(diaryPrompt(due, '2027-01-08'), questions[40]);
});

test('English pregnancy labels and prompts follow the selected date', () => {
  const due = '2027-01-01';
  assert.equal(pregnancyLabel(due, new Date('2026-12-31T15:00:00Z'), 'en'), '40w 0d · Due today');
  assert.equal(diaryWeek(due, '2026-12-31', 'en'), 'Week 39');
  const questions = Array.from({ length: 41 }, (_, week) =>
    diaryPrompt(due, new Date(Date.parse(due) - (40 - week) * 604800000).toISOString().slice(0, 10), 'en'));
  assert.equal(new Set(questions).size, 41);
  assert.equal(questions[40], 'Write a letter to your baby today.');
});
