import { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Lightbulb,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { INITIAL_IDEAS, INITIAL_PAPERS } from './data/sampleData';

const CATEGORIES = ['교육 콘텐츠', '연구 홍보', '기술 블로그', '논문/세미나'];
const STATUSES = ['아이디어', '초고 작성', '검토 중', '발행 완료'];

const STATUS_BADGE_STYLES = {
  아이디어: 'bg-slate-100 text-slate-700 border-slate-200',
  '초고 작성': 'bg-amber-50 text-amber-700 border-amber-200',
  '검토 중': 'bg-blue-50 text-blue-700 border-blue-200',
  '발행 완료': 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const EMPTY_FORM = {
  title: '',
  body: '',
  category: '교육 콘텐츠',
  status: '아이디어',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('archive');

  // 연구 아카이브 상태
  const [papers] = useState(INITIAL_PAPERS);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('전체');

  // 콘텐츠 아이디어/초고 상태
  const [ideas, setIdeas] = useState(INITIAL_IDEAS);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  // 모든 태그 추출
  const allTags = useMemo(() => {
    const tagSet = new Set();
    papers.forEach((paper) => paper.tags.forEach((tag) => tagSet.add(tag)));
    return ['전체', ...Array.from(tagSet)];
  }, [papers]);

  // 검색어 + 태그 필터링된 논문 목록
  const filteredPapers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return papers.filter((paper) => {
      const matchesTag =
        selectedTag === '전체' || paper.tags.includes(selectedTag);
      const matchesQuery =
        !query ||
        paper.title.toLowerCase().includes(query) ||
        paper.summary.toLowerCase().includes(query) ||
        paper.authors.toLowerCase().includes(query) ||
        paper.tags.some((t) => t.toLowerCase().includes(query));
      return matchesTag && matchesQuery;
    });
  }, [papers, searchQuery, selectedTag]);

  // 아이디어 폼 열기 (새 글 / 수정)
  const openCreateForm = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setIsFormOpen(true);
  };

  const openEditForm = (idea) => {
    setEditingId(idea.id);
    setFormData({
      title: idea.title,
      body: idea.body,
      category: idea.category,
      status: idea.status,
    });
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setFormData(EMPTY_FORM);
  };

  // 아이디어 저장 (추가 또는 수정)
  const handleSaveIdea = (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.body.trim()) return;

    const today = new Date().toISOString().slice(0, 10);

    if (editingId) {
      setIdeas((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? { ...item, ...formData, updatedAt: today }
            : item
        )
      );
    } else {
      const newIdea = {
        id: `idea-${Date.now()}`,
        ...formData,
        updatedAt: today,
      };
      setIdeas((prev) => [newIdea, ...prev]);
    }
    closeForm();
  };

  // 아이디어 삭제
  const handleDeleteIdea = (id) => {
    setIdeas((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 상단 헤더 */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
              Mechanical Engineering Lab
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              연구 아카이브 &amp; 콘텐츠 아이디어 허브
            </h1>
          </div>

          {/* 탭 전환 버튼 */}
          <nav className="flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('archive')}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                activeTab === 'archive'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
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
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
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
            {/* 검색 & 태그 필터 */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="논문 제목, 요약, 저자, 키워드로 검색하세요..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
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
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {paper.year}
                        </span>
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
                        {paper.tags.map((tag) => (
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
                        {paper.linkType} 열기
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
                연구실 홍보, 교육 자료, 기술 블로그 아이디어를 자유롭게 작성하고
                관리하세요.
              </p>
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />새 아이디어 작성
              </button>
            </div>

            {/* 작성 / 수정 폼 */}
            {isFormOpen && (
              <form
                onSubmit={handleSaveIdea}
                className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    {editingId ? '아이디어 수정하기' : '새 아이디어 작성하기'}
                  </h2>
                  <button
                    type="button"
                    onClick={closeForm}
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
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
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
                        value={formData.category}
                        onChange={(e) =>
                          setFormData({ ...formData, category: e.target.value })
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
                        value={formData.status}
                        onChange={(e) =>
                          setFormData({ ...formData, status: e.target.value })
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
                      value={formData.body}
                      onChange={(e) =>
                        setFormData({ ...formData, body: e.target.value })
                      }
                      placeholder="핵심 내용, 타겟 독자, 참고할 실험 데이터 등을 적어보세요..."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    {editingId ? '수정 완료' : '저장하기'}
                  </button>
                </div>
              </form>
            )}

            {/* 아이디어 목록 */}
            {ideas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                등록된 아이디어가 없습니다. 오른쪽 위 버튼으로 새 아이디어를
                추가해 보세요!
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

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(idea)}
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
    </div>
  );
}
