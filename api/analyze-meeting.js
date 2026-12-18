export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error:
        '서버에 GEMINI_API_KEY 환경변수가 설정되지 않았습니다. Vercel Dashboard > Settings > Environment Variables에서 추가해 주세요.',
    });
  }

  try {
    const { title, notes, attendees } = req.body || {};
    if (!notes || !notes.trim()) {
      return res.status(400).json({ error: '분석할 미팅 내용을 입력해 주세요.' });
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

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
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

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({
        error: `Gemini API 호출 실패: ${errText}`,
      });
    }

    const data = await response.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText);

    return res.status(200).json({
      summary: parsed.summary || '요약을 생성하지 못했습니다.',
      actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
    });
  } catch (error) {
    return res.status(500).json({
      error: `미팅 분석 중 오류가 발생했습니다: ${error.message}`,
    });
  }
}
