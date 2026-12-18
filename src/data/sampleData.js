export const INITIAL_PAPERS = [
  {
    id: 'paper-1',
    title: '다공성 티타늄 합금 격자 구조의 열전달 및 압축 강도 최적화',
    summary:
      '금속 3D 프린팅(LPBF)으로 제작한 Gyroid 격자 구조의 단위 셀 크기별 열유동 특성과 기계적 압축 강도를 실험 및 CFD 시뮬레이션으로 비교 분석한 연구입니다.',
    tags: ['열유체', '3D프린팅', '최적화'],
    year: '2025',
    authors: '김도현, 이서연, 박지훈',
    paperStatus: '게재 확정',
    linkType: 'DOI',
    linkUrl: 'https://doi.org/10.1016/j.addma.2025.104123',
  },
  {
    id: 'paper-2',
    title: '협동 로봇 매니퓰레이터의 비전 기반 실시간 충돌 회피 제어',
    summary:
      'RGB-D 카메라로 작업자의 손 위치를 실시간 추적하고, 모델 예측 제어(MPC)를 적용해 작업 속도를 유지하면서도 안전 거리를 확보하는 알고리즘을 제안합니다.',
    tags: ['로보틱스', '제어공학', 'AI비전'],
    year: '2025',
    authors: '최민수, 정유진',
    paperStatus: '투고 완료',
    linkType: 'Google Drive',
    linkUrl: 'https://drive.google.com/',
  },
  {
    id: 'paper-3',
    title: '전기차 배터리 팩용 액체 냉각 채널의 유로 형상별 냉각 균일도 평가',
    summary:
      '파우치형 리튬이온 배터리의 급속 충전 시 발생하는 국부 발열을 줄이기 위해 사형(Serpentine) 및 분기형(Branch) 냉각 채널의 압력 강하와 최대 온도 편차를 해석했습니다.',
    tags: ['열유체', '배터리', 'CFD'],
    year: '2024',
    authors: '한지우, 김도현',
    paperStatus: '수정 중',
    linkType: 'DOI',
    linkUrl: 'https://doi.org/10.1016/j.ijheatmasstransfer.2024.125890',
  },
  {
    id: 'paper-4',
    title: '진동 신호 기반 회전체 베어링 결함 조기 진단을 위한 경량 1D-CNN 모델',
    summary:
      '산업 현장의 가속도 센서 데이터에서 노이즈를 제거하고, 엣지 디바이스에서도 10ms 이내에 내륜/외륜 결함을 분류할 수 있는 경량 딥러닝 모델을 구현했습니다.',
    tags: ['진동소음', 'AI비전', '고장진단'],
    year: '2024',
    authors: '박지훈, 송하늘',
    paperStatus: '내부 검토',
    linkType: 'Google Drive',
    linkUrl: 'https://drive.google.com/',
  },
];

export const INITIAL_PROJECTS = [
  {
    id: 'proj-1',
    title: '친환경 모빌리티 배터리 열관리 고효율 냉각 시스템 개발',
    period: '2025.03 ~ 2027.02',
    lead: '김도현',
    progress: 65,
    status: '진행 중',
    description: '급속 충전 시 배터리 셀 간 온도 편차를 3℃ 이내로 유지하는 다중 분기 냉각 플레이트 설계 및 실험 검증',
  },
  {
    id: 'proj-2',
    title: '차세대 탄소 포집(DAC)용 다공성 흡착제 열·물질전달 해석',
    period: '2025.06 ~ 2026.12',
    lead: '이서연',
    progress: 40,
    status: '진행 중',
    description: '흡착/탈착 사이클 에너지 소비를 20% 절감하기 위한 열교환기 일체형 모듈 CFD 모델링',
  },
];

export const INITIAL_TASKS = [
  {
    id: 'task-1',
    title: '분기형 냉각 채널 3차 시제품 압력강하 실험 데이터 정리',
    assignee: '김도현',
    project: '친환경 모빌리티 배터리 열관리',
    priority: '높음',
    dueDate: '2026-12-24',
    status: '진행 중',
  },
  {
    id: 'task-2',
    title: 'DAC 흡착탑 경계조건 파라미터 스터디 (유속 0.5~2.0 m/s)',
    assignee: '이서연',
    project: '차세대 탄소 포집(DAC)',
    priority: '보통',
    dueDate: '2026-12-28',
    status: '대기',
  },
];

export const INITIAL_MEETINGS = [
  {
    id: 'meet-1',
    title: '12월 3주차 주간 연구 미팅 (열관리 & DAC 팀)',
    date: '2026-12-16',
    attendees: '김덕종 교수님, 김도현, 이서연, 박지훈',
    notes:
      '1. 배터리 냉각 플레이트 3차 시제품에서 입구부 유량 불균일 현상 발견 -> 입구 매니폴드 각도 수정 후 다음 주 화요일까지 재해석 필요.\n2. 이서연 학생 DAC 논문 초고 서론(Introduction) 파트 이번 주 금요일까지 교수님께 메일로 1차 검토 요청.\n3. 동계 학술대회 초록 마감일(12월 30일) 전까지 실험 그래프 고해상도(300dpi)로 다시 추출할 것.',
  },
];

export const INITIAL_IDEAS = [
  {
    id: 'idea-1',
    title: '신입생 대상 CFD(전산유체역학) 입문 튜토리얼 영상 시리즈',
    body: '연구실에 처음 들어온 학부연구생들이 ANSYS Fluent 또는 OpenFOAM 기본 격자 생성부터 경계조건 설정까지 15분 만에 따라 할 수 있는 실습 영상 대본 초안입니다.',
    category: '교육 콘텐츠',
    status: '초고 작성',
    updatedAt: '2026-12-15',
  },
  {
    id: 'idea-2',
    title: '2025년 금속 3D 프린팅 격자 구조 연구 성과 카드뉴스',
    body: '학회 발표 및 연구실 홈페이지 홍보용으로, 실험 사진과 열화상 카메라 비교 이미지를 5장짜리 슬라이드로 요약합니다.',
    category: '연구 홍보',
    status: '아이디어',
    updatedAt: '2026-12-17',
  },
];
