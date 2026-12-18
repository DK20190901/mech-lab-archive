import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Lightbulb,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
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
import { INITIAL_IDEAS, INITIAL_PAPERS } from './data/sampleData';

const CATEGORIES = ['교육 콘텐츠', '연구 홍보', '기술 블로그', '논문/세미나'];
const STATUSES = ['아이디어', '초고 작성', '검토 중', '발행 완료'];

const STATUS_BADGE_STYLES = {
  아이디어: 'bg-slate-100 text-slate-700 border-slate-200',
  '초고 작성': 'bg-amber-50 text-amber-700 border-amber-200',
  '검토 중': 'bg-blue-50 text-blue-700 border-blue-200',
  '발행 완료': 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const EMPTY_IDEA_FORM = {
  title: '',
  body: '',
  category: '교육 콘텐츠',
  status: '아이디어',
};

const EMPTY_PAPER_FORM = {
  title: '',
  summary: '',
  tagsText: '',
  authors: '',
  year: new Date().getFullYear().toString(),
  linkType: 'DOI',
  linkUrl: '',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('archive');

  // 인증 상태
  const [user, setUser] = useState(null);
  const isAdmin = user?.email === ADMIN_EMAIL;

  // 연구 아카이브 상태
  const [firestorePapers, setFirestorePapers] = useState([]);
  const [papersLoaded, setPapersLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('전체');
  const [isPaperFormOpen, setIsPaperFormOpen] = useState(false);
  const [editingPaperId, setEditingPaperId] = useState(null);
  const [paperForm, setPaperForm] = useState(EMPTY_PAPER_FORM);

  // 콘텐츠 아이디어/초고 상태
  const [firestoreIdeas, setFirestoreIdeas] = useState([]);
  const [ideasLoaded, setIdeasLoaded] = useState(false);
  const [isIdeaFormOpen, setIsIdeaFormOpen] = useState(false);
  const [editingIdeaId, setEditingIdeaId] = useState(null);
  const [ideaForm, setIdeaForm] = useState(EMPTY_IDEA_FORM);

  // Firebase Auth 구독
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // Firestore 실시간 구독: 연구 아카이브 (papers)
  useEffect(() => {
    const q = query(collection(db, 'papers'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setFirestorePapers(list);
        setPapersLoaded(true);
      },
      () => {
        setPapersLoaded(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Firestore 실시간 구독: 콘텐츠 아이디어 (ideas)
  useEffect(() => {
    const q = query(collection(db, 'ideas'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setFirestoreIdeas(list);
        setIdeasLoaded(true);
      },
      () => {
        setIdeasLoaded(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Firestore에 데이터가 아직 없으면 샘플 데이터를 미리보기로 표시
  const papers =
    papersLoaded && firestorePapers.length > 0
      ? firestorePapers
      : INITIAL_PAPERS;
  const ideas =
    ideasLoaded && firestoreIdeas.length > 0 ? firestoreIdeas : INITIAL_IDEAS;
  const isUsingSamplePapers = papersLoaded && firestorePapers.length === 0;
  const isUsingSampleIdeas = ideasLoaded && firestoreIdeas.length === 0;

  // Google 로그인 / 로그아웃
  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      alert(`로그인 중 오류가 발생했습니다: ${error.message}`);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  // 모든 태그 추출
  const allTags = useMemo(() => {
    const tagSet = new Set();
    papers.forEach((paper) =>
      (paper.tags || []).forEach((tag) => tagSet.add(tag))
    );
    return ['전체', ...Array.from(tagSet)];
  }, [papers]);

  // 검색어 + 태그 필터링된 논문 목록
  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return papers.filter((paper) => {
      const tags = paper.tags || [];
      const matchesTag = selectedTag === '전체' || tags.includes(selectedTag);
      const matchesQuery =
        !q ||
        (paper.title || '').toLowerCase().includes(q) ||
        (paper.summary || '').toLowerCase().includes(q) ||
        (paper.authors || '').toLowerCase().includes(q) ||
        tags.some((t) => t.toLowerCase().includes(q));
      return matchesTag && matchesQuery;
    });
  }, [papers, searchQuery, selectedTag]);

  // 연구 자료 폼 열기/닫기/저장/삭제 (관리자 전용)
  const openCreatePaperForm = () => {
    setEditingPaperId(null);
    setPaperForm(EMPTY_PAPER_FORM);
    setIsPaperFormOpen(true);
  };

  const openEditPaperForm = (paper) => {
    setEditingPaperId(paper.id);
    setPaperForm({
      title: paper.title || '',
      summary: paper.summary || '',
      tagsText: (paper.tags || []).join(', '),
      authors: paper.authors || '',
      year: paper.year || '',
      linkType: paper.linkType || 'DOI',
      linkUrl: paper.linkUrl || '',
    });
    setIsPaperFormOpen(true);
  };

  const closePaperForm = () => {
    setIsPaperFormOpen(false);
    setEditingPaperId(null);
    setPaperForm(EMPTY_PAPER_FORM);
  };

  const handleSavePaper = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!paperForm.title.trim() || !paperForm.summary.trim()) return;

    const tags = paperForm.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      title: paperForm.title.trim(),
      summary: paperForm.summary.trim(),
      tags,
      authors: paperForm.authors.trim(),
      year: paperForm.year.trim(),
      linkType: paperForm.linkType,
      linkUrl: paperForm.linkUrl.trim() || 'https://drive.google.com/',
    };

    try {
      if (editingPaperId && !isUsingSamplePapers) {
        await updateDoc(doc(db, 'papers', editingPaperId), payload);
      } else {
        await addDoc(collection(db, 'papers'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      closePaperForm();
    } catch (error) {
      alert(`저장 실패 (Firestore 보안 규칙을 확인하세요): ${error.message}`);
    }
  };

  const handleDeletePaper = async (id) => {
    if (!isAdmin || isUsingSamplePapers) return;
    try {
      await deleteDoc(doc(db, 'papers', id));
    } catch (error) {
      alert(`삭제 실패: ${error.message}`);
    }
  };

  // 아이디어 폼 열기/닫기/저장/삭제 (관리자 전용)
  const openCreateIdeaForm = () => {
    setEditingIdeaId(null);
    setIdeaForm(EMPTY_IDEA_FORM);
    setIsIdeaFormOpen(true);
  };

  const openEditIdeaForm = (idea) => {
    setEditingIdeaId(idea.id);
    setIdeaForm({
      title: idea.title,
      body: idea.body,
      category: idea.category,
      status: idea.status,
    });
    setIsIdeaFormOpen(true);
  };

  const closeIdeaForm = () => {
    setIsIdeaFormOpen(false);
    setEditingIdeaId(null);
    setIdeaForm(EMPTY_IDEA_FORM);
  };

  const handleSaveIdea = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!ideaForm.title.trim() || !ideaForm.body.trim()) return;

    const today = new Date().toISOString().slice(0, 10);
    const payload = {
      title: ideaForm.title.trim(),
      body: ideaForm.body.trim(),
      category: ideaForm.category,
      status: ideaForm.status,
      updatedAt: today,
    };

    try {
      if (editingIdeaId && !isUsingSampleIdeas) {
        await updateDoc(doc(db, 'ideas', editingIdeaId), payload);
      } else {
        await addDoc(collection(db, 'ideas'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      closeIdeaForm();
    } catch (error) {
      alert(`저장 실패 (Firestore 보안 규칙을 확인하세요): ${error.message}`);
    }
  };

  const handleDeleteIdea = async (id) => {
    if (!isAdmin || isUsingSampleIdeas) return;
    try {
      await deleteDoc(doc(db, 'ideas', id));
    } catch (error) {
      alert(`삭제 실패: ${error.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 상단 헤더 - NEEDs Lab (경상국립대학교 차세대 에너지 환경 기계 연구실) 테마 */}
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
                차세대 에너지 환경 기계 연구실 · 연구 아카이브
              </h1>
              <p className="mt-0.5 text-xs text-slate-300">
                Next-generation Energy and Environmental Devices Laboratory
              </p>
            </div>

            {/* Google 로그인 / 로그아웃 */}
            <div className="flex items-center gap-3">
              {user ? (
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-100 backdrop-blur-sm">
                    {isAdmin && (
                      <ShieldCheck className="h-4 w-4 text-teal-300" />
                    )}
                    <span>{user.email}</span>
                    {isAdmin && (
                      <span className="rounded bg-teal-500/20 px-1.5 py-0.5 text-[10px] font-bold text-teal-200">
                        관리자
                      </span>
                    )}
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

          {/* 탭 전환 버튼 */}
          <nav className="flex w-fit rounded-xl bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('archive')}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                activeTab === 'archive'
                  ? 'bg-white text-[#0f2942] shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              연구 아카이브 ({papers.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ideas')}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                activeTab === 'ideas'
                  ? 'bg-white text-[#0f2942] shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <Lightbulb className="h-4 w-4" />
              콘텐츠 아이디어 ({ideas.length})
            </button>
          </nav>
        </div>
      </header>

      {/* 메인 콘텐츠 */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {activeTab === 'archive' ? (
          <section className="space-y-6">
            {/* 검색 & 태그 필터 + 관리자 추가 버튼 */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="논문 제목, 요약, 저자, 키워드로 검색하세요..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={openCreatePaperForm}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4" />새 연구 자료 등록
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
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>

            {/* 연구 자료 작성/수정 폼 (관리자 전용) */}
            {isAdmin && isPaperFormOpen && (
              <form
                onSubmit={handleSavePaper}
                className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    {editingPaperId ? '연구 자료 수정' : '새 연구 자료 등록'}
                  </h2>
                  <button
                    type="button"
                    onClick={closePaperForm}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      논문/연구 제목
                    </label>
                    <input
                      type="text"
                      required
                      value={paperForm.title}
                      onChange={(e) =>
                        setPaperForm({ ...paperForm, title: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        저자
                      </label>
                      <input
                        type="text"
                        value={paperForm.authors}
                        onChange={(e) =>
                          setPaperForm({
                            ...paperForm,
                            authors: e.target.value,
                          })
                        }
                        placeholder="예: 김도현, 이서연"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        연도
                      </label>
                      <input
                        type="text"
                        value={paperForm.year}
                        onChange={(e) =>
                          setPaperForm({ ...paperForm, year: e.target.value })
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        태그 (쉼표로 구분)
                      </label>
                      <input
                        type="text"
                        value={paperForm.tagsText}
                        onChange={(e) =>
                          setPaperForm({
                            ...paperForm,
                            tagsText: e.target.value,
                          })
                        }
                        placeholder="예: 열유체, CFD, 3D프린팅"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        외부 링크 종류
                      </label>
                      <select
                        value={paperForm.linkType}
                        onChange={(e) =>
                          setPaperForm({
                            ...paperForm,
                            linkType: e.target.value,
                          })
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="DOI">DOI</option>
                        <option value="Google Drive">Google Drive</option>
                        <option value="PDF 링크">PDF 링크</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        외부 파일/논문 URL
                      </label>
                      <input
                        type="url"
                        value={paperForm.linkUrl}
                        onChange={(e) =>
                          setPaperForm({
                            ...paperForm,
                            linkUrl: e.target.value,
                          })
                        }
                        placeholder="https://..."
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      연구 요약
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={paperForm.summary}
                      onChange={(e) =>
                        setPaperForm({ ...paperForm, summary: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closePaperForm}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    {editingPaperId ? '수정 완료' : 'Firestore에 저장'}
                  </button>
                </div>
              </form>
            )}

            {/* 연구 카드 그리드 */}
            {filteredPapers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                검색 조건에 맞는 연구 자료가 없습니다.
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {filteredPapers.map((paper) => (
                  <article
                    key={paper.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>{paper.authors}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                            {paper.year}
                          </span>
                          {isAdmin && !isUsingSamplePapers && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditPaperForm(paper)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                                title="수정"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePaper(paper.id)}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                title="삭제"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <h2 className="mt-2 text-lg font-bold leading-snug text-slate-900">
                        {paper.title}
                      </h2>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                        {paper.summary}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <div className="flex flex-wrap gap-1.5">
                        {(paper.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>

                      <a
                        href={paper.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-600"
                      >
                        {paper.linkType || '링크'} 열기
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-6">
            {/* 상단 액션 바 */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-600">
                연구실 홍보, 교육 자료, 기술 블로그 아이디어를 확인하세요.
                {!isAdmin &&
                  ' (작성·수정·삭제는 관리자 계정 로그인 후 가능합니다)'}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={openCreateIdeaForm}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />새 아이디어 작성
                </button>
              )}
            </div>

            {/* 작성 / 수정 폼 (관리자 전용) */}
            {isAdmin && isIdeaFormOpen && (
              <form
                onSubmit={handleSaveIdea}
                className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    {editingIdeaId
                      ? '아이디어 수정하기'
                      : '새 아이디어 작성하기'}
                  </h2>
                  <button
                    type="button"
                    onClick={closeIdeaForm}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      제목
                    </label>
                    <input
                      type="text"
                      required
                      value={ideaForm.title}
                      onChange={(e) =>
                        setIdeaForm({ ...ideaForm, title: e.target.value })
                      }
                      placeholder="예: 신입생 대상 OpenFOAM 기초 세미나 자료"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        카테고리
                      </label>
                      <select
                        value={ideaForm.category}
                        onChange={(e) =>
                          setIdeaForm({ ...ideaForm, category: e.target.value })
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        진행 상태
                      </label>
                      <select
                        value={ideaForm.status}
                        onChange={(e) =>
                          setIdeaForm({ ...ideaForm, status: e.target.value })
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      본문 / 초고 내용
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={ideaForm.body}
                      onChange={(e) =>
                        setIdeaForm({ ...ideaForm, body: e.target.value })
                      }
                      placeholder="핵심 내용, 타겟 독자, 참고할 실험 데이터 등을 적어보세요..."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeIdeaForm}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    {editingIdeaId ? '수정 완료' : 'Firestore에 저장'}
                  </button>
                </div>
              </form>
            )}

            {/* 아이디어 목록 */}
            {ideas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                등록된 아이디어가 없습니다.
              </div>
            ) : (
              <div className="grid gap-4">
                {ideas.map((idea) => (
                  <article
                    key={idea.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                          {idea.category}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_BADGE_STYLES[idea.status] ||
                            STATUS_BADGE_STYLES['아이디어']
                          }`}
                        >
                          {idea.status}
                        </span>
                        <span className="text-xs text-slate-400">
                          수정일: {idea.updatedAt}
                        </span>
                      </div>

                      {isAdmin && !isUsingSampleIdeas && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditIdeaForm(idea)}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600"
                            title="수정"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIdea(idea.id)}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            title="삭제"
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
            )}
          </section>
        )}
      </main>

      {/* 하단 연구실 정보 푸터 */}
      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-medium text-slate-700">
            NEEDs Lab (차세대 에너지 환경 기계 연구실) · 경상국립대학교 403동 305호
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
