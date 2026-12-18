const STORAGE_KEY = 'needs_lab_gemini_api_key';

export function getStoredGeminiKey() {
  return localStorage.getItem(STORAGE_KEY) || '';
}

export function saveStoredGeminiKey(key) {
  localStorage.setItem(STORAGE_KEY, key.trim());
}

export function removeStoredGeminiKey() {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * 브라우저에서 직접 gemini-3.5-flash-lite REST API를 호출해
 * 연구 콘텐츠 아이디어/초고를 생성합니다.
 */
export async function generateContentDraft({ topic, paper }) {
  const apiKey = getStoredGeminiKey();
  if (!apiKey) {
    throw new Error(
      'API 키가 입력되지 않았습니다. 상단 "Gemini API 키 설정"에서 키를 먼저 입력해 주세요.'
    );
  }

  const contextText = paper
    ? `참고 연구 자료:\n- 제목: ${paper.title}\n- 요약: ${paper.summary}\n- 태그: ${(paper.tags || []).join(', ')}`
    : `연구 주제: ${topic}`;

  const prompt = `당신은 경상국립대학교 차세대 에너지 환경 기계 연구실(NEEDs Lab)의 연구 홍보 및 교육 콘텐츠 기획자입니다.
아래 내용을 바탕으로 연구실 블로그, 카드뉴스 또는 신입생 교육용 콘텐츠 초고를 작성해 주세요.

${contextText}

반드시 아래 JSON 형식으로만 응답하세요 (마크다운 코드블록 없이 순수 JSON만 출력):
{
  "title": "흥미롭고 명확한 콘텐츠 제목",
  "category": "교육 콘텐츠 | 연구 홍보 | 기술 블로그 | 논문/세미나 중 하나",
  "body": "핵심 내용과 구성을 담은 3~5문단 분량의 초고 본문"
}`;

  let response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      }
    );
  } catch {
    throw new Error(
      '인터넷 연결 또는 네트워크 오류가 발생했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.'
    );
  }

  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error(
        '입력하신 Gemini API 키가 올바르지 않거나 사용 권한이 없습니다. 상단 설정에서 키를 다시 확인해 주세요.'
      );
    }
    if (response.status === 429) {
      throw new Error(
        '무료 API 호출 한도를 잠시 초과했습니다. 1분 정도 기다린 후 다시 시도해 주세요.'
      );
    }
    throw new Error(
      `AI 생성 중 오류가 발생했습니다 (상태 코드: ${response.status}). 잠시 후 다시 시도해 주세요.`
    );
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

  try {
    const parsed = JSON.parse(rawText);
    return {
      title: parsed.title || 'AI 생성 콘텐츠 초고',
      category: parsed.category || '연구 홍보',
      body: parsed.body || rawText,
    };
  } catch {
    return {
      title: 'AI 생성 콘텐츠 초고',
      category: '연구 홍보',
      body: rawText,
    };
  }
}

/**
 * 브라우저에서 직접 gemini-3.5-flash-lite REST API를 호출해
 * 미팅 기록을 요약하고 후속 연구 업무를 도출합니다.
 */
export async function analyzeMeetingWithGemini({ title, attendees, notes }) {
  const apiKey = getStoredGeminiKey();
  if (!apiKey) {
    throw new Error(
      'API 키가 입력되지 않았습니다. 상단 "Gemini API 키 설정"에서 키를 먼저 입력해 주세요.'
    );
  }

  const prompt = `당신은 기계공학 연구실(NEEDs Lab)의 연구 매니저 AI입니다.
아래 미팅 기록을 읽고:
1) 핵심 요약(2~3문장)을 한국어로 작성하세요.
2) 후속 연구 업무(Action Items)를 2~4개 추출하세요. 각 업무는 title(구체적 할 일), assignee(담당자 이름, 불명확하면 "미정"), priority("높음" | "보통" | "낮음")를 포함해야 합니다.

반드시 아래 JSON 형식으로만 응답하세요 (마크다운 코드블록 없이 순수 JSON만 출력):
{
  "summary": "...",
  "actionItems": [
    { "title": "...", "assignee": "...", "priority": "높음" }
  ]
}

미팅 제목: ${title || '미팅 기록'}
참석자: ${attendees || '연구실 구성원'}
미팅 내용:
${notes}`;

  let response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      }
    );
  } catch {
    throw new Error(
      '인터넷 연결 또는 네트워크 오류가 발생했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.'
    );
  }

  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error(
        '입력하신 Gemini API 키가 올바르지 않거나 사용 권한이 없습니다. 상단 설정에서 키를 다시 확인해 주세요.'
      );
    }
    if (response.status === 429) {
      throw new Error(
        '무료 API 호출 한도를 잠시 초과했습니다. 1분 정도 기다린 후 다시 시도해 주세요.'
      );
    }
    throw new Error(
      `AI 분석 중 오류가 발생했습니다 (상태 코드: ${response.status}). 잠시 후 다시 시도해 주세요.`
    );
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(rawText);

  return {
    summary: parsed.summary || '요약을 생성하지 못했습니다.',
    actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
  };
}
