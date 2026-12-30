import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { 
    BookOpen, Brain, Target, Book, Edit3, BarChart2, Award, ChevronRight, 
    CheckCircle2, AlertCircle, RefreshCw, Star, ArrowLeft, Search, Filter,
    Layers, Clock, Sparkles, Trash2, Plus, PlusCircle, Check, X, Feather, Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ALL_MAKALE_ARTICLES, WORKSHOPS, MakaleItem } from '../../data/makaleArticles';
import { MakaleStudyView } from './MakaleStudyView';
import { SozelMantikPanel } from './SozelMantikPanel';
import { ParagrafOkumaPanel } from './ParagrafOkumaPanel';
import { LgsTelafiTestPanel } from './LgsTelafiTestPanel';
import { KelimeEslestirmeGame, WordItem } from './KelimeEslestirmeGame';
import { resolveWordDefinition } from '../../data/makaleDictionary';

const StudentEdebiyatPanel = lazyWithRetry(() =>
    import('./StudentEdebiyatPanel').then((m) => ({ default: m.StudentEdebiyatPanel }))
);
import {
    loadMakaleSubmissions,
    fetchMakaleSubmissionsFromFirestore,
    MakaleSubmission
} from '../../data/makaleSubmissionsService';
import { formatClassLabel, isSameStudent } from '../../lib/utils';
import { ModalBackdrop } from '../ui/Modals';
import {
    resolveAlimGradeFromClass,
    toCustomEdebiyatWork,
    toCustomMakaleItem,
} from '../../utils/alimModuleSettingsService';
import {
    MakaleTeacherAssignment,
    subscribeMakaleAssignments,
} from '../../services/alimModuleAssignmentsService';

const normMakaleCls = (c?: string) => String(c || '').replace(/[\s\-_/]/g, '').toLowerCase();

interface StudentMakalePanelProps {
    state: any;
    actions: any;
    initialSection?: string;
}

