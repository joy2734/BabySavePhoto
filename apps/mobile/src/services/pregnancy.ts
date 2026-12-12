export function pregnancyLabel(dueDate: string, now = new Date(), lang = 'ko') {
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const remaining = (Date.parse(dueDate) - Date.parse(today)) / 86400000;
  const days = 280 - remaining;
  const countdown = remaining === 0 ? (lang === 'en' ? 'Due today' : '예정일 당일') : remaining > 0 ? `D-${remaining}` : `D+${-remaining}`;
  if (lang === 'en' && days >= 0) return `${Math.floor(days / 7)}w ${days % 7}d · ${countdown}`;
  return days < 0 ? countdown : `임신 ${Math.floor(days / 7)}주 ${days % 7}일 · ${countdown}`;
}

export function diaryWeek(dueDate: string, date: string, lang = 'ko') {
  const days = 280 - (Date.parse(dueDate) - Date.parse(date)) / 86400000;
  if (lang === 'en') return days < 0 ? 'Before pregnancy' : `Week ${Math.floor(days / 7)}`;
  return days < 0 ? '임신 전' : `임신 ${Math.floor(days / 7)}주`;
}

const prompts = [
  '이야기의 첫 장에 어떤 날짜나 장면을 남기고 싶나요?',
  '지금의 나를 설명하는 세 단어는 무엇인가요?',
  '요즘 평범한 하루는 어떻게 흘러가나요?',
  '오늘 유난히 마음에 남은 작은 변화가 있나요?',
  '아이를 처음 떠올렸을 때 어떤 생각이 들었나요?',
  '지금 가장 먼저 소식을 전하고 싶은 사람은 누구인가요?',
  '아이를 부르고 싶은 이름이나 별명은 무엇인가요?',
  '이번 주 나를 웃게 한 말은 무엇이었나요?',
  '기억해 두고 싶은 사진 한 장을 글로 묘사해 볼까요?',
  '요즘 마음이 편해지는 장소는 어디인가요?',
  '아이에게 내 소개를 한다면 어떻게 시작할까요?',
  '최근 가장 고마웠던 도움은 무엇이었나요?',
  '처음과 비교해 지금 마음은 어떻게 달라졌나요?',
  '아이와 함께 보내고 싶은 계절은 언제인가요?',
  '요즘 즐겨 듣는 노래를 아이에게 소개해 볼까요?',
  '내 어린 시절에서 들려주고 싶은 기억은 무엇인가요?',
  '함께 걷고 싶은 동네 길을 묘사해 볼까요?',
  '아이에게 물려주고 싶은 습관은 무엇인가요?',
  '이번 주에 가장 크게 웃었던 순간은 언제였나요?',
  '아이와 함께 읽어 보고 싶은 책이 있나요?',
  '지금까지의 시간을 한 문장으로 적어 볼까요?',
  '오늘 아이에게 들려주고 싶은 소리는 무엇인가요?',
  '기다리는 동안 새로 알게 된 내 모습이 있나요?',
  '아이에게 보여주고 싶은 풍경을 묘사해 볼까요?',
  '우리 집에서 가장 좋아하는 공간은 어디인가요?',
  '가족과 새로 만들고 싶은 작은 전통은 무엇인가요?',
  '지금의 나에게 꼭 해 주고 싶은 말이 있나요?',
  '아이와 보내는 첫 주말을 상상해 볼까요?',
  '아이를 기다리며 가장 자주 나눈 대화는 무엇인가요?',
  '이번 주 나를 편하게 해 준 작은 일은 무엇인가요?',
  '나중에 아이와 함께 열어 볼 상자에 무엇을 담을까요?',
  '아이의 이름에 담고 싶은 마음은 무엇인가요?',
  '아이와 함께할 공간을 어떻게 꾸미고 싶나요?',
  '요즘 도움을 부탁하고 싶은 일은 무엇인가요?',
  '첫 가족사진을 찍는다면 어디에서 찍고 싶나요?',
  '아이를 맞이할 준비 중 기억에 남는 일은 무엇인가요?',
  '아이를 처음 만났을 때 어떤 인사를 건네고 싶나요?',
  '지금 곁에 있는 사람에게 짧은 편지를 써 볼까요?',
  '다시 펼쳐 보고 싶은 임신 일기는 어느 날의 글인가요?',
  '기다려 온 시간 중 꼭 간직하고 싶은 장면은 무엇인가요?',
  '오늘 아이에게 전하고 싶은 마음을 편지로 남겨 볼까요?',
];

const englishPrompts = [
  'How would you begin this story?', 'Which three words describe you today?', 'What is an ordinary day like right now?',
  'What small change caught your attention?', 'How did you feel when you first pictured your baby?', 'Who did you want to tell first?',
  'What nickname do you like for your baby?', 'What made you smile this week?', 'Describe a photo you want to remember.',
  'Where do you feel most at ease?', 'How would you introduce yourself to your baby?', 'What help meant the most this week?',
  'How have your feelings changed?', 'Which season do you want to share?', 'What song would you play for your baby?',
  'Which childhood story would you tell?', 'Where would you take a walk together?', 'What habit would you like to pass on?',
  'What made you laugh this week?', 'Which book would you read together?', 'Describe the journey so far in one sentence.',
  'What sound would you share today?', 'What surprised you about yourself?', 'Describe a view you want your child to see.',
  'What is your favorite spot at home?', 'What family tradition would you start?', 'What do you need to hear today?',
  'Imagine your first weekend together.', 'What have you talked about the most?', 'What helped you relax this week?',
  'What would you put in a time capsule?', 'What meaning would you like your baby’s name to carry?', 'Describe a space you will share.',
  'What would you like help with?', 'Where would you take your first family photo?', 'What part of preparing stands out?',
  'What will you say when you meet?', 'Write a note to someone close to you.', 'Which entry would you reread?',
  'Which moment would you love to keep?', 'Write a letter to your baby today.',
];

export function diaryPrompt(dueDate: string, date: string, lang = 'ko') {
  const timestamp = Date.parse(date);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) return null;
  const days = 280 - (Date.parse(dueDate) - timestamp) / 86400000;
  if (lang === 'en') return days < 0 ? 'What do you want to remember?' : englishPrompts[Math.floor(days / 7)] ?? 'How do you feel as you wait?';
  if (days < 0) return '이날의 기억 중 오래 간직하고 싶은 것은 무엇인가요?';
  return prompts[Math.floor(days / 7)] ?? '기다림이 이어지는 오늘, 내 마음은 어떤가요?';
}
