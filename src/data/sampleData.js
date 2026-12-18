export const INITIAL_PAPERS = [
  {
    id: 'paper-1',
    title: '다공성 티타늄 합금 격자 구조의 열전달 및 압축 강도 최적화',
    summary:
      '금속 3D 프린팅(LPBF)으로 제작한 Gyroid 격자 구조의 단위 셀 크기별 열유동 특성과 기계적 압축 강도를 실험 및 CFD 시뮬레이션으로 비교 분석한 연구입니다.',
    tags: ['열유체', '3D프린팅', '최적화'],
    year: '2025',
    authors: '김도현, 이서연, 박지훈',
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
    linkType: 'Google Drive',
    linkUrl: 'https://drive.google.com/',
  },
  {
    id: 'paper-5',
    title: 'CFRP 복합재 적층 각도에 따른 저속 충격 손상 및 잔류 강도 특성',
    summary:
      '탄소섬유 강화 플라스틱(CFRP)의 적층 배열([0/45/-45/90]s 등)에 따른 드롭 웨이트 충격 시험 후 초음파 C-scan으로 박리 면적을 정량화했습니다.',
    tags: ['고체역학', '복합재료', '실험'],
    year: '2024',
    authors: '이서연, 최민수',
    linkType: 'DOI',
    linkUrl: 'https://doi.org/10.1016/j.compstruct.2024.118012',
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
  {
    id: 'idea-3',
    title: '로봇 매니퓰레이터 충돌 회피 데모 시연 블로그 글',
    body: '실제 실험실 환경에서 촬영한 GIF와 함께 MPC 제어기 수식을 비전공자도 이해하기 쉽게 풀어서 설명하는 기술 블로그 포스트입니다.',
    category: '기술 블로그',
    status: '발행 완료',
    updatedAt: '2026-12-10',
  },
];