export function StudentMakalePanel({ state, actions, initialSection }: StudentMakalePanelProps) {
    const [activeSection, setActiveSection] = useState(initialSection || 'makale_okulu');
    const [selectedArticleId, setSelectedArticleId] = useState<number | null>(null);

    useEffect(() => {
        if (initialSection) {
            setActiveSection(initialSection);
            setSelectedArticleId(null);
            setSubView('main');
        }
    }, [initialSection]);

    // Persistent Word Pool (stored by student id in localStorage so words never get lost)
    const storageKey = useMemo(() => {
        const uid = state?.currentUser?.id || state?.currentUser?.username || 'default';
        return `makale_word_pool_${uid}`;
    }, [state?.currentUser?.id, state?.currentUser?.username]);

    const [wordPool, setWordPool] = useState<WordItem[]>(() => {
        try {
            const saved = localStorage.getItem(storageKey);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed;
                }
            }
        } catch (e) {
            console.error("Failed to load word pool from localStorage", e);
        }
        return [
            {
                id: 'w-init-1',
                word: 'İnovasyon',
                meaning: 'Yenilikçilik, yeni yaklaşımlar geliştirme ve uygulama süreci',
                context: 'Teknoloji makalesinden eklendi.',
                addedAt: new Date().toLocaleDateString('tr-TR')
            },
            {
                id: 'w-init-2',
                word: 'Paradigma',
                meaning: 'Belli bir dönemde geçerli olan bilimsel veya düşünsel model, değerler dizisi',
                context: 'Felsefe makalesinden eklendi.',
                addedAt: new Date().toLocaleDateString('tr-TR')
            },
            {
                id: 'w-init-3',
                word: 'Sentez',
                meaning: 'Ayrık parçaları bir araya getirerek yeni bir bütün oluşturma',
                context: 'Edebiyat makalesinden eklendi.',
                addedAt: new Date().toLocaleDateString('tr-TR')
            },
            {
                id: 'w-init-4',
                word: 'Bilişsel',
                meaning: 'Zihinsel süreçler; algılama, hatırlama, öğrenme ve muhakeme ile ilgili',
                context: 'Bilişsel psikoloji metninden eklendi.',
                addedAt: new Date().toLocaleDateString('tr-TR')
            }
        ];
    });

    // Save wordPool to localStorage whenever it changes
    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(wordPool));
        } catch (e) {
            console.error("Failed to save word pool to localStorage", e);
        }
    }, [wordPool, storageKey]);

    // Merge school-custom Kelimelik words matching student's grade without overwriting saved items
    useEffect(() => {
        const customWords = state?.alimModuleSettings?.kelimelik?.customWords;
        if (!Array.isArray(customWords) || customWords.length === 0) return;
        const gradeKey = resolveAlimGradeFromClass(
            state?.currentUser?.classLevel || state?.selectedClass || ''
        );
        const matching = customWords.filter(
            (w: any) => w?.word && w?.meaning && (w.gradeLevel === 'all' || !gradeKey || w.gradeLevel === gradeKey)
        );
        if (matching.length === 0) return;
        setWordPool((prev) => {
            const existing = new Set(prev.map((x) => x.word.toLocaleLowerCase('tr-TR')));
            const additions: WordItem[] = [];
            matching.forEach((w: any) => {
                const key = String(w.word).trim().toLocaleLowerCase('tr-TR');
                if (!existing.has(key)) {
                    existing.add(key);
                    additions.push({
                        id: w.id || `w-school-${key}`,
                        word: String(w.word).trim(),
                        meaning: String(w.meaning).trim(),
                        context: w.context ? String(w.context) : 'Okul Özel Havuzundan eklendi.',
                        addedAt: new Date().toLocaleDateString('tr-TR'),
                    });
                }
            });
            return additions.length > 0 ? [...prev, ...additions] : prev;
        });
    }, [state?.alimModuleSettings?.kelimelik?.customWords, state?.currentUser?.classLevel, state?.selectedClass]);

    // One-time repair for previously saved words whose Turkish circumflex letters (â, î, û) were stripped
    useEffect(() => {
        let active = true;
        import('../../data/edebiyat')
            .then(({ loadAllEdebiyatWorks }) => loadAllEdebiyatWorks())
            .then((works) => {
                if (!active) return;
                const legacyRepairMap = new Map<string, string>();
                works.forEach((w) => {
                    (w.glossary || []).forEach((g) => {
                        const original = (g.term || '').trim();
                        const legacyStripped = original.replace(/[^a-zA-ZğüşıöçĞÜŞİÖÇ]/g, '').trim();
                        if (
                            original &&
                            legacyStripped &&
                            legacyStripped.toLocaleLowerCase('tr-TR') !== original.toLocaleLowerCase('tr-TR')
                        ) {
                            legacyRepairMap.set(legacyStripped.toLocaleLowerCase('tr-TR'), original);
                        }
                    });
                });
                if (legacyRepairMap.size === 0) return;

                setWordPool((prev) => {
                    let changed = false;
                    const seen = new Set<string>();
                    const repaired: WordItem[] = [];
                    for (const item of prev) {
                        const key = (item.word || '').trim().toLocaleLowerCase('tr-TR');
                        const fixedWord = legacyRepairMap.get(key) || item.word;
                        const fixedKey = fixedWord.trim().toLocaleLowerCase('tr-TR');
                        if (fixedWord !== item.word) changed = true;
                        if (seen.has(fixedKey)) {
                            changed = true;
                            continue;
                        }
                        seen.add(fixedKey);
                        repaired.push(fixedWord !== item.word ? { ...item, word: fixedWord } : item);
                    }
                    return changed ? repaired : prev;
                });
            })
            .catch(() => {
                // ignore lazy load errors
            });
        return () => {
            active = false;
        };
    }, [storageKey]);

    const [showAddWordModal, setShowAddWordModal] = useState(false);
    const [manualWord, setManualWord] = useState('');
    const [manualMeaning, setManualMeaning] = useState('');
    
    const schoolId: string = state?.activeSchoolId || 'default';
    const studentId = state?.currentUser?.id || state?.currentUser?.username || '';
    const studentName = state?.currentUser?.name || state?.currentUser?.username || '';
    const studentClassLabel = useMemo(() => {
        const direct = state?.currentUser?.classLevel || state?.selectedClass || '';
        if (direct) return formatClassLabel(direct);
        if (state?.classes && studentName) {
            for (const [cls, list] of Object.entries(state.classes)) {
                if (Array.isArray(list) && list.some(n => isSameStudent(String(n), studentName))) {
                    return formatClassLabel(cls);
                }
            }
        }
        return '';
    }, [state?.currentUser?.classLevel, state?.selectedClass, state?.classes, studentName]);

    // Makale Okulu Filters
    const studentGrade = useMemo(() => {
        const c = String(studentClassLabel || state?.selectedClass || state?.currentUser?.grade || '');
        if (c.includes('5') || c.includes('6')) return 1;
        if (c.includes('7') || c.includes('8')) return 2;
        return 0;
    }, [studentClassLabel, state?.selectedClass, state?.currentUser?.grade]);

    const [selectedWorkshopId, setSelectedWorkshopId] = useState<number>(() => studentGrade || 0);
    const [selectedCategory, setSelectedCategory] = useState<string>('Tümü');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [studentSubmissions, setStudentSubmissions] = useState<MakaleSubmission[]>(() => {
        const all = loadMakaleSubmissions(schoolId);
        return all.filter(s =>
            (studentId && s.studentId === studentId) ||
            (studentName && isSameStudent(s.studentName || '', studentName))
        );
    });
    const [sessionCompletedIds, setSessionCompletedIds] = useState<number[]>([]);

    useEffect(() => {
        let active = true;
        const filterMine = (list: MakaleSubmission[]) =>
            list.filter(
                s =>
                    (!s.schoolId || s.schoolId === schoolId) &&
                    ((studentId && s.studentId === studentId) ||
                        (studentName && isSameStudent(s.studentName || '', studentName)))
            );

        setStudentSubmissions(filterMine(loadMakaleSubmissions(schoolId)));
        void fetchMakaleSubmissionsFromFirestore(schoolId).then(fetched => {
            if (active) setStudentSubmissions(filterMine(fetched));
        });

        const handleUpdate = (e: any) => {
            const raw: MakaleSubmission[] = Array.isArray(e?.detail) ? e.detail : loadMakaleSubmissions(schoolId);
            setStudentSubmissions(filterMine(raw));
        };
        window.addEventListener('makale_submissions_updated', handleUpdate);
        return () => {
            active = false;
            window.removeEventListener('makale_submissions_updated', handleUpdate);
        };
    }, [schoolId, studentId, studentName]);

    const [teacherAssignments, setTeacherAssignments] = useState<MakaleTeacherAssignment[]>([]);
    useEffect(() => {
        return subscribeMakaleAssignments(schoolId, setTeacherAssignments);
    }, [schoolId]);

    const myAssignedMakales = useMemo(() => {
        const myClassNorm = normMakaleCls(studentClassLabel || state?.selectedClass || '');
        return teacherAssignments.filter((asgn) => {
            if (asgn.targetType === 'student' && asgn.targetStudent) {
                return isSameStudent(asgn.targetStudent, studentName);
            }
            const targets =
                asgn.targetClasses && asgn.targetClasses.length > 0
                    ? asgn.targetClasses
                    : asgn.targetClass
                    ? [asgn.targetClass]
                    : [];
            if (targets.length === 0) return true;
            return targets.some((cls) => normMakaleCls(cls) === myClassNorm);
        });
    }, [teacherAssignments, studentClassLabel, state?.selectedClass, studentName]);

    const handleStartTeacherAssignment = (asgn: MakaleTeacherAssignment) => {
        if (asgn.category === 'sozel_mantik') {
            setActiveSection('sozel_mantik');
            setSelectedArticleId(null);
            setSubView('main');
            return;
        }
        if (asgn.category === 'paragraf') {
            setActiveSection('paragraf');
            setSelectedArticleId(null);
            setSubView('main');
            return;
        }
        setActiveSection('makale_okulu');
        setSubView('main');
        if (asgn.articleId) {
            setSelectedArticleId(asgn.articleId);
        }
    };

    const completedArticleIds = useMemo(() => {
        const ids = new Set<number>(sessionCompletedIds);
        studentSubmissions.forEach(s => {
            if (s.articleId) ids.add(s.articleId);
        });
        return Array.from(ids);
    }, [studentSubmissions, sessionCompletedIds]);
    
    // States for Sözel Mantık
    const [logicQIndex, setLogicQIndex] = useState(0);
    const [logicSelectedOption, setLogicSelectedOption] = useState<number | null>(null);
    const [logicIsAnswered, setLogicIsAnswered] = useState(false);
    
    // States for Kelime Egzersizi / LGS
    const [subView, setSubView] = useState<'main' | 'kelime_test' | 'lgs_test'>('main');
    const [lgsSelectedTestType, setLgsSelectedTestType] = useState<'2026_lgs' | 'mebi_lgs' | 'telafi_mantik' | 'all'>('2026_lgs');
    const [lastTelafiResult, setLastTelafiResult] = useState<{ correct: number; total: number; percent: number; testName?: string } | null>(null);

    const makaleCfg = state?.alimModuleSettings?.makaleEdebiyat;
    const studentGradeKey = useMemo(
        () => resolveAlimGradeFromClass(studentClassLabel || state?.selectedClass || state?.currentUser?.grade || ''),
        [studentClassLabel, state?.selectedClass, state?.currentUser?.grade]
    );
    const gradeVis = studentGradeKey ? makaleCfg?.gradeVisibility?.[studentGradeKey] : undefined;
    const allArticles = useMemo(() => {
        const extras = Array.isArray(makaleCfg?.customArticles)
            ? makaleCfg.customArticles.map((entry: any, idx: number) => toCustomMakaleItem(entry, idx))
            : [];
        return extras.length > 0 ? [...ALL_MAKALE_ARTICLES, ...extras] : ALL_MAKALE_ARTICLES;
    }, [makaleCfg?.customArticles]);
    const customEdebiyatItems = useMemo(() => {
        return Array.isArray(makaleCfg?.customEdebiyatWorks)
            ? makaleCfg.customEdebiyatWorks.map((entry: any, idx: number) => toCustomEdebiyatWork(entry, idx))
            : [];
    }, [makaleCfg?.customEdebiyatWorks]);
    const makaleTargetCount = Number(makaleCfg?.makaleTargetCount) > 0 ? Number(makaleCfg.makaleTargetCount) : allArticles.length;
    const sozelMantikTargetCount = Number(makaleCfg?.sozelMantikTargetCount) > 0 ? Number(makaleCfg.sozelMantikTargetCount) : 20;
    const edebiyatTargetCount = Number(makaleCfg?.edebiyatTargetCount) > 0 ? Number(makaleCfg.edebiyatTargetCount) : 18;
    const totalEdebiyatCount = 72 + customEdebiyatItems.length;

    const allSections = [
        { id: 'makale_okulu', title: 'Makale Okulu', icon: BookOpen, desc: 'Akademik makaleler ve analizler' },
        { id: 'edebiyat_kosesi', title: 'Edebiyat Köşesi', icon: Feather, desc: `${totalEdebiyatCount} klasik eser, senaryo ve ilham atölyesi` },
        { id: 'paragraf', title: 'Paragraf Okuma', icon: Book, desc: 'Soru tipleri ve anlam çözümleme' },
        { id: 'sozel_mantik', title: 'Sözel Mantık', icon: Brain, desc: 'Mantık ve muhakeme gelişimi' },
        { id: 'kelime_defteri', title: 'Sözcük Havuzu', icon: Edit3, desc: 'Kavramlar ve aralıklı tekrar' },
        { id: 'lgs_antrenoru', title: 'LGS Antrenörü', icon: Target, desc: 'Yeni nesil paragraf soruları' },
        { id: 'gelisim_analizi', title: 'Gelişim Analizi', icon: BarChart2, desc: 'Makale DNA ve analiz' },
        { id: 'gorevler', title: 'Rozetler', icon: Award, desc: 'Kazanımlar ve ödüller' }
    ];
    const sections = allSections.filter((sec) => {
        if (!gradeVis) return true;
        if (sec.id === 'makale_okulu' && gradeVis.makale === false) return false;
        if (sec.id === 'sozel_mantik' && gradeVis.sozelMantik === false) return false;
        if (sec.id === 'edebiyat_kosesi' && gradeVis.edebiyat === false) return false;
        return true;
    });

    useEffect(() => {
        if (sections.length > 0 && !sections.some((s) => s.id === activeSection)) {
            setActiveSection(sections[0].id);
        }
    }, [gradeVis?.makale, gradeVis?.sozelMantik, gradeVis?.edebiyat]);

    const badges = [
        { title: 'Çırak (Bronz)', desc: 'Makale bölümü tamamlandı', achieved: true, color: 'text-amber-600', bg: 'bg-amber-100' },
        { title: 'Kalfa (Gümüş)', desc: 'Sözel mantık tamamlandı', achieved: false, color: 'text-slate-400', bg: 'bg-slate-100' },
        { title: 'Usta (Altın)', desc: 'Paragraf bölümü tamamlandı', achieved: false, color: 'text-amber-400', bg: 'bg-amber-50' },
        { title: 'Uzman (Platin)', desc: 'Tüm bölümler tamamlandı', achieved: false, color: 'text-emerald-400', bg: 'bg-emerald-50' },
    ];

    const handleWordClick = (word: string, contextSentence?: string, articleTitle?: string) => {
        const cleanWord = word
            .replace(/[^\p{L}\s'-]/gu, '')
            .replace(/\s+/g, ' ')
            .replace(/^[\s'-]+|[\s'-]+$/g, '')
            .trim();
        if (!cleanWord || cleanWord.length < 2) return;

        const exists = wordPool.some(w => w.word.toLocaleLowerCase('tr-TR') === cleanWord.toLocaleLowerCase('tr-TR'));
        if (exists) {
            actions?.showToast?.(`"${cleanWord}" zaten sözcük havuzunuzda kayıtlı.`, 'info');
            return;
        }

        const meaning = resolveWordDefinition(cleanWord, contextSentence);
        const capitalized = cleanWord.charAt(0).toLocaleUpperCase('tr-TR') + cleanWord.slice(1);
        const newItem: WordItem = {
            id: `w-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            word: capitalized,
            meaning: meaning,
            context: articleTitle ? `"${articleTitle}" makalesinden eklendi.` : 'Makaleden eklendi.',
            addedAt: new Date().toLocaleDateString('tr-TR')
        };

        setWordPool(prev => [newItem, ...prev]);
        actions?.showToast?.(`"${capitalized}" sözcük havuzunuza eklendi!`, 'success');
    };

    const handleDeleteWord = (id: string, wordName: string) => {
        setWordPool(prev => prev.filter(w => w.id !== id));
        actions?.showToast?.(`"${wordName}" havuzdan çıkarıldı.`, 'info');
    };

    const handleAddManualWord = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const trimmed = manualWord.trim();
        if (!trimmed) return;

        const exists = wordPool.some(w => w.word.toLocaleLowerCase('tr-TR') === trimmed.toLocaleLowerCase('tr-TR'));
        if (exists) {
            actions?.showToast?.(`"${trimmed}" zaten sözcük havuzunuzda mevcut.`, 'info');
            return;
        }

        const meaning = manualMeaning.trim() || resolveWordDefinition(trimmed);
        const capitalized = trimmed.charAt(0).toLocaleUpperCase('tr-TR') + trimmed.slice(1);
        const newItem: WordItem = {
            id: `w-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            word: capitalized,
            meaning: meaning,
            context: 'Öğrenci tarafından eklendi.',
            addedAt: new Date().toLocaleDateString('tr-TR')
        };

        setWordPool(prev => [newItem, ...prev]);
        setManualWord('');
        setManualMeaning('');
        setShowAddWordModal(false);
        actions?.showToast?.(`"${capitalized}" sözcük havuzunuza eklendi!`, 'success');
    };

    const handleAddSampleWords = () => {
        const samples: WordItem[] = [
            { id: `w-${Date.now()}-1`, word: 'İnovasyon', meaning: 'Yenilikçilik, yeni yaklaşımlar geliştirme ve uygulama süreci', context: 'Teknoloji makalesinden eklendi.', addedAt: new Date().toLocaleDateString('tr-TR') },
            { id: `w-${Date.now()}-2`, word: 'Paradigma', meaning: 'Belli bir dönemde geçerli olan bilimsel veya düşünsel model', context: 'Felsefe makalesinden eklendi.', addedAt: new Date().toLocaleDateString('tr-TR') },
            { id: `w-${Date.now()}-3`, word: 'Sentez', meaning: 'Ayrık parçaları bir araya getirerek yeni bir bütün oluşturma', context: 'Edebiyat makalesinden eklendi.', addedAt: new Date().toLocaleDateString('tr-TR') },
            { id: `w-${Date.now()}-4`, word: 'Bilişsel', meaning: 'Zihinsel süreçler; algılama, hatırlama ve öğrenme ile ilgili', context: 'Psikoloji makalesinden eklendi.', addedAt: new Date().toLocaleDateString('tr-TR') },
            { id: `w-${Date.now()}-5`, word: 'Empirik', meaning: 'Deneye, gözleme ve pratik tecrübeye dayalı bilimsel veri', context: 'Bilimsel araştırma metninden eklendi.', addedAt: new Date().toLocaleDateString('tr-TR') }
        ];

        setWordPool(prev => {
            const existingWords = new Set(prev.map(w => w.word.toLocaleLowerCase('tr-TR')));
            const toAdd = samples.filter(s => !existingWords.has(s.word.toLocaleLowerCase('tr-TR')));
            if (toAdd.length === 0) {
                actions?.showToast?.('Örnek kelimeler zaten havuzunuzda ekli.', 'info');
                return prev;
            }
            actions?.showToast?.(`${toAdd.length} örnek akademik kelime eklendi.`, 'success');
            return [...toAdd, ...prev];
        });
    };

    const handleCompleteArticle = (articleId: number) => {
        setSessionCompletedIds(prev => (prev.includes(articleId) ? prev : [...prev, articleId]));
    };

    // Categories collected from all articles in specific order
    const allCategories = useMemo(() => {
        const preferredOrder = ['Tümü', 'Bilim', 'Tarih', 'Teknoloji', 'Sanat', 'Coğrafya', 'Edebiyat'];
        const cats = Array.from(new Set(allArticles.map(a => a.category)));
        const sorted = preferredOrder.filter(c => c === 'Tümü' || cats.includes(c));
        // Add any remaining categories if not in preferred order
        cats.forEach(c => {
            if (!sorted.includes(c)) sorted.push(c);
        });
        return sorted;
    }, [allArticles]);

    // Filtered articles
    const filteredArticles = useMemo(() => {
        return allArticles.filter(article => {
            // Workshop filter
            if (selectedWorkshopId !== 0 && article.workshopId !== selectedWorkshopId) {
                return false;
            }
            // Category filter
            if (selectedCategory !== 'Tümü' && article.category !== selectedCategory) {
                return false;
            }
            // Search query
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase();
                const matchesTitle = article.title.toLowerCase().includes(query);
                const matchesSkills = article.skills.some(s => s.toLowerCase().includes(query));
                const matchesCat = article.category.toLowerCase().includes(query);
                const matchesText = article.text.toLowerCase().includes(query);
                if (!matchesTitle && !matchesSkills && !matchesCat && !matchesText) {
                    return false;
                }
            }
            return true;
        });
    }, [allArticles, selectedWorkshopId, selectedCategory, searchQuery]);

    const selectedArticle = useMemo(() => {
        return allArticles.find(a => a.id === selectedArticleId) || null;
    }, [allArticles, selectedArticleId]);

    const renderMakaleOkulu = () => {
        if (selectedArticle) {
            return (
                <MakaleStudyView
                    article={selectedArticle}
                    onBack={() => setSelectedArticleId(null)}
                    onAddWord={handleWordClick}
                    onCompleteArticle={handleCompleteArticle}
                    currentUser={state?.currentUser}
                    schoolId={schoolId}
                    studentClassOverride={studentClassLabel}
                />
            );
        }

        return (
            <div className="space-y-6">
                {/* Header & Workshop Banner */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                                <BookOpen className="text-emerald-600 w-7 h-7" /> Makale Okulu
                            </h2>
                            <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-black rounded-full">
                                {allArticles.length} Makale
                            </span>
                        </div>
                        <p className="text-slate-500 font-medium text-sm mt-1">
                            5-6. Sınıf ve 7-8. Sınıf müfredatına uygun analitik okuma atölyeleri. (2 Atölye, {allArticles.length} Makale)
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {(!gradeVis || gradeVis.edebiyat !== false) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveSection('edebiyat_kosesi');
                                    setSelectedArticleId(null);
                                    setSubView('main');
                                }}
                                className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-4 py-2.5 rounded-2xl border border-emerald-200 transition-colors whitespace-nowrap cursor-pointer"
                            >
                                <Feather className="w-4 h-4" />
                                <span>Edebiyat Köşesi ({totalEdebiyatCount} Eser)</span>
                            </button>
                        )}
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 bg-slate-50 px-4 py-2.5 rounded-2xl border border-slate-100">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>Tamamlanan: {completedArticleIds.length} / {makaleTargetCount}</span>
                        </div>
                    </div>
                </div>

                {/* Workshop Selection Tabs (shown only when multiple workshops exist) */}
                {WORKSHOPS.length > 1 && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <button
                            onClick={() => setSelectedWorkshopId(0)}
                            className={`p-4 rounded-2xl border text-left transition-all ${
                                selectedWorkshopId === 0
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                            }`}
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-xs font-bold uppercase tracking-wider opacity-80">Tüm Müfredat</span>
                                <span className={`text-xs px-2 py-0.5 rounded font-black ${selectedWorkshopId === 0 ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
                                    {allArticles.length} Makale
                                </span>
                            </div>
                            <h4 className="font-black text-base">Tüm Makaleler</h4>
                            <p className={`text-xs mt-1 line-clamp-1 ${selectedWorkshopId === 0 ? 'text-emerald-100' : 'text-slate-500'}`}>
                                Tüm bilimsel, edebi ve analitik metinler
                            </p>
                        </button>

                        {WORKSHOPS.map((ws) => (
                            <button
                                key={ws.id}
                                onClick={() => setSelectedWorkshopId(ws.id)}
                                className={`p-4 rounded-2xl border text-left transition-all ${
                                    selectedWorkshopId === ws.id
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                                }`}
                            >
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-xs font-bold uppercase tracking-wider opacity-80">Atölye {ws.id}</span>
                                    <span className={`text-xs px-2 py-0.5 rounded font-black ${selectedWorkshopId === ws.id ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
                                        {ws.articleCount} Makale
                                    </span>
                                </div>
                                <h4 className="font-black text-base line-clamp-1">{ws.shortTitle}</h4>
                                <p className={`text-xs mt-1 line-clamp-1 ${selectedWorkshopId === ws.id ? 'text-emerald-100' : 'text-slate-500'}`}>
                                    {ws.description}
                                </p>
                            </button>
                        ))}
                    </div>
                )}

                {/* Search and Category Filters */}
                <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                    <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Makale başlığı, kategori veya kavram ara (örn: Göbeklitepe, Mimar Sinan, Nanoteknoloji)..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm font-medium focus:border-emerald-500 outline-none shadow-sm"
                        />
                    </div>

                    <div className="flex overflow-x-auto gap-2 pb-1 scrollbar-hide">
                        {allCategories.map(cat => (
                            <button 
                                key={cat} 
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                                    selectedCategory === cat 
                                        ? 'bg-slate-900 text-white shadow-sm' 
                                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Articles Grid */}
                {filteredArticles.length === 0 ? (
                    <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-3">
                        <Search className="w-12 h-12 text-slate-300 mx-auto" />
                        <h4 className="font-bold text-slate-700 text-base">Aramanıza uygun makale bulunamadı</h4>
                        <p className="text-xs text-slate-500">Lütfen filtreleri veya arama kelimesini değiştirin.</p>
                        <button
                            onClick={() => { setSelectedWorkshopId(0); setSelectedCategory('Tümü'); setSearchQuery(''); }}
                            className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors inline-block"
                        >
                            Filtreleri Temizle
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
                        {filteredArticles.map(article => {
                            const isCompleted = completedArticleIds.includes(article.id);
                            return (
                                <div 
                                    key={article.id} 
                                    className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all group flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex justify-between items-start mb-3 gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 text-xs font-black rounded-lg border border-emerald-100">
                                                    {article.workshopId === 1 ? 'Atölye 1 (5-6. Sınıf)' : 'Atölye 2 (7-8. Sınıf)'} • #{article.articleNumber}
                                                </span>
                                                <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-bold rounded-lg">
                                                    {article.category}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
                                                    <Clock className="w-3 h-3" /> {article.duration} dk
                                                </span>
                                                <span className={`flex items-center gap-1 text-xs font-black px-2.5 py-0.5 rounded-lg ${
                                                    isCompleted 
                                                        ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' 
                                                        : 'text-amber-700 bg-amber-50 border border-amber-200'
                                                }`}>
                                                    {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                                                    {isCompleted ? 'Tamamlandı' : article.difficulty}
                                                </span>
                                            </div>
                                        </div>

                                        <h3 className="font-black text-lg text-slate-900 leading-snug mb-2 group-hover:text-emerald-600 transition-colors">
                                            {article.title}
                                        </h3>

                                        <p className="text-xs text-slate-500 font-medium line-clamp-2 mb-4 leading-relaxed">
                                            {article.text}
                                        </p>

                                        <div className="flex flex-wrap gap-1.5 mb-6">
                                            {article.skills.map((s, i) => (
                                                <span key={i} className="text-2xs font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                                                    #{s}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <button 
                                        onClick={() => setSelectedArticleId(article.id)}
                                        className={`w-full py-3 rounded-xl font-bold text-sm flex justify-center items-center gap-2 transition-all shadow-sm ${
                                            isCompleted 
                                                ? 'bg-emerald-600 text-white hover:bg-emerald-700' 
                                                : 'bg-slate-900 text-white hover:bg-emerald-600'
                                        }`}
                                    >
                                        <span>{isCompleted ? 'Tekrar Çözümle & İncele' : 'Makaleyi ve Analizi Başlat'}</span>
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    };


    const renderParagraf = () => {
        return <ParagrafOkumaPanel />;
    };

    const renderSozelMantik = () => {
        return (
            <SozelMantikPanel
                schoolId={schoolId}
                studentId={studentId}
                studentName={studentName}
                targetQuestionCount={sozelMantikTargetCount}
            />
        );
    };

    const renderWordPool = () => {
        if (subView === 'kelime_test') {
            return (
                <KelimeEslestirmeGame 
                    wordPool={wordPool}
                    onBack={() => setSubView('main')}
                    onAddSampleWords={handleAddSampleWords}
                    showToast={actions?.showToast}
                />
            );
        }
        
        return (
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                            <Edit3 className="text-emerald-600" /> Sözcük Havuzu
                        </h2>
                        <p className="text-sm text-slate-500 mt-1">
                            Makalelerden kaydettiğiniz kavramlar ve anlamları. ({wordPool.length} Sözcük)
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <button 
                            id="btn-open-add-word"
                            onClick={() => setShowAddWordModal(true)}
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer border border-emerald-100"
                        >
                            <Plus className="w-4 h-4" /> Kelime Ekle
                        </button>
                        {wordPool.length < 5 && (
                            <button 
                                id="btn-load-sample-words"
                                onClick={handleAddSampleWords}
                                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer"
                            >
                                <PlusCircle className="w-4 h-4" /> Örnekleri Yükle
                            </button>
                        )}
                    </div>
                </div>

                {/* Banner with Spaced Repetition and Test CTA */}
                <div className="bg-gradient-to-r from-emerald-900 via-teal-850 to-teal-800 text-white rounded-3xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-md border border-emerald-700/50">
                    <div className="space-y-1.5 max-w-xl">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-700/70 text-emerald-200 text-xs font-bold uppercase tracking-wider">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            Aralıklı Tekrar & Eşleştirme Egzersizi
                        </div>
                        <h3 className="text-xl font-bold text-white">Havuzunuzdaki Kelimeleri Test Edin</h3>
                        <p className="text-sm text-emerald-200">
                            Öğrendiğiniz sözcüklerin kalıcı hafızaya aktarılması için anlam eşleştirme egzersizini tamamlayın.
                        </p>
                    </div>
                    <button 
                        id="btn-start-kelime-test"
                        onClick={() => setSubView('kelime_test')} 
                        className="bg-amber-400 hover:bg-amber-300 text-slate-950 px-7 py-3.5 rounded-2xl font-black text-sm transition-all shadow-lg hover:shadow-xl active:scale-95 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                        Teste Başla ({wordPool.length})
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>

                {/* Modal for adding word manually */}
                {showAddWordModal && (
                    <ModalBackdrop onClose={() => setShowAddWordModal(false)} className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <PlusCircle className="w-5 h-5 text-emerald-600" /> Yeni Sözcük Ekle
                                </h3>
                                <button 
                                    onClick={() => setShowAddWordModal(false)}
                                    className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <form onSubmit={handleAddManualWord} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 mb-1">Kelime</label>
                                    <input 
                                        type="text"
                                        value={manualWord}
                                        onChange={(e) => {
                                            const w = e.target.value;
                                            setManualWord(w);
                                            // Suggest auto definition from dictionary
                                            if (!manualMeaning.trim() || manualMeaning === resolveWordDefinition(manualWord)) {
                                                const autoDef = resolveWordDefinition(w);
                                                if (autoDef && !autoDef.startsWith('Akademik metin')) {
                                                    setManualMeaning(autoDef);
                                                }
                                            }
                                        }}
                                        placeholder="Örn: Paradigma"
                                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold text-slate-800 text-sm"
                                        required
                                        autoFocus
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 mb-1">Anlamı</label>
                                    <textarea 
                                        rows={3}
                                        value={manualMeaning}
                                        onChange={(e) => setManualMeaning(e.target.value)}
                                        placeholder="Kelimenin anlamını yazın..."
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-700"
                                        required
                                    />
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2">
                                    <button 
                                        type="button"
                                        onClick={() => setShowAddWordModal(false)}
                                        className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-sm cursor-pointer"
                                    >
                                        İptal
                                    </button>
                                    <button 
                                        type="submit"
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-sm cursor-pointer"
                                    >
                                        Havuzuma Ekle
                                    </button>
                                </div>
                            </form>
                        </div>
                    </ModalBackdrop>
                )}

                {/* Words Grid */}
                {wordPool.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-3xl p-12 flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 mb-1">
                            <Edit3 className="w-8 h-8" />
                        </div>
                        <h4 className="text-lg font-bold text-slate-800">Sözcük Havuzunuz Boş</h4>
                        <p className="text-slate-500 text-sm max-w-md">
                            Makale okurken bilmediğiniz veya önemli gördüğünüz kelimelerin üzerine tıklayarak havuzunuza ekleyebilirsiniz.
                        </p>
                        <div className="pt-2">
                            <button
                                onClick={handleAddSampleWords}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-bold text-sm shadow-sm cursor-pointer"
                            >
                                Örnek Akademik Kelimeleri Yükle
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {wordPool.map((w) => (
                            <div 
                                key={w.id} 
                                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group relative"
                            >
                                <button
                                    onClick={() => handleDeleteWord(w.id, w.word)}
                                    title="Havuzdan kaldır"
                                    className="absolute top-4 right-4 p-1.5 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>

                                <div className="space-y-2 pr-6">
                                    <div className="flex items-center gap-2">
                                        <h4 className="font-bold text-slate-900 text-lg">{w.word}</h4>
                                    </div>
                                    <p className="text-sm text-slate-700 font-medium leading-snug">
                                        {w.meaning}
                                    </p>
                                </div>

                                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                                    <span className="truncate max-w-[180px]">{w.context || 'Makaleden eklendi.'}</span>
                                    <span>{w.addedAt}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    const renderLGSCoach = () => {
        if (subView === 'lgs_test') {
            return (
                <LgsTelafiTestPanel 
                    initialTestType={lgsSelectedTestType}
                    onBack={() => setSubView('main')}
                    showToast={actions?.showToast}
                    onComplete={(score) => {
                        setLastTelafiResult(score);
                    }}
                />
            );
        }

        return (
            <div className="space-y-6">
                {/* Header Banner - Calm, clean, light card matching project theme */}
                <div className="bg-white border border-gray-200 p-6 sm:p-7 rounded-2xl shadow-2xs relative overflow-hidden">
                    <div className="space-y-2 max-w-3xl">
                        <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-100 rounded-full text-xs font-bold text-slate-700">
                            <Target size={14} className="text-emerald-600" />
                            Makale Okulu • LGS Türkçe & MEBİ Deneme Antrenörü
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                            2026 LGS & MEBİ Türkçe Deneme Simülatörü
                        </h2>
                        <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                            LGS 2026 sınav formatına ve MEBİ platformuna tam uyumlu <strong>10'ar soruluk 10 LGS denemesi</strong> ve <strong>10'ar soruluk 10 MEBİ denemesi</strong>. Her testte en az 1-2 grafik/tablo sorusu ve ayrıntılı çözüm taktikleri yer alır.
                        </p>
                    </div>
                </div>

                {lastTelafiResult && (
                    <div className="bg-white border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xs">
                        <div className="flex items-center gap-3.5">
                            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
                                <Award className="w-6 h-6" />
                            </div>
                            <div>
                                <h4 className="font-bold text-slate-900 text-sm">
                                    {lastTelafiResult.testName || 'Son Deneme Sınavı Tamamlandı'}
                                </h4>
                                <p className="text-xs text-emerald-700 font-medium">
                                    Skor: {lastTelafiResult.correct} / {lastTelafiResult.total} Doğru (%{lastTelafiResult.percent} Başarı) • +50 LGS Antrenör Puanı
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => setSubView('lgs_test')}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shrink-0 cursor-pointer shadow-2xs"
                        >
                            Tekrar Çöz / İncele
                        </button>
                    </div>
                )}

                {/* Test Selection Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* 1. 2026 LGS Türkçe Yeni Nesil */}
                    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between space-y-4 group">
                        <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 font-bold text-xs rounded-full border border-emerald-200 flex items-center gap-1.5">
                                    <Sparkles size={12} className="text-emerald-600" />
                                    10 Deneme Sınavı
                                </span>
                                <span className="text-xs font-bold text-slate-400">100 Soru</span>
                            </div>
                            <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-600 transition-colors">
                                2026 LGS Türkçe Denemeleri
                            </h3>
                            <p className="text-xs text-slate-500 leading-relaxed">
                                Çift metin, infografik, okuma maratonu verileri ve sözel mantık odaklı 10 test. Her testte grafik soruları bulunur.
                            </p>
                        </div>

                        <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-500">10'ar Soru • 15 Dk</span>
                            <button
                                onClick={() => {
                                    setLgsSelectedTestType('2026_lgs');
                                    setSubView('lgs_test');
                                }}
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                            >
                                Testleri Aç <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>

                    {/* 2. MEBİ LGS Türkçe Denemesi */}
                    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between space-y-4 group">
                        <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 font-bold text-xs rounded-full border border-emerald-200 flex items-center gap-1.5">
                                    <BookOpen size={12} className="text-emerald-600" />
                                    10 Deneme Sınavı
                                </span>
                                <span className="text-xs font-bold text-slate-400">100 Soru</span>
                            </div>
                            <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-600 transition-colors">
                                MEBİ LGS Türkçe Denemeleri
                            </h3>
                            <p className="text-xs text-slate-500 leading-relaxed">
                                MEBİ Bireysel Öğrenme Platformu formatında beceri temelli, grafik ve süreç odaklı 10 test. Her testte grafik soruları bulunur.
                            </p>
                        </div>

                        <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-500">10'ar Soru • 15 Dk</span>
                            <button
                                onClick={() => {
                                    setLgsSelectedTestType('mebi_lgs');
                                    setSubView('lgs_test');
                                }}
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                            >
                                Testleri Aç <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>

                    {/* 3. Sözel Mantık & Telafi Testi */}
                    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between space-y-4 group">
                        <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="px-2.5 py-0.5 bg-amber-50 text-amber-700 font-bold text-xs rounded-full border border-amber-200 flex items-center gap-1.5">
                                    <Target size={12} className="text-amber-600" />
                                    Özel Telafi
                                </span>
                                <span className="text-xs font-bold text-slate-400">10 Soru</span>
                            </div>
                            <h3 className="text-base font-black text-slate-900 group-hover:text-amber-600 transition-colors">
                                Sözel Mantık Telafi Testi
                            </h3>
                            <p className="text-xs text-slate-500 leading-relaxed">
                                Sıralama, grup eşleştirme, akıl yürütme ve çıkarım eksikliklerini kapatmaya yönelik özel telafi denemesi.
                            </p>
                        </div>

                        <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-500">10 Soru • Telafi Puanlı</span>
                            <button
                                onClick={() => {
                                    setLgsSelectedTestType('telafi_mantik');
                                    setSubView('lgs_test');
                                }}
                                className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                            >
                                Teste Başla <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderGelisimAnalizi = () => {
        const recentSubs = studentSubmissions.slice(0, 6).reverse();
        const failedSubs = studentSubmissions.filter(s => !s.isPassed);
        const totalFailed = failedSubs.length;
        const distractorMap = new Map<string, number>();
        failedSubs.forEach(s => {
            const label = s.distractorType || 'Çeldirici Tuzağı';
            distractorMap.set(label, (distractorMap.get(label) || 0) + 1);
        });
        const distractorEntries = Array.from(distractorMap.entries()).sort((a, b) => b[1] - a[1]);

        return (
            <div className="space-y-6">
                <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                    <BarChart2 className="text-emerald-600" /> Gelişim Analizi
                </h2>
                {studentSubmissions.length === 0 ? (
                    <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
                        <BarChart2 className="w-10 h-10 text-slate-300 mx-auto" />
                        <h3 className="text-base font-bold text-slate-700">Henüz Makale Analiz Verisi Oluşmadı</h3>
                        <p className="text-xs text-slate-500">
                            Makale Okulu bölümünden makaleleri okuyup 10 adımlı analiz ve test sorusunu çözdükçe gelişim grafiğiniz burada görünecektir.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                            <h3 className="text-lg font-bold text-slate-800 mb-6">Makale Çözüm & Başarı Grafiği (Son {recentSubs.length} Makale)</h3>
                            <div className="h-48 flex items-end justify-between gap-3 px-2">
                                {recentSubs.map((s) => {
                                    const score = s.teacherReview?.score ?? s.workspaceInput?.aiScore ?? (s.isPassed ? 100 : 50);
                                    const pct = Math.max(12, Math.min(100, score));
                                    return (
                                        <div key={s.id} className="flex-1 flex flex-col items-center h-full justify-end gap-1.5">
                                            <span className="text-[11px] font-black text-emerald-700">%{pct}</span>
                                            <div className="w-full h-36 bg-emerald-50 rounded-t-lg relative overflow-hidden">
                                                <div
                                                    className={`absolute bottom-0 w-full rounded-t-lg transition-all ${s.isPassed ? 'bg-emerald-600' : 'bg-amber-500'}`}
                                                    style={{ height: `${pct}%` }}
                                                ></div>
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-500 truncate max-w-full" title={s.articleTitle}>
                                                #{s.articleId}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                            <h3 className="text-lg font-bold text-slate-800 mb-6">Çeldirici & Hata Dağılımı</h3>
                            {totalFailed === 0 ? (
                                <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-1">
                                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                                    <div className="text-sm font-bold text-emerald-900">Hiç Çeldirici Hatası Yok!</div>
                                    <div className="text-xs text-emerald-700">Çözdüğünüz {studentSubmissions.length} makalenin tamamında doğru şıkka ulaştınız.</div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {distractorEntries.map(([label, count]) => {
                                        const pct = Math.round((count / totalFailed) * 100);
                                        return (
                                            <div key={label}>
                                                <div className="flex justify-between text-sm font-bold mb-1">
                                                    <span className="text-slate-600">{label}</span>
                                                    <span className="text-slate-800">{count} Hata (%{pct})</span>
                                                </div>
                                                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                                    <div className="bg-amber-500 h-full" style={{ width: `${pct}%` }}></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const renderBadges = () => (
        <div className="space-y-6">
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <Award className="text-amber-500" /> Görevler ve Rozetler
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {badges.map((b, i) => (
                    <div key={i} className={`p-6 rounded-2xl border ${b.achieved ? 'bg-white border-amber-200 shadow-sm' : 'bg-slate-50 border-slate-200 opacity-60'}`}>
                        <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-4 ${b.bg} ${b.color}`}>
                            <Award className="w-8 h-8" />
                        </div>
                        <h3 className="text-center font-bold text-slate-800 mb-1">{b.title}</h3>
                        <p className="text-center text-sm text-slate-500">{b.desc}</p>
                    </div>
                ))}
            </div>
        </div>
    );

    const renderContent = () => {
        switch(activeSection) {
            case 'makale_okulu': return renderMakaleOkulu();
            case 'edebiyat_kosesi': return (
                <Suspense fallback={<div className="p-10 text-center text-sm font-bold text-slate-400">Edebiyat Köşesi yükleniyor...</div>}>
                    <StudentEdebiyatPanel
                        schoolId={schoolId}
                        studentId={studentId}
                        studentName={studentName}
                        studentClassLabel={studentClassLabel}
                        onAddWord={handleWordClick}
                        showToast={actions?.showToast}
                        customWorks={customEdebiyatItems}
                        targetWorksCount={edebiyatTargetCount}
                    />
                </Suspense>
            );
            case 'paragraf': return renderParagraf();
            case 'sozel_mantik': return renderSozelMantik();
            case 'kelime_defteri': return renderWordPool();
            case 'gorevler': return renderBadges();
            case 'lgs_antrenoru': return renderLGSCoach();
            case 'gelisim_analizi': return renderGelisimAnalizi();
            default: return null;
        }
    };

    return (
        <div className="flex flex-col h-full gap-6">
            {/* Top Horizontal Navigation */}
            <div className="w-full bg-white rounded-3xl border border-slate-100 shadow-sm p-3.5">
                <div className="flex flex-wrap gap-2">
                    {sections.map(section => (
                        <button
                            key={section.id}
                            type="button"
                            onClick={() => {
                                setActiveSection(section.id);
                                setSelectedArticleId(null);
                                setSubView('main');
                            }}
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl whitespace-nowrap transition-all cursor-pointer ${
                                activeSection === section.id
                                    ? 'bg-emerald-600 text-white shadow-md'
                                    : section.id === 'edebiyat_kosesi'
                                    ? 'bg-emerald-50/70 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                            }`}
                        >
                            <section.icon className={`w-4 h-4 ${activeSection === section.id ? 'text-white' : ''}`} />
                            <span className="font-bold text-sm">{section.title}</span>
                            {section.id === 'edebiyat_kosesi' && (
                                <span
                                    className={`text-[11px] font-black px-1.5 py-0.5 rounded-md tabular-nums ${
                                        activeSection === section.id
                                            ? 'bg-white/20 text-white'
                                            : 'bg-emerald-100 text-emerald-700'
                                    }`}
                                >
                                    {totalEdebiyatCount}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>
            
            {myAssignedMakales.length > 0 && selectedArticleId === null && (
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-3xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-emerald-900 flex items-center gap-2">
                            <Target className="w-4 h-4 text-emerald-600" />
                            Öğretmenimin Atadığı Çalışmalar ({myAssignedMakales.length})
                        </h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {myAssignedMakales.map((asgn) => {
                            const done = asgn.articleId ? completedArticleIds.includes(asgn.articleId) : false;
                            return (
                                <div
                                    key={asgn.id}
                                    className="bg-white rounded-2xl border border-emerald-100 p-3.5 flex flex-col justify-between gap-2.5 shadow-xs"
                                >
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                                {asgn.category === 'sozel_mantik'
                                                    ? 'Sözel Mantık'
                                                    : asgn.category === 'paragraf'
                                                    ? 'Paragraf'
                                                    : 'Makale Analizi'}
                                            </span>
                                            {done && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                                                    <CheckCircle2 className="w-3 h-3" /> Tamamlandı
                                                </span>
                                            )}
                                            {asgn.dueDate && (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 tabular-nums">
                                                    <Calendar className="w-3 h-3" />
                                                    {new Date(asgn.dueDate).toLocaleDateString('tr-TR')}
                                                </span>
                                            )}
                                        </div>
                                        <h4 className="text-xs font-extrabold text-slate-900 leading-snug">
                                            {asgn.title}
                                        </h4>
                                        {asgn.articleTitle && (
                                            <p className="text-[11px] text-slate-500 truncate">
                                                Metin: {asgn.articleTitle}
                                            </p>
                                        )}
                                        {asgn.customInstructions && (
                                            <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2 py-1 line-clamp-2">
                                                {asgn.customInstructions}
                                            </p>
                                        )}
                                        {asgn.customQuestions && asgn.customQuestions.length > 0 && (
                                            <div className="text-[10px] text-emerald-700 font-semibold">
                                                +{asgn.customQuestions.length} Öğretmen Sorusu
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleStartTeacherAssignment(asgn)}
                                        className="w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                                    >
                                        Çalışmaya Başla <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="flex-1 min-w-0">
                {renderContent()}
            </div>
        </div>
    );
}
