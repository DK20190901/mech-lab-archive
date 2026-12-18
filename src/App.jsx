import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Key,
  Lightbulb,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db, googleProvider } from './firebase';
import {
  INITIAL_IDEAS,
  INITIAL_MEETINGS,
  INITIAL_PAPERS,
  INITIAL_PROJECTS,
  INITIAL_TASKS,
} from './data/sampleData';
import {
  generateContentDraft,
  getStoredGeminiKey,
  removeStoredGeminiKey,
  saveStoredGeminiKey,
} from './utils/gemini';

const PAPER_STATUSES = [
  '초고 작성',
  '내부 검토',
  '투고 완료',
  '수정 중',
  '게재 확정',
];

const PAPER_STATUS_STYLES = {
  '초고 작성': 'bg-slate-100 text-slate-700',
  '내부 검토': 'bg-amber-50 text-amber-700',
  '투고 완료': 'bg-blue-50 text-blue-700',
  '수정 중': 'bg-purple-50 text-purple-700',
  '게재 확정': 'bg-emerald-50 text-emerald-700',
};

const TASK_STATUSES = ['대기', '진행 중', '완료'];
const PRIORITY_STYLES = {
  높음: 'bg-red-50 text-red-700 border-red-200',
  보통: 'bg-amber-50 text-amber-700 border-amber-200',
  낮음: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('archive');

  // 인증 및 권한 상태 (RBAC: admin / researcher / visitor)
  const [user, setUser] = useState(null);
  const [labMembers, setLabMembers] = useState([]);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState('');

  // 관리자 전용 Gemini API 키 설정 모달 (localStorage 전용)
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState(() =>
    getStoredGeminiKey()
  );
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [hasStoredKey, setHasStoredKey] = useState(() =>
    Boolean(getStoredGeminiKey())
  );

  const isAdmin = user?.email === ADMIN_EMAIL;
  const isResearcher =
    isAdmin ||
    (user?.email && labMembers.some((m) => m.email === user.email));

  // Firestore 데이터 상태
  const [fsPapers, setFsPapers] = useState([]);
  const [papersLoaded, setPapersLoaded] = useState(false);
  const [fsProjects, setFsProjects] = useState([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [fsTasks, setFsTasks] = useState([]);
  const [tasksLoaded, setTasksLoaded] = useState(false);
  const [fsMeetings, setFsMeetings] = useState([]);
  const [meetingsLoaded, setMeetingsLoaded] = useState(false);
  const [fsIdeas, setFsIdeas] = useState([]);
  const [ideasLoaded, setIdeasLoaded] = useState(false);

  // 콘텐츠 초고 및 아이디어 상태 & AI 생성
  const [isIdeaFormOpen, setIsIdeaFormOpen] = useState(false);
  const [editingIdeaId, setEditingIdeaId] = useState(null);
  const [ideaForm, setIdeaForm] = useState({
    title: '',
    body: '',
    category: '연구 홍보',
    status: '초고 작성',
  });
  const [aiTopic, setAiTopic] = useState('');
  const [aiSelectedPaperId, setAiSelectedPaperId] = useState('');
  const [aiDraftLoading, setAiDraftLoading] = useState(false);
  const [aiDraftError, setAiDraftError] = useState('');

  // 연구 아카이브 필터 & 폼
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('전체');
  const [isPaperFormOpen, setIsPaperFormOpen] = useState(false);
  const [editingPaperId, setEditingPaperId] = useState(null);
  const [paperForm, setPaperForm] = useState({
    title: '',
    summary: '',
    tagsText: '',
    authors: '',
    year: new Date().getFullYear().toString(),
    paperStatus: '초고 작성',
    linkType: 'DOI',
    linkUrl: '',
  });

  // 연구과제 폼
  const [isProjectFormOpen, setIsProjectFormOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [projectForm, setProjectForm] = useState({
    title: '',
    period: '',
    lead: '',
    progress: 30,
    status: '진행 중',
    description: '',
  });

  // 연구원별 업무 폼
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    assignee: '',
    project: '',
    priority: '보통',
    dueDate: '',
    status: '대기',
  });

  // 미팅 기록 폼 & AI 분석 상태
  const [isMeetingFormOpen, setIsMeetingFormOpen] = useState(false);
  const [editingMeetingId, setEditingMeetingId] = useState(null);
  const [meetingForm, setMeetingForm] = useState({
    title: '',
    date: new Date().toISOString().slice(0, 10),
    attendees: '',
    notes: '',
  });
  const [aiLoadingId, setAiLoadingId] = useState(null);
  const [aiResults, setAiResults] = useState({});

  // Firebase Auth 구독
  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => setUser(currentUser));
  }, []);

  // Firestore 실시간 구독들
  useEffect(() => {
    const unsubMembers = onSnapshot(
      collection(db, 'lab_members'),
      (snap) => {
        setLabMembers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {}
    );
    const unsubPapers = onSnapshot(
      query(collection(db, 'papers'), orderBy('createdAt', 'desc')),
      (snap) => {
        setFsPapers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setPapersLoaded(true);
      },
      () => setPapersLoaded(true)
    );
    const unsubProjects = onSnapshot(
      query(collection(db, 'projects'), orderBy('createdAt', 'desc')),
      (snap) => {
        setFsProjects(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setProjectsLoaded(true);
      },
      () => setProjectsLoaded(true)
    );
    const unsubTasks = onSnapshot(
      query(collection(db, 'tasks'), orderBy('createdAt', 'desc')),
      (snap) => {
        setFsTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setTasksLoaded(true);
      },
      () => setTasksLoaded(true)
    );
    const unsubMeetings = onSnapshot(
      query(collection(db, 'meetings'), orderBy('createdAt', 'desc')),
      (snap) => {
        setFsMeetings(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setMeetingsLoaded(true);
      },
      () => setMeetingsLoaded(true)
    );
    const unsubIdeas = onSnapshot(
      query(collection(db, 'ideas'), orderBy('createdAt', 'desc')),
      (snap) => {
        setFsIdeas(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setIdeasLoaded(true);
      },
      () => setIdeasLoaded(true)
    );
    return () => {
      unsubMembers();
      unsubPapers();
      unsubProjects();
      unsubTasks();
      unsubMeetings();
      unsubIdeas();
    };
  }, []);

  // 샘플 데이터 폴백
  const papers =
    papersLoaded && fsPapers.length > 0 ? fsPapers : INITIAL_PAPERS;
  const isSamplePapers = papersLoaded && fsPapers.length === 0;

  const projects =
    projectsLoaded && fsProjects.length > 0 ? fsProjects : INITIAL_PROJECTS;
  const isSampleProjects = projectsLoaded && fsProjects.length === 0;

  const tasks = tasksLoaded && fsTasks.length > 0 ? fsTasks : INITIAL_TASKS;
  const isSampleTasks = tasksLoaded && fsTasks.length === 0;

  const meetings =
    meetingsLoaded && fsMeetings.length > 0 ? fsMeetings : INITIAL_MEETINGS;
  const isSampleMeetings = meetingsLoaded && fsMeetings.length === 0;

  const ideas = ideasLoaded && fsIdeas.length > 0 ? fsIdeas : INITIAL_IDEAS;
  const isSampleIdeas = ideasLoaded && fsIdeas.length === 0;

  // 관리자 전용 Gemini API 키 저장/삭제 (localStorage 전용)
  const handleSaveGeminiKey = (e) => {
    e.preventDefault();
    if (!geminiKeyInput.trim()) return;
    saveStoredGeminiKey(geminiKeyInput);
    setHasStoredKey(true);
    setIsKeyModalOpen(false);
  };

  const handleDeleteGeminiKey = () => {
    removeStoredGeminiKey();
    setGeminiKeyInput('');
    setHasStoredKey(false);
  };

  // AI 초고 생성 (gemini-3.5-flash-lite)
  const handleGenerateAiDraft = async () => {
    setAiDraftError('');
    const selectedPaper = papers.find((p) => p.id === aiSelectedPaperId);
    if (!selectedPaper && !aiTopic.trim()) {
      setAiDraftError(
        '연구 주제를 직접 입력하거나 참고할 연구 자료를 선택해 주세요.'
      );
      return;
    }

    setAiDraftLoading(true);
    try {
      const result = await generateContentDraft({
        topic: aiTopic.trim(),
        paper: selectedPaper || null,
      });
      setEditingIdeaId(null);
      setIdeaForm({
        title: result.title,
        category: result.category,
        status: '초고 작성',
        body: result.body,
      });
      setIsIdeaFormOpen(true);
    } catch (err) {
      setAiDraftError(err.message);
    } finally {
      setAiDraftLoading(false);
    }
  };

  // 콘텐츠 초고/아이디어 Firestore 저장
  const handleSaveIdea = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const today = new Date().toISOString().slice(0, 10);
    const payload = {
      title: ideaForm.title.trim(),
      body: ideaForm.body.trim(),
      category: ideaForm.category,
      status: ideaForm.status,
      updatedAt: today,
    };
    try {
      if (editingIdeaId && !isSampleIdeas) {
        await updateDoc(doc(db, 'ideas', editingIdeaId), payload);
      } else {
        await addDoc(collection(db, 'ideas'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setIsIdeaFormOpen(false);
      setEditingIdeaId(null);
    } catch (err) {
      alert(`저장 실패: ${err.message}`);
    }
  };

  // 로그인 / 로그아웃
  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      alert(`로그인 오류: ${err.message}`);
    }
  };
  const handleLogout = async () => signOut(auth);

  // 연구원 권한 추가/삭제 (관리자 전용)
  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!isAdmin || !newMemberEmail.trim()) return;
    try {
      await addDoc(collection(db, 'lab_members'), {
        email: newMemberEmail.trim().toLowerCase(),
        addedAt: serverTimestamp(),
      });
      setNewMemberEmail('');
    } catch (err) {
      alert(`연구원 추가 실패: ${err.message}`);
    }
  };
  const handleRemoveMember = async (id) => {
    if (!isAdmin) return;
    await deleteDoc(doc(db, 'lab_members', id));
  };

  // 연구 아카이브 필터링
  const allTags = useMemo(() => {
    const s = new Set();
    papers.forEach((p) => (p.tags || []).forEach((t) => s.add(t)));
    return ['전체', ...Array.from(s)];
  }, [papers]);

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return papers.filter((p) => {
      const tags = p.tags || [];
      const okTag = selectedTag === '전체' || tags.includes(selectedTag);
      const okQuery =
        !q ||
        (p.title || '').toLowerCase().includes(q) ||
        (p.summary || '').toLowerCase().includes(q) ||
        (p.authors || '').toLowerCase().includes(q) ||
        tags.some((t) => t.toLowerCase().includes(q));
      return okTag && okQuery;
    });
  }, [papers, searchQuery, selectedTag]);

  // 논문 저장/삭제
  const handleSavePaper = async (e) => {
    e.preventDefault();
    if (!isResearcher) return;
    const payload = {
      title: paperForm.title.trim(),
      summary: paperForm.summary.trim(),
      tags: paperForm.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      authors: paperForm.authors.trim(),
      year: paperForm.year.trim(),
      paperStatus: paperForm.paperStatus,
      linkType: paperForm.linkType,
      linkUrl: paperForm.linkUrl.trim() || 'https://drive.google.com/',
    };
    try {
      if (editingPaperId && !isSamplePapers) {
        await updateDoc(doc(db, 'papers', editingPaperId), payload);
      } else {
        await addDoc(collection(db, 'papers'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setIsPaperFormOpen(false);
      setEditingPaperId(null);
    } catch (err) {
      alert(`저장 실패: ${err.message}`);
    }
  };

  // 연구과제 저장/삭제
  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!isResearcher) return;
    const payload = {
      ...projectForm,
      progress: Number(projectForm.progress),
    };
    try {
      if (editingProjectId && !isSampleProjects) {
        await updateDoc(doc(db, 'projects', editingProjectId), payload);
      } else {
        await addDoc(collection(db, 'projects'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setIsProjectFormOpen(false);
      setEditingProjectId(null);
    } catch (err) {
      alert(`저장 실패: ${err.message}`);
    }
  };

  // 연구원 업무 저장/상태변경/삭제
  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!isResearcher) return;
    try {
      if (editingTaskId && !isSampleTasks) {
        await updateDoc(doc(db, 'tasks', editingTaskId), taskForm);
      } else {
        await addDoc(collection(db, 'tasks'), {
          ...taskForm,
          createdAt: serverTimestamp(),
        });
      }
      setIsTaskFormOpen(false);
      setEditingTaskId(null);
    } catch (err) {
      alert(`저장 실패: ${err.message}`);
    }
  };

  const handleToggleTaskStatus = async (task) => {
    if (!isResearcher || isSampleTasks) return;
    const nextIdx = (TASK_STATUSES.indexOf(task.status) + 1) % TASK_STATUSES.length;
    await updateDoc(doc(db, 'tasks', task.id), {
      status: TASK_STATUSES[nextIdx],
    });
  };

  // 미팅 기록 저장
  const handleSaveMeeting = async (e) => {
    e.preventDefault();
    if (!isResearcher) return;
    try {
      if (editingMeetingId && !isSampleMeetings) {
        await updateDoc(doc(db, 'meetings', editingMeetingId), meetingForm);
      } else {
        await addDoc(collection(db, 'meetings'), {
          ...meetingForm,
          createdAt: serverTimestamp(),
        });
      }
      setIsMeetingFormOpen(false);
      setEditingMeetingId(null);
    } catch (err) {
      alert(`저장 실패: ${err.message}`);
    }
  };

  // AI 미팅 분석 호출 (Vercel Serverless Function)
  const handleAnalyzeMeeting = async (meeting) => {
    setAiLoadingId(meeting.id);
    try {
      const res = await fetch('/api/analyze-meeting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: meeting.title,
          attendees: meeting.attendees,
          notes: meeting.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'AI 분석 중 오류가 발생했습니다.');
        return;
      }
      setAiResults((prev) => ({ ...prev, [meeting.id]: data }));
    } catch (err) {
      alert(`네트워크 오류: ${err.message}`);
    } finally {
      setAiLoadingId(null);
    }
  };

  // AI가 추출한 후속 업무를 Firestore tasks에 바로 추가
  const handleAddAiTask = async (item, meetingTitle) => {
    if (!isResearcher) return;
    try {
      await addDoc(collection(db, 'tasks'), {
        title: item.title,
        assignee: item.assignee || '미정',
        project: meetingTitle,
        priority: item.priority || '보통',
        dueDate: '',
        status: '대기',
        createdAt: serverTimestamp(),
      });
      alert(`"${item.title}" 업무가 [연구원별 업무] 탭에 추가되었습니다!`);
    } catch (err) {
      alert(`업무 추가 실패: ${err.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 상단 헤더 */}
      <header className="border-b border-[#1b3a5c] bg-[#0f2942] text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wider text-teal-300 uppercase">
                <span>NEEDs Lab · 경상국립대학교</span>
                <span className="text-slate-400">|</span>
                <a
                  href="https://needs.gnu.ac.kr/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-slate-200 underline-offset-4 hover:text-teal-300 hover:underline"
                >
                  연구실 홈페이지
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
                차세대 에너지 환경 기계 연구실 · 통합 연구 허브
              </h1>
              <p className="mt-0.5 text-xs text-slate-300">
                Next-generation Energy and Environmental Devices Laboratory
              </p>
            </div>

            {/* 로그인 & 권한 관리 */}
            <div className="flex flex-wrap items-center gap-2.5">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setGeminiKeyInput(getStoredGeminiKey());
                      setIsKeyModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/30"
                  >
                    <Key className="h-3.5 w-3.5" />
                    Gemini API 키 설정
                    {hasStoredKey && (
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMemberModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-400/40 bg-teal-500/20 px-3 py-1.5 text-xs font-medium text-teal-200 transition hover:bg-teal-500/30"
                  >
                    <Users className="h-3.5 w-3.5" />
                    연구원 권한 관리 ({labMembers.length})
                  </button>
                </>
              )}

              {user ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-100">
                    {isResearcher && (
                      <ShieldCheck className="h-4 w-4 text-teal-300" />
                    )}
                    <span>{user.email}</span>
                    <span className="rounded bg-teal-500/20 px-1.5 py-0.5 text-[10px] font-bold text-teal-200">
                      {isAdmin
                        ? '관리자'
                        : isResearcher
                          ? '연구원'
                          : '방문자'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    로그아웃
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleLogin}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-500"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Google 로그인
                </button>
              )}
            </div>
          </div>

          {/* 4개 통합 탭 */}
          <nav className="flex flex-wrap gap-1 rounded-xl bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('archive')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'archive'
                  ? 'bg-white text-[#0f2942] shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              논문 &amp; 연구자료 ({papers.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('projects')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'projects'
                  ? 'bg-white text-[#0f2942] shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <FolderKanban className="h-4 w-4" />
              연구과제 ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tasks')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'tasks'
                  ? 'bg-white text-[#0f2942] shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              연구원별 업무 ({tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('meetings')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'meetings'
                  ? 'bg-white text-[#0f2942] shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <Calendar className="h-4 w-4" />
              미팅 기록 &amp; AI 분석 ({meetings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ideas')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                activeTab === 'ideas'
                  ? 'bg-white text-[#0f2942] shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <Lightbulb className="h-4 w-4" />
              콘텐츠 초고 &amp; 아이디어 ({ideas.length})
            </button>
          </nav>
        </div>
      </header>

      {/* 관리자 전용: Gemini API 키 설정 모달 (localStorage 전용) */}
      {isAdmin && isKeyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Key className="h-5 w-5 text-amber-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Gemini API 키 설정
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsKeyModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
              입력하신 API 키는 <strong>현재 브라우저(localStorage)</strong>에만
              안전하게 저장되며, 소스코드나 GitHub에는 절대 올라가지 않습니다.
            </p>
            <form onSubmit={handleSaveGeminiKey} className="mt-4 space-y-4">
              <div className="relative">
                <input
                  type={showGeminiKey ? 'text' : 'password'}
                  required
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIzaSy... 형태의 Gemini API 키 입력"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pr-10 pl-3.5 text-sm focus:border-teal-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  title={showGeminiKey ? '숨기기' : '보기'}
                >
                  {showGeminiKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between">
                {hasStoredKey ? (
                  <button
                    type="button"
                    onClick={handleDeleteGeminiKey}
                    className="text-xs font-medium text-red-600 hover:underline"
                  >
                    저장된 키 삭제
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsKeyModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0f2942] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    브라우저에 저장
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 관리자 전용: 연구원 권한 관리 모달 */}
      {isAdmin && isMemberModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                연구원 접근 권한 관리
              </h2>
              <button
                type="button"
                onClick={() => setIsMemberModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              등록된 Google 이메일을 가진 연구원은 미공개 과제, 업무, 미팅
              기록을 열람하고 작성할 수 있습니다.
            </p>
            <form onSubmit={handleAddMember} className="mt-4 flex gap-2">
              <input
                type="email"
                required
                value={newMemberEmail}
                onChange={(e) => setNewMemberEmail(e.target.value)}
                placeholder="연구원 구글 이메일 입력"
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#0f2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <UserPlus className="h-4 w-4" />
                추가
              </button>
            </form>
            <ul className="mt-4 max-h-48 space-y-2 overflow-y-auto">
              {labMembers.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-700">{m.email}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(m.id)}
                    className="text-red-500 hover:text-red-700"
                  >
                    삭제
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 메인 콘텐츠 */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* 1. 논문 & 연구자료 탭 (공개) */}
        {activeTab === 'archive' && (
          <section className="space-y-6">
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="논문 제목, 요약, 저자, 키워드로 검색하세요..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:border-teal-500 focus:bg-white focus:outline-none"
                  />
                </div>
                {isResearcher && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPaperId(null);
                      setPaperForm({
                        title: '',
                        summary: '',
                        tagsText: '',
                        authors: '',
                        year: new Date().getFullYear().toString(),
                        paperStatus: '초고 작성',
                        linkType: 'DOI',
                        linkUrl: '',
                      });
                      setIsPaperFormOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f2942] px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    <Plus className="h-4 w-4" />새 논문/자료 등록
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      selectedTag === tag
                        ? 'bg-[#0f2942] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>

            {isResearcher && isPaperFormOpen && (
              <form
                onSubmit={handleSavePaper}
                className="rounded-2xl border border-teal-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold">
                    {editingPaperId ? '논문/자료 수정' : '새 논문/자료 등록'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsPaperFormOpen(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="mt-4 space-y-4">
                  <input
                    type="text"
                    required
                    placeholder="논문/연구 제목"
                    value={paperForm.title}
                    onChange={(e) =>
                      setPaperForm({ ...paperForm, title: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                  <div className="grid gap-3 sm:grid-cols-4">
                    <input
                      type="text"
                      placeholder="저자 (예: 김도현, 이서연)"
                      value={paperForm.authors}
                      onChange={(e) =>
                        setPaperForm({ ...paperForm, authors: e.target.value })
                      }
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="연도"
                      value={paperForm.year}
                      onChange={(e) =>
                        setPaperForm({ ...paperForm, year: e.target.value })
                      }
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <select
                      value={paperForm.paperStatus}
                      onChange={(e) =>
                        setPaperForm({
                          ...paperForm,
                          paperStatus: e.target.value,
                        })
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {PAPER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="태그 (쉼표 구분)"
                      value={paperForm.tagsText}
                      onChange={(e) =>
                        setPaperForm({ ...paperForm, tagsText: e.target.value })
                      }
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <select
                      value={paperForm.linkType}
                      onChange={(e) =>
                        setPaperForm({ ...paperForm, linkType: e.target.value })
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="DOI">DOI</option>
                      <option value="Google Drive">Google Drive</option>
                      <option value="Overleaf">Overleaf</option>
                    </select>
                    <input
                      type="url"
                      placeholder="외부 링크 URL (https://...)"
                      value={paperForm.linkUrl}
                      onChange={(e) =>
                        setPaperForm({ ...paperForm, linkUrl: e.target.value })
                      }
                      className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <textarea
                    required
                    rows={3}
                    placeholder="연구 요약"
                    value={paperForm.summary}
                    onChange={(e) =>
                      setPaperForm({ ...paperForm, summary: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0f2942] px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    Firestore에 저장
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              {filteredPapers.map((paper) => (
                <article
                  key={paper.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{paper.authors}</span>
                      <div className="flex items-center gap-1.5">
                        {paper.paperStatus && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-medium ${
                              PAPER_STATUS_STYLES[paper.paperStatus] ||
                              'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {paper.paperStatus}
                          </span>
                        )}
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {paper.year}
                        </span>
                        {isResearcher && !isSamplePapers && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPaperId(paper.id);
                                setPaperForm({
                                  title: paper.title || '',
                                  summary: paper.summary || '',
                                  tagsText: (paper.tags || []).join(', '),
                                  authors: paper.authors || '',
                                  year: paper.year || '',
                                  paperStatus: paper.paperStatus || '초고 작성',
                                  linkType: paper.linkType || 'DOI',
                                  linkUrl: paper.linkUrl || '',
                                });
                                setIsPaperFormOpen(true);
                              }}
                              className="p-1 text-slate-400 hover:text-teal-600"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                deleteDoc(doc(db, 'papers', paper.id))
                              }
                              className="p-1 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900">
                      {paper.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {paper.summary}
                    </p>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(paper.tags || []).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <a
                      href={paper.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f2942] px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
                    >
                      {paper.linkType || '링크'} 열기
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* 비공개 탭 접근 제한 안내 */}
        {activeTab !== 'archive' && activeTab !== 'ideas' && !isResearcher && (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <Lock className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">
              연구실 구성원 전용 공간입니다
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              미공개 연구과제, 연구원별 업무, 미팅 기록은 등록된 연구원 또는
              관리자 계정으로 Google 로그인 후 열람할 수 있습니다.
            </p>
            {!user && (
              <button
                type="button"
                onClick={handleLogin}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0f2942] px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <LogIn className="h-4 w-4" />
                Google 로그인하기
              </button>
            )}
          </div>
        )}

        {/* 2. 연구과제 탭 */}
        {activeTab === 'projects' && isResearcher && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-600">
                진행 중인 국가/산학 연구과제별 진행률과 담당자를 관리합니다.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingProjectId(null);
                  setProjectForm({
                    title: '',
                    period: '',
                    lead: '',
                    progress: 30,
                    status: '진행 중',
                    description: '',
                  });
                  setIsProjectFormOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f2942] px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />새 연구과제 등록
              </button>
            </div>

            {isProjectFormOpen && (
              <form
                onSubmit={handleSaveProject}
                className="rounded-2xl border border-teal-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex justify-between">
                  <h2 className="font-bold">연구과제 정보 입력</h2>
                  <button
                    type="button"
                    onClick={() => setIsProjectFormOpen(false)}
                  >
                    <X className="h-5 w-5 text-slate-400" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="과제명"
                  value={projectForm.title}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
                <div className="grid gap-3 sm:grid-cols-4">
                  <input
                    type="text"
                    placeholder="연구기간 (예: 2025.03~2027.02)"
                    value={projectForm.period}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, period: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="담당 연구원"
                    value={projectForm.lead}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, lead: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="진행률(%)"
                    value={projectForm.progress}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        progress: e.target.value,
                      })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <select
                    value={projectForm.status}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, status: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="기획 중">기획 중</option>
                    <option value="진행 중">진행 중</option>
                    <option value="완료">완료</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  placeholder="과제 핵심 목표"
                  value={projectForm.description}
                  onChange={(e) =>
                    setProjectForm({
                      ...projectForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0f2942] px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    저장하기
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {projects.map((proj) => (
                <article
                  key={proj.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{proj.period}</span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-semibold text-teal-700">
                        {proj.status}
                      </span>
                      {!isSampleProjects && (
                        <button
                          type="button"
                          onClick={() =>
                            deleteDoc(doc(db, 'projects', proj.id))
                          }
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">
                    {proj.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {proj.description}
                  </p>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span>담당: {proj.lead}</span>
                      <span>진행률 {proj.progress}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all"
                        style={{ width: `${proj.progress}%` }}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* 3. 연구원별 업무 탭 */}
        {activeTab === 'tasks' && isResearcher && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-600">
                상태 배지를 클릭하면 [대기 → 진행 중 → 완료]로 바로 전환됩니다.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingTaskId(null);
                  setTaskForm({
                    title: '',
                    assignee: '',
                    project: '',
                    priority: '보통',
                    dueDate: '',
                    status: '대기',
                  });
                  setIsTaskFormOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f2942] px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />새 업무 추가
              </button>
            </div>

            {isTaskFormOpen && (
              <form
                onSubmit={handleSaveTask}
                className="rounded-2xl border border-teal-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex justify-between">
                  <h2 className="font-bold">연구원 업무 등록</h2>
                  <button
                    type="button"
                    onClick={() => setIsTaskFormOpen(false)}
                  >
                    <X className="h-5 w-5 text-slate-400" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="할 일 내용"
                  value={taskForm.title}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
                <div className="grid gap-3 sm:grid-cols-4">
                  <input
                    type="text"
                    placeholder="담당자"
                    value={taskForm.assignee}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, assignee: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="연결 과제"
                    value={taskForm.project}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, project: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <select
                    value={taskForm.priority}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, priority: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="높음">높음</option>
                    <option value="보통">보통</option>
                    <option value="낮음">낮음</option>
                  </select>
                  <input
                    type="date"
                    value={taskForm.dueDate}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, dueDate: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0f2942] px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    저장하기
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          PRIORITY_STYLES[task.priority] ||
                          PRIORITY_STYLES['보통']
                        }`}
                      >
                        {task.priority}
                      </span>
                      <span className="text-xs font-semibold text-[#0f2942]">
                        {task.assignee}
                      </span>
                      {task.project && (
                        <span className="text-xs text-slate-400">
                          · {task.project}
                        </span>
                      )}
                      {task.dueDate && (
                        <span className="text-xs text-slate-400">
                          · 마감 {task.dueDate}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {task.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleTaskStatus(task)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                        task.status === '완료'
                          ? 'bg-emerald-100 text-emerald-700'
                          : task.status === '진행 중'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {task.status}
                    </button>
                    {!isSampleTasks && (
                      <button
                        type="button"
                        onClick={() => deleteDoc(doc(db, 'tasks', task.id))}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. 미팅 기록 & AI 분석 탭 */}
        {activeTab === 'meetings' && isResearcher && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-600">
                미팅 기록을 작성하고 AI 버튼으로 핵심 요약 및 후속 연구 업무를
                자동 도출하세요.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingMeetingId(null);
                  setMeetingForm({
                    title: '',
                    date: new Date().toISOString().slice(0, 10),
                    attendees: '',
                    notes: '',
                  });
                  setIsMeetingFormOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f2942] px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />새 미팅 기록 작성
              </button>
            </div>

            {isMeetingFormOpen && (
              <form
                onSubmit={handleSaveMeeting}
                className="rounded-2xl border border-teal-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex justify-between">
                  <h2 className="font-bold">미팅 기록 작성</h2>
                  <button
                    type="button"
                    onClick={() => setIsMeetingFormOpen(false)}
                  >
                    <X className="h-5 w-5 text-slate-400" />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="미팅 제목"
                    value={meetingForm.title}
                    onChange={(e) =>
                      setMeetingForm({ ...meetingForm, title: e.target.value })
                    }
                    className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                  <input
                    type="date"
                    value={meetingForm.date}
                    onChange={(e) =>
                      setMeetingForm({ ...meetingForm, date: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  type="text"
                  placeholder="참석자 (예: 김덕종 교수님, 김도현, 이서연)"
                  value={meetingForm.attendees}
                  onChange={(e) =>
                    setMeetingForm({
                      ...meetingForm,
                      attendees: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
                <textarea
                  required
                  rows={4}
                  placeholder="논의 내용, 실험 결과, 결정 사항을 자유롭게 적어주세요..."
                  value={meetingForm.notes}
                  onChange={(e) =>
                    setMeetingForm({ ...meetingForm, notes: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0f2942] px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    저장하기
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-4">
              {meetings.map((meeting) => {
                const aiResult = aiResults[meeting.id];
                return (
                  <article
                    key={meeting.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-medium text-teal-700">
                          {meeting.date} · {meeting.attendees}
                        </span>
                        <h3 className="mt-1 text-lg font-bold text-slate-900">
                          {meeting.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={aiLoadingId === meeting.id}
                          onClick={() => handleAnalyzeMeeting(meeting)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {aiLoadingId === meeting.id
                            ? 'AI 분석 중...'
                            : 'AI로 미팅 분석 & 후속 업무 도출'}
                        </button>
                        {!isSampleMeetings && (
                          <button
                            type="button"
                            onClick={() =>
                              deleteDoc(doc(db, 'meetings', meeting.id))
                            }
                            className="p-1.5 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                      {meeting.notes}
                    </p>

                    {/* AI 분석 결과 패널 */}
                    {aiResult && (
                      <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50/60 p-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
                          <Sparkles className="h-4 w-4" />
                          AI 미팅 요약 및 후속 업무 제안
                        </div>
                        <p className="mt-2 text-sm text-slate-700">
                          {aiResult.summary}
                        </p>
                        {aiResult.actionItems?.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {aiResult.actionItems.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-xs"
                              >
                                <div>
                                  <span className="font-semibold text-slate-900">
                                    {item.title}
                                  </span>
                                  <span className="ml-2 text-slate-500">
                                    (담당: {item.assignee} · 우선순위:{' '}
                                    {item.priority})
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAddAiTask(item, meeting.title)
                                  }
                                  className="rounded-lg bg-[#0f2942] px-2.5 py-1 font-semibold text-white hover:bg-teal-700"
                                >
                                  + 업무에 추가
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
        {/* 5. 콘텐츠 초고 & 아이디어 탭 (공개 열람 + 관리자 전용 AI 생성/저장) */}
        {activeTab === 'ideas' && (
          <section className="space-y-6">
            {/* 관리자 전용: Gemini 3.5 Flash Lite AI 초고 생성 패널 */}
            {isAdmin && (
              <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/80 to-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-teal-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      AI 콘텐츠 초고 생성기 (gemini-3.5-flash-lite)
                    </h2>
                  </div>
                  {!hasStoredKey && (
                    <button
                      type="button"
                      onClick={() => setIsKeyModalOpen(true)}
                      className="text-xs font-semibold text-amber-700 underline"
                    >
                      먼저 상단에서 Gemini API 키를 설정해 주세요
                    </button>
                  )}
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      1) 기존 연구 자료 선택 (선택 사항)
                    </label>
                    <select
                      value={aiSelectedPaperId}
                      onChange={(e) => setAiSelectedPaperId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
                    >
                      <option value="">-- 직접 주제 입력하기 --</option>
                      {papers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      2) 또는 연구 주제 직접 입력
                    </label>
                    <input
                      type="text"
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      disabled={Boolean(aiSelectedPaperId)}
                      placeholder="예: 전기차 배터리 액체 냉각 채널 연구 홍보 카드뉴스"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm disabled:bg-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>

                {aiDraftError && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                    {aiDraftError}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={aiDraftLoading}
                    onClick={handleGenerateAiDraft}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {aiDraftLoading
                      ? 'AI가 초고를 작성하고 있습니다...'
                      : 'AI로 초고 생성하기'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingIdeaId(null);
                      setIdeaForm({
                        title: '',
                        body: '',
                        category: '연구 홍보',
                        status: '아이디어',
                      });
                      setIsIdeaFormOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-4 w-4" />
                    직접 작성하기
                  </button>
                </div>
              </div>
            )}

            {/* 관리자 전용: 초고 확인/수정 및 Firestore 저장 폼 */}
            {isAdmin && isIdeaFormOpen && (
              <form
                onSubmit={handleSaveIdea}
                className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900">
                    {editingIdeaId
                      ? '콘텐츠 초고 수정'
                      : '생성된 초고 확인 및 Firestore 저장'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsIdeaFormOpen(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="제목"
                  value={ideaForm.title}
                  onChange={(e) =>
                    setIdeaForm({ ...ideaForm, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={ideaForm.category}
                    onChange={(e) =>
                      setIdeaForm({ ...ideaForm, category: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="교육 콘텐츠">교육 콘텐츠</option>
                    <option value="연구 홍보">연구 홍보</option>
                    <option value="기술 블로그">기술 블로그</option>
                    <option value="논문/세미나">논문/세미나</option>
                  </select>
                  <select
                    value={ideaForm.status}
                    onChange={(e) =>
                      setIdeaForm({ ...ideaForm, status: e.target.value })
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="아이디어">아이디어</option>
                    <option value="초고 작성">초고 작성</option>
                    <option value="검토 중">검토 중</option>
                    <option value="발행 완료">발행 완료</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={5}
                  placeholder="본문 내용"
                  value={ideaForm.body}
                  onChange={(e) =>
                    setIdeaForm({ ...ideaForm, body: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsIdeaFormOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0f2942] px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    Firestore에 저장
                  </button>
                </div>
              </form>
            )}

            {/* 콘텐츠 초고 & 아이디어 목록 */}
            <div className="grid gap-4">
              {ideas.map((idea) => (
                <article
                  key={idea.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">
                        {idea.category}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {idea.status}
                      </span>
                      <span className="text-xs text-slate-400">
                        수정일: {idea.updatedAt}
                      </span>
                    </div>
                    {isAdmin && !isSampleIdeas && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIdeaId(idea.id);
                            setIdeaForm({
                              title: idea.title,
                              body: idea.body,
                              category: idea.category,
                              status: idea.status,
                            });
                            setIsIdeaFormOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-teal-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDoc(doc(db, 'ideas', idea.id))}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">
                    {idea.title}
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                    {idea.body}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* 하단 연구실 정보 푸터 */}
      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-medium text-slate-700">
            NEEDs Lab (차세대 에너지 환경 기계 연구실) · 경상국립대학교 403동
            305호
          </p>
          <p>
            문의: dkim@gnu.ac.kr ·{' '}
            <a
              href="https://needs.gnu.ac.kr/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0f2942] underline-offset-2 hover:underline"
            >
              needs.gnu.ac.kr
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
