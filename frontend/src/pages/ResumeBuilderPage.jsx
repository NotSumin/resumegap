import { useState, useRef, useEffect } from 'react';
import { Sparkles, Plus, Trash2, UploadCloud, ChevronDown, ChevronUp, Eye, FileSpreadsheet, Camera } from 'lucide-react';
import ResumePreviewModal from './ResumePreviewModal';
import ResumeDiagnosticSidebar from './ResumeDiagnosticSidebar';
import { apiRequest, apiUpload } from '../api.js';
import { useCareer } from '../CareerContext.js';

export default function ResumeBuilderPage() {
  const { showToast } = useCareer();
  const [uploadedFile, setUploadedFile] = useState('');
  const [uploadedResumeContent, setUploadedResumeContent] = useState('');
  const [isUploadingResume, setIsUploadingResume] = useState(false);
  const [templateFile, setTemplateFile] = useState('');
  const [templateBuffer, setTemplateBuffer] = useState(null);
  const [filledDocBlob, setFilledDocBlob] = useState(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isFormal, setIsFormal] = useState(false);
  const [originalSummary, setOriginalSummary] = useState('');
  const [openSec, setOpenSec] = useState({ basic: true });
  const [resumeId, setResumeId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingTitles, setIsGeneratingTitles] = useState(false);
  const [actionError, setActionError] = useState('');
  const previewContainerRef = useRef(null);

  const [profile, setProfile] = useState({
    name: '', gender: '남성', birth: '', phone: '',
    email: '', address: '', family: '',
    position: '', salary: '회사내규에 따름',
    resumeTitle: '실무 경험과 전문 자격으로 검증된 준비된 인재입니다',
    summary: '',
  });

  const [aiTitles, setAiTitles] = useState([]);

  const [educations, setEducations] = useState([]);
  const [careers, setCareers] = useState([]);
  const [trainings, setTrainings] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [skills, setSkills] = useState([]);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) setPhotoUrl(URL.createObjectURL(file));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file.name);
    setUploadedResumeContent('');
    setActionError('');
    setIsUploadingResume(true);

    let rows = [];
    let rawText = '';
    let extractedSummary = '';
    let extractedSkills = [];

    try {
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension === 'pdf') {
      const formData = new FormData();
      formData.append('file', file);
      const extraction = await apiUpload('/resumes/extract', formData);
      rawText = extraction.extracted_text || '';
      extractedSummary = extraction.summary || '';
      extractedSkills = extraction.skills || [];
    } else if (['xlsx', 'xls', 'csv'].includes(extension)) {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      rawText = rows.map((r) => r.join(' ')).join('\n');
    } else if (extension === 'docx') {
      const { default: mammoth } = await import('mammoth');
      const buffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: buffer });
      rawText = result.value;
    } else if (extension === 'txt') {
      rawText = await file.text();
    } else {
      throw new Error('PDF, DOCX, XLSX, CSV 또는 TXT 이력서를 선택해 주세요. 구형 DOC 파일은 DOCX로 저장한 뒤 업로드해 주세요.');
    }
    if (!rawText.trim()) throw new Error('파일에서 읽을 수 있는 이력서 내용을 찾지 못했습니다. 스캔 PDF라면 텍스트가 포함된 PDF로 다시 저장해 주세요.');
    setUploadedResumeContent(rawText);

    let foundName = '', foundPos = '', foundAddr = '', foundBirth = '', foundGender = '남성';
    const nameFromText = rawText.match(/(?:성명|이름|name)\s*[:：]?\s*([가-힣]{2,4})/i);
    const positionFromText = rawText.match(/(?:지원\s*분야|희망\s*직무|지원\s*직무)\s*[:：]?\s*([^\n,;]+)/);
    foundName = nameFromText?.[1] || '';
    foundPos = positionFromText?.[1]?.trim() || '';
    const parsedEdus = [];
    const parsedCareers = [];
    const parsedCerts = [];

    rows.forEach((row, rIdx) => {
      const cleanRow = row.map((c) => String(c).replace(/\s+/g, ' ').trim());
      cleanRow.forEach((cell, cIdx) => {
        if ((cell.includes('성명') || cell === '한글') && !foundName) {
          const nextCells = cleanRow.slice(cIdx + 1).filter((v) => v && v !== '한글' && v !== '영문');
          if (nextCells[0] && /^[가-힣]{2,4}$/.test(nextCells[0])) foundName = nextCells[0];
        }
        if (cell.includes('지원분야') && !foundPos) {
          const next = cleanRow.slice(cIdx + 1).find((v) => v);
          if (next) foundPos = next;
        }
        if (cell.includes('주소') && !foundAddr) {
          const next = cleanRow.slice(cIdx + 1).find((v) => v && v.length > 5);
          if (next) foundAddr = next;
        }
        if (cell.includes('생년월일') && !foundBirth) {
          const next = cleanRow.slice(cIdx + 1).find((v) => /[0-9]{4}/.test(v));
          if (next) foundBirth = next;
        }
        if (cell === '성별') {
          const next = cleanRow.slice(cIdx + 1).find((v) => v === '남' || v === '여' || v === '남성' || v === '여성');
          if (next) foundGender = next.startsWith('여') ? '여성' : '남성';
        }
      });

      const schoolCell = cleanRow.find((v) => /(고등학교|대학교|대학원|폴리텍)/.test(v));
      if (schoolCell && !cleanRow.includes('학교명')) {
        const idx = cleanRow.indexOf(schoolCell);
        const rest = cleanRow.slice(idx + 1).filter((v) => v);
        parsedEdus.push({
          level: schoolCell.includes('고등학교') ? '고등학교' : schoolCell.includes('대학원') ? '대학원' : '대학교',
          school: schoolCell,
          major: rest[0] || '',
          period: rest.filter((v) => /20[0-9]{2}/.test(v)).join(' ~ '),
          status: '졸업',
          gpa: '',
        });
      }

      if (rIdx > 0 && rows[rIdx - 1].some((v) => String(v).includes('회사명'))) {
        const vals = cleanRow.filter((v) => v && v !== '주요 경력사항');
        if (vals[0] && !vals[0].includes('년')) {
          parsedCareers.push({ company: vals[0], period: vals[1] || '', role: vals[2] || '', task: vals[3] || '', metric: '' });
        }
      }

      if (cleanRow.some((v) => v === '자격증')) {
        const idx = cleanRow.indexOf('자격증');
        const vals = cleanRow.slice(idx + 1).filter((v) => v);
        if (vals[0]) {
          parsedCerts.push({ name: vals[0] || '', number: vals[1] || '', date: vals[2] || '' });
        }
      }
    });

    const phoneMatch = rawText.match(/01[0-9][-.\s]?\d{3,4}[-.\s]?\d{4}/);
    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);

    setProfile((prev) => ({
      ...prev,
      name: foundName || prev.name,
      gender: foundGender,
      birth: foundBirth || prev.birth,
      phone: phoneMatch ? phoneMatch[0] : prev.phone,
      email: emailMatch ? emailMatch[0] : prev.email,
      address: foundAddr || prev.address,
      position: foundPos || prev.position,
      resumeTitle: foundPos ? `실무 역량과 전문 자격을 갖춘 ${foundPos} 지원자 ${foundName}` : prev.resumeTitle,
      summary: extractedSummary || (foundPos ? `${foundPos} 분야의 이력서 내용을 불러왔습니다. 아래 원문을 확인하고 요약을 직접 보완해 주세요.` : rawText.trim().slice(0, 500)),
    }));

    if (extractedSkills.length) setSkills(extractedSkills.map((name) => ({ name, level: '중' })));

    if (foundPos) {
      setAiTitles([
        `실무 역량과 전문 자격을 갖춘 ${foundPos} 전문가 ${foundName}`,
        `현장 경험과 탄탄한 전공 지식으로 즉시 전력화가 가능한 ${foundName}입니다`,
        `책임감과 실행력으로 ${foundPos} 분야의 혁신을 이끄는 인재`,
      ]);
    }
    if (parsedEdus.length > 0) setEducations(parsedEdus);
    if (parsedCareers.length > 0) setCareers(parsedCareers);
    if (parsedCerts.length > 0) setCertificates(parsedCerts);
    showToast?.('이력서 원문을 불러왔습니다. 추출 항목을 확인해 주세요.');
    } catch (error) {
      setActionError(error.message || '이력서를 불러오지 못했습니다.');
    } finally {
      setIsUploadingResume(false);
    }
  };
  const buildFilledDocx = async (buffer) => {
    if (!buffer) return null;
    try {
      const { default: PizZip } = await import('pizzip');
      const zip = new PizZip(buffer);
      let docXml = zip.file('word/document.xml').asText();
      const replacements = [
        { target: /김라민/g, value: profile.name },
        { target: /KIM RA-MIN/g, value: profile.gender },
        { target: /사무\(ex\.인사, 경영, 안전관[^<]*/g, value: profile.position },
        { target: /90\.01\.01/g, value: profile.birth },
        { target: /010\.000\.0000/g, value: profile.phone },
        { target: /email@saramin\.co\.kr/g, value: profile.email },
        { target: /서울 특별시 구로구 구로동 000번지/g, value: profile.address },
        { target: /2000\.01-2010\.01/g, value: careers[0]?.period || '' },
        { target: /\(주\)사람인에이치알/g, value: careers[0]?.company || '' },
        { target: /사원 \/ 컨텐츠팀/g, value: careers[0]?.role || '' },
        { target: /프론트엔드 개발, gitlab/g, value: careers[0]?.task || '' },
      ];
      replacements.forEach(({ target, value }) => {
        if (value) docXml = docXml.replace(target, value);
      });
      zip.file('word/document.xml', docXml);
      return zip.generate({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    } catch {
      return null;
    }
  };

  const handleTemplateUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTemplateFile(file.name);
    if (file.name.endsWith('.docx')) {
      const buffer = await file.arrayBuffer();
      setTemplateBuffer(buffer);
      setFilledDocBlob(await buildFilledDocx(buffer));
    }
  };

  const openPreviewModal = async () => {
    if (templateBuffer) setFilledDocBlob(await buildFilledDocx(templateBuffer));
    setIsPreviewOpen(true);
  };

  useEffect(() => {
    if (!isPreviewOpen || !filledDocBlob || !previewContainerRef.current) return undefined;

    const container = previewContainerRef.current;
    container.innerHTML = '';
    let cancelled = false;

    const renderPreview = async () => {
      try {
        const { renderAsync } = await import('docx-preview');
        if (!cancelled && container.isConnected) await renderAsync(filledDocBlob, container);
      } catch {
        if (!cancelled) container.textContent = '문서 미리보기를 불러오지 못했습니다.';
      }
    };

    void renderPreview();
    return () => { cancelled = true; };
  }, [isPreviewOpen, filledDocBlob]);

  const downloadFilledDocx = () => {
    if (!filledDocBlob) return;
    const url = URL.createObjectURL(filledDocBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `[작성완료]_${templateFile}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleFormalStyle = () => {
    if (!isFormal) {
      setOriginalSummary(profile.summary);
      setProfile({ ...profile, summary: `${profile.position || '해당 직무'} 분야 실무 경력 및 핵심 자격 역량을 보유함.` });
      setIsFormal(true);
    } else {
      setProfile({ ...profile, summary: originalSummary });
      setIsFormal(false);
    }
  };

  const buildResumePayload = () => {
    const filledCareers = careers.filter((item) => item.company.trim() && item.role.trim());
    const filledEducation = educations.filter((item) => item.school.trim());
    const filledCertificates = certificates.filter((item) => item.name.trim());
    const filledTraining = trainings.filter((item) => item.course.trim());
    const filledSkills = skills.map((item) => item.name.trim()).filter(Boolean);
    const content = [
      `이름: ${profile.name}`, `연락처: ${profile.phone}`, `이메일: ${profile.email}`,
      `지원 분야: ${profile.position}`, `요약: ${profile.summary}`,
      uploadedResumeContent ? `업로드 원문:\n${uploadedResumeContent}` : '',
      ...filledCareers.map((item) => `경력: ${item.company} ${item.period} ${item.role} ${item.task} ${item.metric}`),
      ...filledEducation.map((item) => `학력: ${item.school} ${item.major} ${item.period} ${item.status}`),
    ].filter((item) => !item.endsWith(': ')).join('\n');
    return {
      name: profile.name.trim() || '지원자',
      headline: profile.resumeTitle.trim() || profile.position.trim(),
      summary: profile.summary.trim(),
      content,
      skills: filledSkills,
      sections: {
        education: filledEducation.map((item) => ({ school: item.school, degree: item.status || '', field_of_study: item.major || '', start_date: item.period || null })),
        experience: filledCareers.map((item) => ({ company: item.company, role: item.role, start_date: item.period || null, description: item.task || '', achievements: item.metric ? [item.metric] : [] })),
        projects: [],
        certifications: filledCertificates.map((item) => ({ name: item.name, issuer: '', issued_at: item.date || null })),
        training: filledTraining.map((item) => ({ name: item.course, institution: item.org || '', start_date: item.period || null, description: item.detail || '' })),
        activities: [],
      },
    };
  };

  const generateTitles = async () => {
    setIsGeneratingTitles(true);
    setActionError('');
    try {
      const payload = buildResumePayload();
      const result = await apiRequest('/resumes/suggest-title', {
        method: 'POST',
        body: { headline: payload.headline, summary: payload.summary, position: profile.position, skills: payload.skills, experiences: careers.map((item) => `${item.company} ${item.role}`).filter(Boolean) },
      });
      setAiTitles(result.suggestions || []);
      if (!result.suggestions?.length) setActionError('추천 제목을 만들 자료가 부족합니다. 직무나 요약을 입력해 주세요.');
    } catch (error) {
      setActionError(error.message);
    } finally {
      setIsGeneratingTitles(false);
    }
  };

  const saveResume = async () => {
    setIsSaving(true);
    setActionError('');
    try {
      const payload = buildResumePayload();
      const saved = await apiRequest(resumeId ? `/resumes/${encodeURIComponent(resumeId)}` : '/resumes', {
        method: resumeId ? 'PATCH' : 'POST',
        body: payload,
      });
      setResumeId(saved.id);
      showToast?.('이력서를 서버에 저장했습니다.');
    } catch (error) {
      setActionError(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      <div className="flex flex-wrap justify-between items-center gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-extrabold text-[#162419]">맞춤형 이력서 빌더</h1>
          <p className="text-xs text-[#546657] mt-1">왼쪽에서 이력서를 작성하고, 오른쪽에서 일반 진단과 문체·보완 제안을 적용하세요.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={saveResume} disabled={isSaving} className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-[#2f6f44] text-[#2f6f44] rounded-xl text-xs font-extrabold disabled:opacity-60">{isSaving ? '저장 중…' : resumeId ? '이력서 수정 저장' : '이력서 저장'}</button>
          <button type="button" onClick={openPreviewModal} className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold shadow-sm transition cursor-pointer">
            <Eye className="w-4 h-4" />
            <span>{templateBuffer ? '적용된 양식 미리보기' : '이력서 미리보기 / 출력'}</span>
          </button>
        </div>
      </div>

      {actionError && <p role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs">{actionError}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:hidden">
            <label className="block border-2 border-dashed border-[#2f6f44] bg-[#e3f0e5] hover:bg-[#d5e8d8] rounded-2xl p-4 cursor-pointer transition">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#2f6f44] text-white rounded-xl shrink-0"><UploadCloud className="w-5 h-5" /></div>
                <div className="min-w-0">
                  <span className="text-[11px] font-extrabold text-[#2f6f44] block">STEP 1. 내 데이터 불러오기</span>
                  <p className="text-xs font-extrabold text-[#162419] truncate">{isUploadingResume ? '서버에서 이력서 읽는 중…' : uploadedFile ? `✅ ${uploadedFile}` : '기존 내 이력서 파일 올리기'}</p>
                  <p className="text-[11px] text-[#546657] mt-0.5">PDF·DOCX·엑셀·CSV·TXT 내용 불러오기</p>
                </div>
              </div>
              <input type="file" accept=".pdf,.docx,.xlsx,.xls,.csv,.txt" onChange={handleFileUpload} className="hidden" />
            </label>

            <div className="border-2 border-dashed border-[#2f6f44] bg-[#fbfdfb] hover:bg-[#f2f8f3] rounded-2xl p-4 transition flex items-center justify-between gap-2">
              <label className="flex items-center gap-3 cursor-pointer min-w-0 flex-1">
                <div className="p-2.5 bg-[#162419] text-white rounded-xl shrink-0"><FileSpreadsheet className="w-5 h-5" /></div>
                <div className="min-w-0">
                  <span className="text-[11px] font-extrabold text-[#2f6f44] block">STEP 2. 이력서 양식 올리기 (.docx)</span>
                  <p className="text-xs font-extrabold text-[#162419] truncate">{templateFile ? `📄 적용됨: ${templateFile}` : '작성할 이력서 양식(.docx) 선택'}</p>
                  <p className="text-[11px] text-[#546657] mt-0.5">올린 원본 양식에 내 데이터가 자동 삽입됨</p>
                </div>
                <input type="file" accept=".docx" onChange={handleTemplateUpload} className="hidden" />
              </label>
              {templateFile && (
                <button type="button" onClick={() => { setTemplateFile(''); setTemplateBuffer(null); setFilledDocBlob(null); }} className="text-[11px] text-rose-600 font-bold shrink-0 px-2 py-1 rounded hover:bg-rose-50">해제</button>
              )}
            </div>
          </div>

          {uploadedResumeContent && <details open className="bg-white p-4 rounded-2xl border border-[#d7e2d8] print:hidden"><summary className="cursor-pointer text-xs font-extrabold text-[#2f6f44]">불러온 이력서 원문 확인 ({uploadedResumeContent.length.toLocaleString()}자)</summary><textarea readOnly value={uploadedResumeContent} rows={7} className="w-full mt-3 p-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8] text-xs leading-relaxed" aria-label="불러온 이력서 원문" /></details>}

          <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#b5d9be] space-y-3 print:hidden">
            <div className="flex justify-between gap-2 items-center"><span className="text-xs font-extrabold text-[#2f6f44] flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> 백엔드 이력서 제목 추천</span><button type="button" onClick={generateTitles} disabled={isGeneratingTitles} className="px-3 py-1.5 bg-[#2f6f44] text-white rounded-lg text-[11px] font-bold disabled:opacity-60">{isGeneratingTitles ? '추천 중…' : '제목 추천받기'}</button></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {aiTitles.map((t, i) => (
                <button key={i} type="button" onClick={() => setProfile({ ...profile, resumeTitle: t })} className={`text-left text-xs p-3 rounded-xl border transition cursor-pointer leading-relaxed ${profile.resumeTitle === t ? 'bg-[#e3f0e5] border-[#2f6f44] text-[#162419] font-bold' : 'bg-[#f2f6f2] border-[#d7e2d8] text-[#546657] hover:bg-[#e8efe9]'}`}>"{t}"</button>
              ))}
            </div>
          </div>
          <div className="bg-[#fbfdfb] rounded-2xl border border-[#d7e2d8] overflow-hidden print:hidden">
            <button type="button" onClick={() => setOpenSec({ ...openSec, basic: !openSec.basic })} className="w-full p-5 flex justify-between items-center text-left font-bold text-base text-[#162419]">
              <span>1. 기본 인적사항 및 증명사진</span>
              {openSec.basic ? <ChevronUp className="w-5 h-5 text-[#546657]" /> : <ChevronDown className="w-5 h-5 text-[#546657]" />}
            </button>
            {openSec.basic && (
              <div className="p-5 pt-4 space-y-4 text-xs border-t border-[#e3f0e5]">
                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  <label className="w-28 h-36 border-2 border-dashed border-[#86c297] bg-[#f2f6f2] hover:bg-[#e3f0e5] rounded-xl flex flex-col items-center justify-center cursor-pointer overflow-hidden shrink-0 transition">
                    {photoUrl ? (
                      <img src={photoUrl} alt="증명사진" className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <Camera className="w-6 h-6 text-[#2f6f44] mb-1" />
                        <span className="text-[11px] font-bold text-[#2f6f44]">증명사진 등록</span>
                        <span className="text-[10px] text-[#546657]">클릭하여 선택</span>
                      </>
                    )}
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>

                  <div className="flex-1 w-full space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div><label className="block font-bold text-[#3d4f40] mb-1">성명</label><input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="성명 입력" className="w-full p-2.5" /></div>
                      <div><label className="block font-bold text-[#3d4f40] mb-1">성별</label><select value={profile.gender} onChange={(e) => setProfile({ ...profile, gender: e.target.value })} className="w-full p-2.5"><option value="남성">남성</option><option value="여성">여성</option></select></div>
                      <div><label className="block font-bold text-[#3d4f40] mb-1">생년월일</label><input value={profile.birth} onChange={(e) => setProfile({ ...profile, birth: e.target.value })} placeholder="YYYY.MM.DD" className="w-full p-2.5" /></div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div><label className="block font-bold text-[#3d4f40] mb-1">전화번호</label><input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="010-0000-0000" className="w-full p-2.5" /></div>
                      <div><label className="block font-bold text-[#3d4f40] mb-1">이메일 주소</label><input value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="example@email.com" className="w-full p-2.5" /></div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div><label className="block font-bold text-[#3d4f40] mb-1">주소</label><input value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} placeholder="주소 입력" className="w-full p-2.5" /></div>
                      <div><label className="block font-bold text-[#3d4f40] mb-1">지원 분야</label><input value={profile.position} onChange={(e) => setProfile({ ...profile, position: e.target.value })} placeholder="지원 분야 입력" className="w-full p-2.5" /></div>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-[#3d4f40] mb-1">핵심 역량 요약</label>
                  <textarea rows={2} value={profile.summary} onChange={(e) => { setProfile({ ...profile, summary: e.target.value }); setIsFormal(false); }} className="w-full p-3 leading-relaxed" />
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#fbfdfb] rounded-2xl border border-[#d7e2d8] p-5 space-y-5 text-xs print:hidden">
            <div className="space-y-2.5">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-base text-[#162419]">2. 학력 사항</h2>
                <button type="button" onClick={() => setEducations([...educations, { level: '대학교', school: '', major: '', period: '', status: '졸업', gpa: '' }])} className="text-xs text-[#2f6f44] bg-[#e3f0e5] px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /> 추가</button>
              </div>
              {educations.map((edu, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8] items-center">
                  <input value={edu.level} onChange={(e) => { const n = [...educations]; n[idx].level = e.target.value; setEducations(n); }} placeholder="구분" className="sm:col-span-2 p-2" />
                  <input value={edu.school} onChange={(e) => { const n = [...educations]; n[idx].school = e.target.value; setEducations(n); }} placeholder="학교명" className="sm:col-span-4 p-2 font-bold" />
                  <input value={edu.major} onChange={(e) => { const n = [...educations]; n[idx].major = e.target.value; setEducations(n); }} placeholder="전공" className="sm:col-span-3 p-2" />
                  <input value={edu.period} onChange={(e) => { const n = [...educations]; n[idx].period = e.target.value; setEducations(n); }} placeholder="재학기간" className="sm:col-span-2 p-2" />
                  <button type="button" onClick={() => setEducations(educations.filter((_, i) => i !== idx))} className="sm:col-span-1 text-stone-400 hover:text-rose-600 flex justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#e3f0e5]">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-base text-[#162419]">3. 경력 사항 (최신순)</h2>
                <button type="button" onClick={() => setCareers([...careers, { company: '', period: '', role: '', task: '', metric: '' }])} className="text-xs text-[#2f6f44] bg-[#e3f0e5] px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /> 추가</button>
              </div>
              {careers.map((c, idx) => (
                <div key={idx} className="p-3.5 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8] space-y-2">
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <input value={c.company} onChange={(e) => { const n = [...careers]; n[idx].company = e.target.value; setCareers(n); }} placeholder="회사명" className="col-span-4 p-2 font-bold" />
                    <input value={c.period} onChange={(e) => { const n = [...careers]; n[idx].period = e.target.value; setCareers(n); }} placeholder="재직기간" className="col-span-4 p-2" />
                    <input value={c.role} onChange={(e) => { const n = [...careers]; n[idx].role = e.target.value; setCareers(n); }} placeholder="부서/직책" className="col-span-3 p-2" />
                    <button type="button" onClick={() => setCareers(careers.filter((_, i) => i !== idx))} className="col-span-1 text-stone-400 hover:text-rose-600 flex justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  <input value={c.task} onChange={(e) => { const n = [...careers]; n[idx].task = e.target.value; setCareers(n); }} placeholder="담당 업무" className="w-full p-2" />
                  <input value={c.metric} onChange={(e) => { const n = [...careers]; n[idx].metric = e.target.value; setCareers(n); }} placeholder="✨ 핵심 성과 [수치화 권장]" className="w-full p-2 bg-[#e3f0e5] border-[#2f6f44]" />
                </div>
              ))}
            </div>
            <div className="space-y-2.5 pt-3 border-t border-[#e3f0e5]">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-base text-[#162419]">4. 교육 및 연수</h2>
                <button type="button" onClick={() => setTrainings([...trainings, { period: '', course: '', hours: '', org: '', detail: '' }])} className="text-xs text-[#2f6f44] bg-[#e3f0e5] px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /> 추가</button>
              </div>
              {trainings.map((tr, idx) => (
                <div key={idx} className="p-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8] space-y-2">
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <input value={tr.period} onChange={(e) => { const n = [...trainings]; n[idx].period = e.target.value; setTrainings(n); }} placeholder="이수날짜" className="col-span-3 p-2" />
                    <input value={tr.course} onChange={(e) => { const n = [...trainings]; n[idx].course = e.target.value; setTrainings(n); }} placeholder="교육과정명" className="col-span-4 p-2 font-bold" />
                    <input value={tr.hours} onChange={(e) => { const n = [...trainings]; n[idx].hours = e.target.value; setTrainings(n); }} placeholder="이수시간" className="col-span-2 p-2" />
                    <input value={tr.org} onChange={(e) => { const n = [...trainings]; n[idx].org = e.target.value; setTrainings(n); }} placeholder="교육기관" className="col-span-2 p-2" />
                    <button type="button" onClick={() => setTrainings(trainings.filter((_, i) => i !== idx))} className="col-span-1 text-stone-400 hover:text-rose-600 flex justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  <input value={tr.detail} onChange={(e) => { const n = [...trainings]; n[idx].detail = e.target.value; setTrainings(n); }} placeholder="교육 및 직무 내용" className="w-full p-2" />
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#e3f0e5]">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-base text-[#162419]">5. 자격증 사항</h2>
                <button type="button" onClick={() => setCertificates([...certificates, { name: '', number: '', date: '' }])} className="text-xs text-[#2f6f44] bg-[#e3f0e5] px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /> 추가</button>
              </div>
              {certificates.map((cert, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8] items-center">
                  <input value={cert.name} onChange={(e) => { const n = [...certificates]; n[idx].name = e.target.value; setCertificates(n); }} placeholder="자격종목 (예: 기계설계산업기사)" className="sm:col-span-5 p-2 font-bold" />
                  <input value={cert.number} onChange={(e) => { const n = [...certificates]; n[idx].number = e.target.value; setCertificates(n); }} placeholder="자격증번호" className="sm:col-span-4 p-2" />
                  <input value={cert.date} onChange={(e) => { const n = [...certificates]; n[idx].date = e.target.value; setCertificates(n); }} placeholder="합격년월일" className="sm:col-span-2 p-2" />
                  <button type="button" onClick={() => setCertificates(certificates.filter((_, i) => i !== idx))} className="sm:col-span-1 text-stone-400 hover:text-rose-600 flex justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#e3f0e5]">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-base text-[#162419]">6. 보유 기술 스택</h2>
                <button type="button" onClick={() => setSkills([...skills, { name: '', level: '상' }])} className="text-xs text-[#2f6f44] bg-[#e3f0e5] px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /> 추가</button>
              </div>
              {skills.map((sk, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8] items-center">
                  <input value={sk.name} onChange={(e) => { const n = [...skills]; n[idx].name = e.target.value; setSkills(n); }} placeholder="기술명 및 활용 내용 (예: AutoCAD / 2D·3D 금형 도면 설계)" className="sm:col-span-9 p-2" />
                  <select value={sk.level} onChange={(e) => { const n = [...skills]; n[idx].level = e.target.value; setSkills(n); }} className="sm:col-span-2 p-2 font-bold text-[#2f6f44]">
                    <option value="상">숙련도 : 상</option>
                    <option value="중">숙련도 : 중</option>
                    <option value="하">숙련도 : 하</option>
                  </select>
                  <button type="button" onClick={() => setSkills(skills.filter((_, i) => i !== idx))} className="sm:col-span-1 text-stone-400 hover:text-rose-600 flex justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <ResumeDiagnosticSidebar
            profile={profile}
            educations={educations}
            careers={careers}
            certificates={certificates}
            skills={skills}
            isFormal={isFormal}
            onToggleFormalStyle={toggleFormalStyle}
            onApplySuggestion={(newSummary) => {
              setProfile((prev) => ({ ...prev, summary: newSummary }));
              setIsFormal(false);
            }}
          />
        </div>
      </div>

      <ResumePreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        filledDocBlob={filledDocBlob}
        templateFile={templateFile}
        downloadFilledDocx={downloadFilledDocx}
        previewContainerRef={previewContainerRef}
        profile={profile}
        photoUrl={photoUrl}
        educations={educations}
        careers={careers}
        certificates={certificates}
        skills={skills}
      />
    </div>
  );
}
