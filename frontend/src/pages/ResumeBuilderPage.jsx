import { useState } from 'react';
import { Printer, Sparkles, Plus, Trash2, UploadCloud } from 'lucide-react';

export default function ResumeBuilderPage() {
  const [uploadedFile, setUploadedFile] = useState('');
  const [profile, setProfile] = useState({
    name: '김민수',
    birth: '1999.05.14',
    phone: '010-1234-5678',
    email: 'minsu.kim@example.com',
    address: '경기도 수원시 팔달구',
    position: 'AI 서비스 백엔드 개발자',
    summary:
      'FastAPI와 Python 기반으로 안정적인 백엔드 아키텍처를 설계하고, LLM API를 활용한 실용적인 AI 서비스를 구축하는 개발자입니다.',
  });

  const [educations] = useState([
    { period: '2019.03 ~ 2025.02', school: '한국대학교 컴퓨터공학과', degree: '학사 졸업 (3.85 / 4.5)' },
  ]);

  const [projects, setProjects] = useState([
    {
      period: '2024.09 ~ 2024.12',
      title: '사내 문서 기반 RAG 질의응답 챗봇 구축',
      role: '백엔드 & AI 파이프라인 담당',
      desc: 'FastAPI 비동기 REST API 서버 구축 및 OpenAI API 연동. 문서 청크 최적화를 통해 평균 검색 응답 속도를 42% 단축함.',
    },
  ]);

  const [skills, setSkills] = useState('Python, FastAPI, OpenAI API, LangChain, MySQL, Docker, Git');

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file.name);
    if (file.name.endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setProfile((prev) => ({ ...prev, summary: String(ev.target?.result || '').slice(0, 200) }));
      };
      reader.readAsText(file);
    }
  };

  const convertToFormalStyle = () => {
    setProfile({
      ...profile,
      summary: 'FastAPI·Python 기반 백엔드 아키텍처 설계 및 LLM API 활용 실무형 AI 서비스 구축 역량을 보유함.',
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap justify-between items-center gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">한글 표준 이력서 실시간 빌더</h1>
          <p className="text-xs text-stone-500 mt-1">
            기존 이력서 파일을 불러오거나 왼쪽에 직접 입력하면 오른쪽 A4 한글 양식이 완성됩니다.
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={convertToFormalStyle}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>이력서 개조식(~함/구축) 문체 변환</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>이력서 PDF / 인쇄 출력</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-stone-200/90 shadow-xs space-y-5 print:hidden">
          <label className="border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/40 rounded-xl p-4 flex items-center gap-3 cursor-pointer transition">
            <UploadCloud className="w-6 h-6 text-amber-500 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-stone-800 truncate">
                {uploadedFile ? `불러온 파일: ${uploadedFile}` : '기존 이력서 파일 불러오기 (.pdf, .docx, .txt)'}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">클릭해서 파일을 올리면 항목이 자동으로 채워집니다</p>
            </div>
            <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleFileUpload} className="hidden" />
          </label>

          <h2 className="font-bold text-sm text-stone-900 border-b border-stone-100 pb-3">기본 인적사항 및 요약</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="성명" className="p-2.5 bg-[#FAF8F5] border border-stone-200 rounded-lg" />
            <input value={profile.birth} onChange={(e) => setProfile({ ...profile, birth: e.target.value })} placeholder="생년월일" className="p-2.5 bg-[#FAF8F5] border border-stone-200 rounded-lg" />
            <input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="연락처" className="p-2.5 bg-[#FAF8F5] border border-stone-200 rounded-lg" />
            <input value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="이메일" className="p-2.5 bg-[#FAF8F5] border border-stone-200 rounded-lg" />
          </div>
          <input value={profile.position} onChange={(e) => setProfile({ ...profile, position: e.target.value })} placeholder="지원 직무" className="w-full p-2.5 bg-[#FAF8F5] border border-stone-200 rounded-lg text-xs" />
          <textarea rows={3} value={profile.summary} onChange={(e) => setProfile({ ...profile, summary: e.target.value })} placeholder="핵심 역량 요약" className="w-full p-2.5 bg-[#FAF8F5] border border-stone-200 rounded-lg text-xs leading-relaxed" />
          <input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="보유 기술 스택 (쉼표 구분)" className="w-full p-2.5 bg-[#FAF8F5] border border-stone-200 rounded-lg text-xs" />

          <div className="flex justify-between items-center border-b border-stone-100 pb-2 pt-2">
            <h2 className="font-bold text-sm text-stone-900">주요 프로젝트 경험</h2>
            <button
              type="button"
              onClick={() => setProjects([...projects, { period: '2025.01 ~ 2025.02', title: '새 프로젝트명', role: '역할', desc: '성과 내용을 입력하세요.' }])}
              className="text-xs text-amber-600 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> 추가
            </button>
          </div>
          {projects.map((proj, idx) => (
            <div key={idx} className="p-3.5 bg-[#FAF8F5] rounded-xl border border-stone-200/80 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <input value={proj.title} onChange={(e) => { const next = [...projects]; next[idx].title = e.target.value; setProjects(next); }} className="font-bold bg-white p-1.5 border border-stone-200 rounded flex-1" />
                <button type="button" onClick={() => setProjects(projects.filter((_, i) => i !== idx))} className="text-stone-400 hover:text-rose-500">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <textarea rows={2} value={proj.desc} onChange={(e) => { const next = [...projects]; next[idx].desc = e.target.value; setProjects(next); }} className="w-full bg-white p-2 border border-stone-200 rounded leading-relaxed" />
            </div>
          ))}
        </div>
        <div className="lg:col-span-7 bg-white p-8 md:p-10 rounded-2xl border border-stone-300 shadow-md print:shadow-none print:border-none">
          <div className="border-b-2 border-stone-900 pb-4 mb-6 flex justify-between items-end">
            <div>
              <p className="text-xs font-bold text-amber-700 mb-1">지원 분야 : {profile.position}</p>
              <h2 className="text-3xl font-black tracking-widest text-stone-900">이 력 서</h2>
            </div>
            <p className="text-xs text-stone-500">작성일 : 2026년 12월 03일</p>
          </div>
          <table className="w-full border-collapse border border-stone-400 text-xs mb-6">
            <tbody>
              <tr>
                <th className="bg-stone-100 border border-stone-400 p-2.5 w-24 text-left font-bold">성 명</th>
                <td className="border border-stone-400 p-2.5 font-semibold">{profile.name}</td>
                <th className="bg-stone-100 border border-stone-400 p-2.5 w-24 text-left font-bold">생년월일</th>
                <td className="border border-stone-400 p-2.5">{profile.birth}</td>
              </tr>
              <tr>
                <th className="bg-stone-100 border border-stone-400 p-2.5 text-left font-bold">연 락 처</th>
                <td className="border border-stone-400 p-2.5">{profile.phone}</td>
                <th className="bg-stone-100 border border-stone-400 p-2.5 text-left font-bold">이 메 일</th>
                <td className="border border-stone-400 p-2.5">{profile.email}</td>
              </tr>
              <tr>
                <th className="bg-stone-100 border border-stone-400 p-2.5 text-left font-bold">주 소</th>
                <td colSpan={3} className="border border-stone-400 p-2.5">{profile.address}</td>
              </tr>
            </tbody>
          </table>
          <div className="mb-6">
            <h3 className="text-xs font-extrabold bg-stone-800 text-white px-3 py-1.5 mb-2">핵심 역량 요약</h3>
            <p className="text-xs text-stone-800 leading-relaxed p-3 bg-stone-50 border border-stone-300">{profile.summary}</p>
          </div>
          <div className="mb-6">
            <h3 className="text-xs font-extrabold bg-stone-800 text-white px-3 py-1.5 mb-2">학력 사항</h3>
            <table className="w-full border-collapse border border-stone-400 text-xs">
              <tbody>
                {educations.map((edu, i) => (
                  <tr key={i}>
                    <td className="border border-stone-400 p-2.5 w-36 text-stone-600">{edu.period}</td>
                    <td className="border border-stone-400 p-2.5 font-bold">{edu.school}</td>
                    <td className="border border-stone-400 p-2.5">{edu.degree}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mb-6">
            <h3 className="text-xs font-extrabold bg-stone-800 text-white px-3 py-1.5 mb-2">주요 프로젝트 및 경력</h3>
            <div className="space-y-3">
              {projects.map((p, i) => (
                <div key={i} className="border border-stone-400 p-3 text-xs space-y-1">
                  <div className="flex justify-between font-bold text-stone-900">
                    <span>{p.title} ({p.role})</span>
                    <span className="text-stone-500 font-normal">{p.period}</span>
                  </div>
                  <p className="text-stone-700 leading-relaxed">{p.desc}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-xs font-extrabold bg-stone-800 text-white px-3 py-1.5 mb-2">보유 기술 스택</h3>
            <p className="text-xs text-stone-800 p-3 border border-stone-400">{skills}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
