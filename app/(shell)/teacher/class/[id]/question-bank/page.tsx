"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  BankQuestion,
  BankQuestionCreatePayload,
  QuestionDifficulty,
  QuestionType,
  questionBankApi,
} from "@/lib/question-bank-api";
import { Skill, skillApi } from "@/lib/skill-api";
import { contentGapApi } from "@/lib/content-gap-api";
import { ClassPageHeader } from "@/components/shared/ClassPageHeader";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Database,
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  Check,
  CheckSquare,
  CircleDot,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  X,
  Layers,
  RefreshCw,
  FileText,
  Folder,
  ArrowLeft,
  HelpCircle,
  BookOpen,
  PenLine,
  Info,
} from "lucide-react";


// Bloom Cognitive Taxonomy Configuration (for assessment questions)
const DIFFICULTY_CONFIG: Record<
  string,
  { label: string; badgeBg: string; badgeText: string; description: string }
> = {
  REMEMBER: {
    label: "Remember",
    badgeBg: "bg-slate-100",
    badgeText: "text-slate-700 border-slate-300",
    description: "Recall & Syntax",
  },
  UNDERSTAND: {
    label: "Understand",
    badgeBg: "bg-blue-50",
    badgeText: "text-blue-700 border-blue-200",
    description: "Comprehension & Tracing",
  },
  APPLY: {
    label: "Apply",
    badgeBg: "bg-emerald-50",
    badgeText: "text-emerald-700 border-emerald-200",
    description: "Implementation & Problem Solving",
  },
  ANALYZE: {
    label: "Analyze",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700 border-purple-200",
    description: "Optimization & Diagnostics",
  },
  // Backward compatibility mappings
  NO_EXPERIENCE: {
    label: "Remember",
    badgeBg: "bg-slate-100",
    badgeText: "text-slate-700 border-slate-300",
    description: "Recall & Syntax",
  },
  NOVICE: {
    label: "Remember",
    badgeBg: "bg-slate-100",
    badgeText: "text-slate-700 border-slate-300",
    description: "Recall & Syntax",
  },
  BASIC: {
    label: "Understand",
    badgeBg: "bg-blue-50",
    badgeText: "text-blue-700 border-blue-200",
    description: "Comprehension & Tracing",
  },
  BEGINNER: {
    label: "Understand",
    badgeBg: "bg-blue-50",
    badgeText: "text-blue-700 border-blue-200",
    description: "Comprehension & Tracing",
  },
  INTERMEDIATE: {
    label: "Apply",
    badgeBg: "bg-emerald-50",
    badgeText: "text-emerald-700 border-emerald-200",
    description: "Implementation & Problem Solving",
  },
  COMPETENT: {
    label: "Apply",
    badgeBg: "bg-emerald-50",
    badgeText: "text-emerald-700 border-emerald-200",
    description: "Implementation & Problem Solving",
  },
  ADVANCED: {
    label: "Analyze",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700 border-purple-200",
    description: "Optimization & Diagnostics",
  },
  PROFICIENT: {
    label: "Analyze",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700 border-purple-200",
    description: "Optimization & Diagnostics",
  },
  EXPERT: {
    label: "Analyze",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700 border-purple-200",
    description: "Optimization & Diagnostics",
  },
  MASTER: {
    label: "Analyze",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700 border-purple-200",
    description: "Optimization & Diagnostics",
  },
};

function getBloomTier(difficulty: string): "REMEMBER" | "UNDERSTAND" | "APPLY" | "ANALYZE" {
  const upper = (difficulty || "").toUpperCase();
  if (["REMEMBER", "NO_EXPERIENCE", "NOVICE"].includes(upper)) return "REMEMBER";
  if (["UNDERSTAND", "BASIC", "BEGINNER"].includes(upper)) return "UNDERSTAND";
  if (["APPLY", "INTERMEDIATE", "COMPETENT"].includes(upper)) return "APPLY";
  return "ANALYZE";
}

// AI-206 stores answer-cue flags inside grading_config; BankQuestion has no
// dedicated column, so the card reads them from there.
function getValidationFlags(q: BankQuestion): string[] {
  const raw = q.grading_config?.validation_flags;
  if (!Array.isArray(raw)) return [];
  return raw.filter((flag): flag is string => typeof flag === "string");
}

const TYPE_CONFIG: Record<
  string,
  { label: string; badgeBg: string; badgeText: string }
> = {
  SINGLE_CHOICE: {
    label: "Single Choice",
    badgeBg: "bg-blue-50",
    badgeText: "text-blue-700 border-blue-200",
  },
  MULTIPLE_CHOICE: {
    label: "Multiple Choice",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700 border-purple-200",
  },
  FILL_IN_BLANK: {
    label: "Fill-in-Blank",
    badgeBg: "bg-muted",
    badgeText: "text-foreground border-border",
  },
};

export default function QuestionBankPage() {
  const params = useParams();
  const classId = params.id as string;

  // Data states
  const [questions, setQuestions] = React.useState<BankQuestion[]>([]);
  const [total, setTotal] = React.useState(0);
  const [skills, setSkills] = React.useState<Skill[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [successNotice, setSuccessNotice] = React.useState<string | null>(null);

  // Directory Navigation: null = Directory / Folders View, string = Skill Detail View, "UNASSIGNED" or "ALL"
  const [selectedSkillId, setSelectedSkillId] = React.useState<string | null>(null);
  const [skillSearch, setSkillSearch] = React.useState("");

  // Filters within Detail View
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<string>("");
  const [difficultyFilter, setDifficultyFilter] = React.useState<string>("");

  // Pagination within Detail View (10 questions per page)
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = React.useState(1);
  const listTopRef = React.useRef<HTMLDivElement | null>(null);

  // Reset pagination whenever folder or filters change
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset page on filter change
    setCurrentPage(1);
  }, [selectedSkillId, search, typeFilter, difficultyFilter]);

  // Track whether a folder entry was pushed onto the browser history
  const isFolderHistoryPushedRef = React.useRef(false);

  // Always reset to the outermost root overview whenever entering the Question Bank tab
  React.useEffect(() => {
    isFolderHistoryPushedRef.current = false;
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState({}, "", `/teacher/class/${classId}/question-bank`);
    }

    const handlePopState = () => {
      // When user clicks the browser back button while inside a folder, return to the folder overview
      isFolderHistoryPushedRef.current = false;
      setSelectedSkillId(null);
      setSearch("");
      setTypeFilter("");
      setDifficultyFilter("");
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [classId]);

  const openFolder = React.useCallback((folderId: string) => {
    setSelectedSkillId(folderId);
    setSearch("");
    setTypeFilter("");
    setDifficultyFilter("");
    if (typeof window !== "undefined") {
      isFolderHistoryPushedRef.current = true;
      window.history.pushState({ folderView: true }, "");
    }
  }, []);

  const handleBackToOverview = React.useCallback(() => {
    if (isFolderHistoryPushedRef.current && typeof window !== "undefined") {
      isFolderHistoryPushedRef.current = false;
      window.history.back();
    } else {
      setSelectedSkillId(null);
      setSearch("");
      setTypeFilter("");
      setDifficultyFilter("");
    }
  }, []);

  // Auto-dismiss success notification
  React.useEffect(() => {
    if (!successNotice) return;
    const timer = setTimeout(() => {
      setSuccessNotice(null);
    }, 3500);
    return () => clearTimeout(timer);
  }, [successNotice]);

  // Expanded explanations
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>({});

  // Modals & Modes
  const [isQuestionModalOpen, setIsQuestionModalOpen] = React.useState(false);
  const [modalMode, setModalMode] = React.useState<"MANUAL" | "AI_GEN">("MANUAL");
  const [isDoubtsModalOpen, setIsDoubtsModalOpen] = React.useState(false);
  const [showAdvancedManual, setShowAdvancedManual] = React.useState(false);
  const [questionToDelete, setQuestionToDelete] = React.useState<BankQuestion | null>(null);

  // Generation Form States
  const [questionsPerSkill, setQuestionsPerSkill] = React.useState<number>(15);
  const [isCustomCount, setIsCustomCount] = React.useState<boolean>(false);
  const [aiGenSkillTarget, setAiGenSkillTarget] = React.useState<string>("ALL");
  const [aiGenTypes, setAiGenTypes] = React.useState<QuestionType[]>([
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "FILL_IN_BLANK",
  ]);
  const [bloomAllocation, setBloomAllocation] = React.useState<Record<string, number>>({
    REMEMBER: 50,
    UNDERSTAND: 30,
    APPLY: 20,
  });
  const [isGenerating, setIsGenerating] = React.useState(false);

  const getExactCountsForSkill = React.useCallback(
    (total: number, allocations: Record<string, number>): Record<string, number> => {
      const keys = ["REMEMBER", "UNDERSTAND", "APPLY"];
      const items = keys.map((k) => {
        const pct = allocations[k] ?? 0;
        const exact = (total * pct) / 100;
        return {
          key: k,
          pct,
          floor: Math.floor(exact),
          rem: exact - Math.floor(exact),
        };
      });

      const totalFloor = items.reduce((acc, it) => acc + it.floor, 0);
      let remainder = total - totalFloor;

      const sorted = [...items].sort((a, b) => b.rem - a.rem || b.pct - a.pct);

      const result: Record<string, number> = {};
      items.forEach((it) => {
        result[it.key] = it.floor;
      });

      for (let i = 0; i < sorted.length && remainder > 0; i++) {
        if (sorted[i].pct > 0) {
          result[sorted[i].key] += 1;
          remainder -= 1;
        }
      }
      return result;
    },
    []
  );

  const handleBloomSliderChange = (level: string, newValue: number) => {
    setBloomAllocation((prev) => {
      const val = Math.max(0, Math.min(100, Math.round(newValue)));
      const otherKeys = Object.keys(prev).filter((k) => k !== level);
      const otherSum = otherKeys.reduce((acc, k) => acc + prev[k], 0);

      const updated: Record<string, number> = { ...prev, [level]: val };
      const remaining = 100 - val;

      if (otherSum === 0) {
        const split = Math.floor(remaining / otherKeys.length);
        otherKeys.forEach((k, idx) => {
          updated[k] = idx === 0 ? remaining - split * (otherKeys.length - 1) : split;
        });
      } else {
        let accumulated = 0;
        otherKeys.forEach((k, idx) => {
          if (idx === otherKeys.length - 1) {
            updated[k] = Math.max(0, remaining - accumulated);
          } else {
            const ratio = prev[k] / otherSum;
            const allocated = Math.round(remaining * ratio);
            updated[k] = Math.max(0, allocated);
            accumulated += allocated;
          }
        });
      }
      return updated;
    });
  };

  const toggleGenType = (type: QuestionType) => {
    setAiGenTypes((prev) => {
      if (prev.includes(type)) {
        if (prev.length <= 1) return prev;
        return prev.filter((t) => t !== type);
      }
      return [...prev, type];
    });
  };

  // Misconception Form States (Content Gap integration)
  const [uncoveredOnly, setUncoveredOnly] = React.useState<boolean>(true);
  const [dismissedPatterns, setDismissedPatterns] = React.useState<string[]>([]);
  const [questionsPerTheme, setQuestionsPerTheme] = React.useState<number>(2);
  const [isCustomPerTheme, setIsCustomPerTheme] = React.useState<boolean>(false);
  const [isMining, setIsMining] = React.useState(false);
  const [detectedPatterns, setDetectedPatterns] = React.useState<
    { pattern: string; inquiry_count: number; sample_question?: string }[]
  >([]);
  const [isLoadingPatterns, setIsLoadingPatterns] = React.useState(false);

  // Question Form State (Add / Edit)
  const [editingQuestion, setEditingQuestion] = React.useState<BankQuestion | null>(null);
  const [formType, setFormType] = React.useState<QuestionType>("SINGLE_CHOICE");
  const [formPrompt, setFormPrompt] = React.useState("");
  const [formPoints, setFormPoints] = React.useState(1.0);
  const [formDifficulty, setFormDifficulty] = React.useState<QuestionDifficulty>("REMEMBER");
  const [formSkillId, setFormSkillId] = React.useState<string>("");
  const [formExplanation, setFormExplanation] = React.useState("");
  const [formRubric, setFormRubric] = React.useState("");
  const [formSourceRef, setFormSourceRef] = React.useState("");
  const [formOptions, setFormOptions] = React.useState<
    { option_label: string; option_text: string; is_correct: boolean }[]
  >([
    { option_label: "A", option_text: "", is_correct: true },
    { option_label: "B", option_text: "", is_correct: false },
    { option_label: "C", option_text: "", is_correct: false },
    { option_label: "D", option_text: "", is_correct: false },
  ]);
  const [formFillAnswers, setFormFillAnswers] = React.useState("");
  const [isSubmittingQuestion, setIsSubmittingQuestion] = React.useState(false);

  // Fetch function for manual refresh
  const reloadData = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await questionBankApi.list(classId, { limit: 200 });
      setQuestions(res.items);
      setTotal(res.total);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load question bank");
    } finally {
      setLoading(false);
    }
  }, [classId]);

  // Initial load
  React.useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-time fetch
    void reloadData();
    skillApi
      .listClassSkills(classId)
      .then((s) => {
        if (active) setSkills(s);
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [classId, reloadData]);

  // Group questions by skill
  const questionsBySkill = React.useMemo(() => {
    const map: Record<string, BankQuestion[]> = {};
    const unassigned: BankQuestion[] = [];
    questions.forEach((q) => {
      if (q.skill_id) {
        if (!map[q.skill_id]) map[q.skill_id] = [];
        map[q.skill_id].push(q);
      } else {
        unassigned.push(q);
      }
    });
    return { map, unassigned };
  }, [questions]);

  // Filter skills for Directory view
  const filteredSkills = React.useMemo(() => {
    if (!skillSearch.trim()) return skills;
    const q = skillSearch.toLowerCase();
    return skills.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        (s.category && s.category.toLowerCase().includes(q))
    );
  }, [skills, skillSearch]);

  // Current selected skill object
  const currentSkill = React.useMemo(() => {
    if (!selectedSkillId || selectedSkillId === "UNASSIGNED" || selectedSkillId === "ALL") return null;
    return skills.find((s) => s.id === selectedSkillId) || null;
  }, [selectedSkillId, skills]);

  // Questions displayed in Detail view
  const displayedQuestions = React.useMemo(() => {
    let list: BankQuestion[] = [];
    if (selectedSkillId === "ALL") {
      list = questions;
    } else if (selectedSkillId === "UNASSIGNED") {
      list = questionsBySkill.unassigned;
    } else if (selectedSkillId) {
      list = questionsBySkill.map[selectedSkillId] || [];
    } else {
      list = questions;
    }

    return list.filter((q) => {
      if (search.trim()) {
        const query = search.toLowerCase();
        const matchesStem = q.question.toLowerCase().includes(query);
        const matchesOption = q.options?.some((o) => o.option_text.toLowerCase().includes(query));
        if (!matchesStem && !matchesOption) return false;
      }
      if (typeFilter && q.question_type !== typeFilter) return false;
      if (difficultyFilter && getBloomTier(q.difficulty) !== difficultyFilter) return false;
      return true;
    });
  }, [questions, selectedSkillId, questionsBySkill, search, typeFilter, difficultyFilter]);

  const totalQuestionsInView = displayedQuestions.length;
  const totalPages = Math.max(1, Math.ceil(totalQuestionsInView / PAGE_SIZE));
  const paginatedQuestions = React.useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return displayedQuestions.slice(start, start + PAGE_SIZE);
  }, [displayedQuestions, currentPage]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getCoveredCountForPattern = React.useCallback(
    (pattern: string) => {
      const pLower = pattern.toLowerCase();
      const words = pLower.match(/[\p{L}\w]{4,}/gu) || [];
      if (words.length === 0) return 0;
      return questions.filter((q) => {
        if (q.source_type !== "CHAT_MISCONCEPTION") return false;
        const text = `${q.source_reference || ""} ${q.question} ${q.explanation || ""}`.toLowerCase();
        return words.some((w) => text.includes(w));
      }).length;
    },
    [questions]
  );

  const visiblePatterns = React.useMemo(() => {
    return detectedPatterns.filter((p) => {
      if (dismissedPatterns.includes(p.pattern)) return false;
      if (uncoveredOnly) {
        return getCoveredCountForPattern(p.pattern) === 0;
      }
      return true;
    });
  }, [detectedPatterns, dismissedPatterns, uncoveredOnly, getCoveredCountForPattern]);

  const openDoubtsModal = async () => {
    setQuestionsPerTheme(2);
    setIsCustomPerTheme(false);
    setUncoveredOnly(true);
    setDismissedPatterns([]);
    setIsDoubtsModalOpen(true);
    setIsLoadingPatterns(true);

    try {
      const gapData = await contentGapApi.getContentGaps(classId);
      const patterns: { pattern: string; inquiry_count: number; sample_question?: string }[] = [];
      for (const t of gapData.topics || []) {
        for (const p of t.student_weakness?.question_patterns || []) {
          if (p.pattern && !patterns.some((item) => item.pattern === p.pattern)) {
            patterns.push({
              pattern: p.pattern,
              inquiry_count: p.inquiry_count,
              sample_question: p.sample_question || undefined,
            });
          }
        }
      }
      setDetectedPatterns(patterns);
    } catch (e) {
      console.warn("Could not load content gap patterns:", e);
      setDetectedPatterns([]);
    } finally {
      setIsLoadingPatterns(false);
    }
  };

  const openAddQuestionModal = (
    defaultSkillId?: string,
    defaultMode: "MANUAL" | "AI_GEN" = "MANUAL"
  ) => {
    setEditingQuestion(null);
    setModalMode(defaultMode);

    const effectiveSkillId =
      defaultSkillId && defaultSkillId !== "UNASSIGNED" && defaultSkillId !== "ALL"
        ? defaultSkillId
        : selectedSkillId && selectedSkillId !== "UNASSIGNED" && selectedSkillId !== "ALL"
        ? selectedSkillId
        : skills[0]?.id || "";

    setFormSkillId(effectiveSkillId);

    if (defaultSkillId && defaultSkillId !== "UNASSIGNED" && defaultSkillId !== "ALL") {
      setAiGenSkillTarget(defaultSkillId);
    } else if (selectedSkillId && selectedSkillId !== "UNASSIGNED" && selectedSkillId !== "ALL") {
      setAiGenSkillTarget(selectedSkillId);
    } else {
      setAiGenSkillTarget("ALL");
    }
    setQuestionsPerSkill(15);
    setIsCustomCount(false);
    setAiGenTypes(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "FILL_IN_BLANK"]);
    setBloomAllocation({ REMEMBER: 50, UNDERSTAND: 30, APPLY: 20 });

    setFormType("SINGLE_CHOICE");
    setFormPrompt("");
    setFormPoints(1.0);
    setFormDifficulty("REMEMBER");
    setFormExplanation("");
    setFormRubric("");
    setFormSourceRef("");
    setShowAdvancedManual(false);
    setFormOptions([
      { option_label: "A", option_text: "", is_correct: true },
      { option_label: "B", option_text: "", is_correct: false },
      { option_label: "C", option_text: "", is_correct: false },
      { option_label: "D", option_text: "", is_correct: false },
    ]);
    setFormFillAnswers("");
    setIsQuestionModalOpen(true);
  };

  const handleGenerateAi = async () => {
    try {
      if (aiGenTypes.length === 0) {
        setError("Please select at least one question format (e.g. Single Choice).");
        return;
      }

      setIsGenerating(true);
      setError(null);

      // Determine target skills
      let targetSkillIds: string[] = [];
      if (currentSkill) {
        targetSkillIds = [currentSkill.id];
      } else if (aiGenSkillTarget && aiGenSkillTarget !== "ALL") {
        targetSkillIds = [aiGenSkillTarget];
      }

      const totalTargetSkills =
        targetSkillIds.length > 0 ? targetSkillIds.length : (skills.length || 1);
      const expectedTotal = questionsPerSkill * totalTargetSkills;
      const exactBreakdown = getExactCountsForSkill(questionsPerSkill, bloomAllocation);

      const res = await questionBankApi.generateFromDocuments(classId, {
        document_ids: [],
        skill_ids: targetSkillIds,
        question_types: aiGenTypes,
        difficulty_levels: ["REMEMBER", "UNDERSTAND", "APPLY"],
        questions_per_level: exactBreakdown,
        num_questions: expectedTotal,
        questions_per_skill: questionsPerSkill,
      });
      setSuccessNotice(`Generated and added ${res.length} question(s) (${questionsPerSkill} per skill) to the Question Bank!`);
      setIsQuestionModalOpen(false);
      await reloadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Question generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleMineMisconceptions = async () => {
    try {
      setIsMining(true);
      setError(null);
      const res = await questionBankApi.mineMisconceptions(classId, {
        uncovered_only: uncoveredOnly,
        topic_patterns: visiblePatterns.length > 0 ? visiblePatterns.map((p) => p.pattern) : undefined,
        excluded_patterns: dismissedPatterns.length > 0 ? dismissedPatterns : undefined,
        questions_per_theme: questionsPerTheme,
        num_questions: questionsPerTheme * Math.max(1, visiblePatterns.length),
      });
      setSuccessNotice(
        `Synthesized ${res.length} targeted diagnostic probe question(s) (${questionsPerTheme} question(s) per active theme)!`
      );
      setIsDoubtsModalOpen(false);
      await reloadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Misconception extraction failed");
    } finally {
      setIsMining(false);
    }
  };

  const openEditQuestionModal = (q: BankQuestion) => {
    setEditingQuestion(q);
    setModalMode("MANUAL");
    setFormType(q.question_type);
    setFormPrompt(q.question);
    setFormPoints(q.points);
    setFormDifficulty(getBloomTier(q.difficulty));
    setFormSkillId(q.skill_id || "");
    setFormExplanation(q.explanation || "");
    setFormRubric(q.rubric || "");
    setFormSourceRef(q.source_reference || "");
    setShowAdvancedManual(Boolean(q.explanation || q.source_reference));

    if (q.question_type === "FILL_IN_BLANK") {
      setFormFillAnswers(q.correct_answers ? q.correct_answers.join(" | ") : "");
      setFormOptions([]);
    } else {
      const opts = (q.options || []).map((o) => ({
        option_label: o.option_label,
        option_text: o.option_text,
        is_correct: o.is_correct,
      }));
      setFormOptions(
        opts.length > 0
          ? opts
          : [
              { option_label: "A", option_text: "", is_correct: true },
              { option_label: "B", option_text: "", is_correct: false },
              { option_label: "C", option_text: "", is_correct: false },
              { option_label: "D", option_text: "", is_correct: false },
            ]
      );
    }
    setIsQuestionModalOpen(true);
  };

  const handleSaveQuestion = async () => {
    if (!formPrompt.trim()) {
      setError("Question prompt cannot be empty.");
      return;
    }

    try {
      setIsSubmittingQuestion(true);
      setError(null);

      const fillList =
        formType === "FILL_IN_BLANK"
          ? formFillAnswers
              .split("|")
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;

      const payload: BankQuestionCreatePayload = {
        question_type: formType,
        question: formPrompt.trim(),
        points: formPoints,
        difficulty: formDifficulty,
        skill_id: formSkillId || null,
        explanation: formExplanation.trim() || null,
        rubric: formRubric.trim() || null,
        source_reference: formSourceRef.trim() || null,
        status: "APPROVED",
        options: formType !== "FILL_IN_BLANK" ? formOptions : [],
        correct_answers: fillList,
      };

      if (editingQuestion) {
        await questionBankApi.update(classId, editingQuestion.id, payload);
        setSuccessNotice("Question updated successfully.");
      } else {
        await questionBankApi.create(classId, payload);
        setSuccessNotice("Question added to bank.");
      }

      setIsQuestionModalOpen(false);
      await reloadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save question");
    } finally {
      setIsSubmittingQuestion(false);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!questionToDelete) return;
    try {
      await questionBankApi.delete(classId, questionToDelete.id);
      setSuccessNotice("Question deleted.");
      setQuestionToDelete(null);
      await reloadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete question");
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <ClassPageHeader
        title="Question Bank"
        subtitle={
          selectedSkillId
            ? `Viewing questions in folder: ${
                selectedSkillId === "ALL"
                  ? "All Questions"
                  : selectedSkillId === "UNASSIGNED"
                  ? "General / Unassigned"
                  : currentSkill?.name || "Skill Folder"
              }`
            : "Curate and organize class assessment items grouped by course skill domain."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => openDoubtsModal()}
              className="h-9 gap-1.5 border-white/25 bg-transparent px-3.5 text-white hover:bg-white/10 hover:text-white"
              title="Generate probe questions from real student doubts and inquiries"
            >
              <HelpCircle className="h-4 w-4" />
              From Student Doubts
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => openAddQuestionModal(currentSkill?.id)}
              className="h-9 gap-1.5 border-white bg-white px-3.5 text-[var(--brand-ink)] hover:bg-[#E5EFF8] hover:text-[var(--brand-ink)] font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add Question
            </Button>
          </div>
        }
      />

      {/* Notice & Alerts */}
      {successNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg flex items-center justify-between text-sm mx-6 mt-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{successNotice}</span>
          </div>
          <button onClick={() => setSuccessNotice(null)} className="text-emerald-600 hover:text-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-lg flex items-center justify-between text-sm mx-6 mt-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-rose-600 hover:text-rose-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Container */}
      <div className="-mx-6 flex flex-1 flex-col gap-6 border-x border-b border-[#DADADA] bg-white p-5 md:p-6 mt-4">

        {/* VIEW MODE 1: SKILL DIRECTORY / FOLDERS VIEW (Default) */}
        {selectedSkillId === null ? (
          <div className="space-y-4">
            {/* Directory Header Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter skills by code or keyword..."
                  value={skillSearch}
                  onChange={(e) => setSkillSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => openFolder("ALL")}
                  className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition flex items-center gap-1.5"
                  title="View all questions in a single list"
                >
                  <Layers className="w-3.5 h-3.5 text-slate-500" />
                  View All Questions ({total})
                </button>
                <button
                  onClick={() => reloadData()}
                  className="p-2 border border-slate-300 rounded-lg bg-white hover:bg-slate-100 text-slate-600 transition"
                  title="Refresh Question Bank"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Skills Grid */}
            {loading ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-600 mb-2" />
                <p className="text-sm">Loading course skill folders...</p>
              </div>
            ) : filteredSkills.length === 0 && questionsBySkill.unassigned.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
                <Folder className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                <h3 className="text-base font-semibold text-slate-800">No skill folders available</h3>
                <p className="text-sm mt-1 text-slate-500 max-w-md mx-auto">
                  Add skills in the Skills & Rubrics tab or generate questions from course materials to build your repository.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    onClick={() => openAddQuestionModal(undefined, "AI_GEN")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition"
                  >
                    <Layers className="w-4 h-4" />
                    Generate Questions
                  </button>
                  <button
                    onClick={() => openAddQuestionModal(undefined, "MANUAL")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
                  >
                    <PenLine className="w-4 h-4" />
                    Write Manually
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSkills.map((s) => {
                  const sQuestions = questionsBySkill.map[s.id] || [];

                  return (
                    <div
                      key={s.id}
                      onClick={() => openFolder(s.id)}
                      className="group bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:border-indigo-400 hover:shadow-md transition cursor-pointer flex flex-col justify-between min-h-[110px]"
                    >
                      <div className="flex items-start gap-3">
                        <Folder className="w-5 h-5 text-indigo-600 group-hover:text-indigo-700 transition shrink-0 mt-0.5" />
                        <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition leading-snug">
                          {s.name}
                        </h3>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600">{sQuestions.length} Questions</span>
                        <span className="text-[11px] text-indigo-600 font-medium group-hover:underline flex items-center gap-0.5">
                          Open Folder <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Unassigned Questions Folder (if any) */}
                {questionsBySkill.unassigned.length > 0 && (
                  <div
                    onClick={() => openFolder("UNASSIGNED")}
                    className="group bg-amber-50/40 rounded-xl border border-dashed border-amber-300 p-5 shadow-sm hover:border-amber-500 hover:shadow-md transition cursor-pointer flex flex-col justify-between min-h-[110px]"
                  >
                    <div className="flex items-start gap-3">
                      <HelpCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-amber-800 transition leading-snug">
                        General / Unassigned Questions
                      </h3>
                    </div>

                    <div className="mt-4 pt-3 border-t border-amber-200 flex items-center justify-between text-xs">
                      <span className="font-semibold text-amber-900">
                        {questionsBySkill.unassigned.length} Questions
                      </span>
                      <span className="text-[11px] text-amber-700 font-medium group-hover:underline flex items-center gap-0.5">
                        Review Items <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* VIEW MODE 2: SKILL DETAIL VIEW (Questions within selected skill folder) */
          <div className="space-y-4">
            {/* Top Navigation & Back Button */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleBackToOverview}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Skill Folders
              </button>
            </div>

            {/* In-Folder Filter Bar */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search question stem, explanation..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Bloom Level Filter */}
                <Select
                  value={difficultyFilter || "ALL"}
                  onValueChange={(val) => setDifficultyFilter(val === "ALL" ? "" : val)}
                >
                  <SelectTrigger className="h-9 px-3 text-sm bg-white min-w-[170px]">
                    <SelectValue placeholder="All Cognitive Levels" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Cognitive Levels</SelectItem>
                    <SelectItem value="REMEMBER">Remember (Recall & Syntax)</SelectItem>
                    <SelectItem value="UNDERSTAND">Understand (Comprehension)</SelectItem>
                    <SelectItem value="APPLY">Apply (Problem Solving)</SelectItem>
                    <SelectItem value="ANALYZE">Analyze (Optimization)</SelectItem>
                  </SelectContent>
                </Select>

                {/* Type Filter */}
                <Select
                  value={typeFilter || "ALL"}
                  onValueChange={(val) => setTypeFilter(val === "ALL" ? "" : val)}
                >
                  <SelectTrigger className="h-9 px-3 text-sm bg-white min-w-[160px]">
                    <SelectValue placeholder="All Question Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Question Types</SelectItem>
                    <SelectItem value="SINGLE_CHOICE">Single Choice</SelectItem>
                    <SelectItem value="MULTIPLE_CHOICE">Multiple Choice</SelectItem>
                    <SelectItem value="FILL_IN_BLANK">Fill in Blank</SelectItem>
                  </SelectContent>
                </Select>

                <button
                  onClick={() => reloadData()}
                  className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-600 transition"
                  title="Refresh Question List"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Questions List */}
            {displayedQuestions.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
                <Database className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                <h3 className="text-base font-semibold text-slate-800">No questions found in this folder</h3>
                <p className="text-sm mt-1 text-slate-500 max-w-md mx-auto">
                  {search || typeFilter || difficultyFilter
                    ? "Try adjusting your cognitive level or search keywords."
                    : "Generate or add questions to populate this skill domain."}
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    onClick={() => openAddQuestionModal(currentSkill?.id, "AI_GEN")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition"
                  >
                    <Layers className="w-4 h-4" />
                    Generate Questions
                  </button>
                  <button
                    onClick={() => openAddQuestionModal(currentSkill?.id, "MANUAL")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
                  >
                    <PenLine className="w-4 h-4" />
                    Write Manually
                  </button>
                </div>
              </div>
            ) : (
              <div ref={listTopRef} className="space-y-4">
                {paginatedQuestions.map((q, idx) => {
                  const globalIdx = (currentPage - 1) * PAGE_SIZE + idx + 1;
                  const isExpanded = !!expandedIds[q.id];
                  const typeConf = TYPE_CONFIG[q.question_type] || {
                    label: q.question_type,
                    badgeBg: "bg-slate-50",
                    badgeText: "text-slate-700 border-slate-200",
                  };
                  const bloomTier = getBloomTier(q.difficulty);
                  const diffConf = DIFFICULTY_CONFIG[bloomTier];

                  return (
                    <div
                      key={q.id}
                      className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 transition hover:border-slate-300"
                    >
                      {/* Card Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-400">#{globalIdx}</span>

                          {/* Question Type Badge */}
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${typeConf.badgeBg} ${typeConf.badgeText}`}
                          >
                            {typeConf.label}
                          </span>

                          {/* Bloom Cognitive Level Badge */}
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${diffConf.badgeBg} ${diffConf.badgeText}`}
                            title={diffConf.description}
                          >
                            {diffConf.label}
                          </span>

                          {/* Skill Tag */}
                          {(q.skill_code || q.skill_name) && (
                            <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1">
                              <Layers className="w-3 h-3 text-slate-500" />
                              {q.skill_code || q.skill_name}
                            </span>
                          )}

                          {/* Source Tag (Only for non-default special sources) */}
                          {q.source_type && q.source_type !== "DOCUMENT" && (
                            <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-slate-50 text-slate-600 border border-slate-200">
                              {q.source_type === "CHAT_MISCONCEPTION"
                                ? "Student Doubts"
                                : q.source_type === "EXCEL_IMPORT"
                                ? "Excel Import"
                                : "Manual"}
                            </span>
                          )}

                          {/* Answer-cue flags (AI-206) */}
                          {getValidationFlags(q).length > 0 && (
                            <span
                              className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1"
                              title="A student who has not studied the material could pick this answer from the item's shape. Review the options before approving."
                            >
                              <AlertCircle className="w-3 h-3" />
                              {getValidationFlags(q).join(", ")}
                            </span>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-500">{q.points} pt</span>

                          <button
                            onClick={() => openEditQuestionModal(q)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 transition"
                            title="Edit question"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => setQuestionToDelete(q)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition"
                            title="Delete question"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Question Stem */}
                      <div className="pt-3">
                        <p className="text-base font-semibold text-slate-900 leading-relaxed">
                          {q.question}
                        </p>
                      </div>

                      {/* Choices (Single / Multiple) */}
                      {q.question_type !== "FILL_IN_BLANK" && q.options && q.options.length > 0 && (
                        <div className="mt-3.5">
                          {q.question_type === "MULTIPLE_CHOICE" ? (
                            /* Multiple Choice: Vertical boxes from top to bottom, NO A B C D, tick into checkboxes */
                            <div className="flex flex-col space-y-2">
                              {q.options.map((opt) => (
                                <div
                                  key={opt.option_label}
                                  className={`w-full p-3 rounded-lg border text-sm flex items-center gap-3 transition-colors ${
                                    opt.is_correct
                                      ? "bg-emerald-50/70 border-emerald-300 text-emerald-950 font-medium"
                                      : "bg-slate-50/40 border-slate-200 text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  {/* Checkbox box control: tick inside when correct */}
                                  <div
                                    className={`w-5 h-5 rounded flex items-center justify-center shrink-0 transition-colors ${
                                      opt.is_correct
                                        ? "bg-emerald-600 border border-emerald-600 text-white shadow-xs"
                                        : "border-2 border-slate-300 bg-white"
                                    }`}
                                  >
                                    {opt.is_correct && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </div>

                                  {/* Option Text (no A B C D) */}
                                  <span className="flex-1 leading-snug">{opt.option_text}</span>

                                  {/* Pill indicating correct choice */}
                                  {opt.is_correct && (
                                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md shrink-0">
                                      Correct
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            /* Single Choice: Traditional 2-column grid with circular A, B, C, D */
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {q.options.map((opt) => (
                                <div
                                  key={opt.option_label}
                                  className={`p-2.5 rounded-lg border text-sm flex items-start gap-2.5 transition-colors ${
                                    opt.is_correct
                                      ? "bg-emerald-50/70 border-emerald-300 text-emerald-950 font-medium"
                                      : "bg-slate-50/50 border-slate-200 text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  <span
                                    className={`w-5 h-5 flex items-center justify-center rounded-full text-xs font-bold shrink-0 ${
                                      opt.is_correct
                                        ? "bg-emerald-600 text-white shadow-xs"
                                        : "bg-slate-200 text-slate-600"
                                    }`}
                                  >
                                    {opt.option_label}
                                  </span>
                                  <span className="flex-1 leading-snug">{opt.option_text}</span>
                                  {opt.is_correct && (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 pt-0.5" />
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Fill in Blank accepted answers */}
                      {q.question_type === "FILL_IN_BLANK" && (
                        <div className="mt-3.5 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                          <span className="font-semibold text-foreground">Accepted Answers: </span>
                          <span className="text-muted-foreground">
                            {q.correct_answers && q.correct_answers.length > 0
                              ? q.correct_answers.join(" | ")
                              : q.rubric || "(Defined in rubric)"}
                          </span>
                        </div>
                      )}

                      {/* Expandable Explanation & Reference */}
                      {(q.explanation || q.source_reference || q.skill_code || q.skill_name) && (
                        <div className="mt-4 pt-3 border-t border-slate-100">
                          <button
                            onClick={() => toggleExpand(q.id)}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" /> Hide Explanation & Skill
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" /> View Explanation & Skill Reference
                              </>
                            )}
                          </button>

                          {isExpanded && (
                            <div className="mt-2.5 space-y-2.5 p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-700">
                              {(q.skill_code || q.skill_name) && (
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-900 shrink-0">Skill: </span>
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200/70 text-indigo-900 font-medium text-[11px]">
                                    <Layers className="w-3 h-3 text-indigo-600" />
                                    {q.skill_code ? `${q.skill_code} - ${q.skill_name || ""}` : q.skill_name}
                                  </span>
                                </div>
                              )}
                              {q.explanation && (
                                <div className={(q.skill_code || q.skill_name) ? "pt-2 border-t border-slate-200/80" : ""}>
                                  <span className="font-semibold text-slate-900">Explanation: </span>
                                  <span className="leading-relaxed">{q.explanation}</span>
                                </div>
                              )}
                              {q.source_reference && (
                                <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
                                  <span className="font-semibold text-slate-900 shrink-0">Source Reference: </span>
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200/70 text-indigo-900 font-medium text-[11px]">
                                    <BookOpen className="w-3 h-3 text-indigo-600" />
                                    {q.source_reference}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Pagination Controls (10 questions per page) */}
                {totalPages > 1 && (
                  <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs mt-4">
                    <Pagination
                      page={currentPage}
                      pageCount={totalPages}
                      total={totalQuestionsInView}
                      itemLabel="questions"
                      onChange={(newPage) => {
                        setCurrentPage(newPage);
                        requestAnimationFrame(() => {
                          if (listTopRef.current) {
                            listTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                          }
                          const scrollParent = listTopRef.current?.closest(".overflow-y-auto");
                          if (scrollParent) {
                            scrollParent.scrollTo({ top: 0, behavior: "smooth" });
                          }
                          if (typeof window !== "undefined") {
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }
                        });
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* UNIFIED MODAL: Add / Edit Question (Manual Mode & AI Generate Mode) */}
      {isQuestionModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setIsQuestionModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-[95vw] sm:max-w-3xl md:max-w-4xl lg:max-w-5xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* STICKY / FIXED MODAL HEADER */}
            <div className="p-5 sm:p-6 pb-4 border-b bg-white shrink-0 space-y-3 z-10 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                    {editingQuestion ? (
                      <Edit3 className="size-5" />
                    ) : modalMode === "AI_GEN" ? (
                      <Layers className="size-5" />
                    ) : (
                      <Plus className="size-5" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {editingQuestion
                        ? "Edit Question"
                        : modalMode === "AI_GEN"
                        ? "Generate Questions"
                        : "Add Question to Bank"}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {editingQuestion
                        ? "Update question stem, choices, cognitive level, and rubrics."
                        : currentSkill
                        ? `Skill: ${currentSkill.name}`
                        : "Create items manually or generate from course materials."}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsQuestionModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 rounded-lg p-1.5 hover:bg-slate-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mode Switcher Tabs (Only when creating a new question) */}
              {!editingQuestion && (
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-xs sm:max-w-sm">
                  <button
                    type="button"
                    onClick={() => setModalMode("MANUAL")}
                    className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      modalMode === "MANUAL"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <PenLine className="w-4 h-4 text-slate-600" />
                    Write Manually
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalMode("AI_GEN")}
                    className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      modalMode === "AI_GEN"
                        ? "bg-white text-indigo-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Layers className="w-4 h-4 text-indigo-600" />
                    Auto-Generate
                  </button>
                </div>
              )}
            </div>

            {/* SCROLLABLE MODAL BODY */}
            <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-4">
              {/* TAB 1: MANUAL QUESTION FORM */}
              {modalMode === "MANUAL" ? (
              <div className="space-y-4">
                {/* Type & Cognitive Level Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Question Type
                    </label>
                    <Select
                      value={formType}
                      onValueChange={(val) => setFormType(val as QuestionType)}
                    >
                      <SelectTrigger className="w-full h-9 text-sm bg-white">
                        <SelectValue placeholder="Question Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SINGLE_CHOICE">Single Choice</SelectItem>
                        <SelectItem value="MULTIPLE_CHOICE">Multiple Choice</SelectItem>
                        <SelectItem value="FILL_IN_BLANK">Fill in Blank</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Cognitive Bloom Level */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cognitive Depth (Bloom)
                    </label>
                    <Select
                      value={formDifficulty}
                      onValueChange={(val) => setFormDifficulty(val as QuestionDifficulty)}
                    >
                      <SelectTrigger className="w-full h-9 text-sm bg-white">
                        <SelectValue placeholder="Cognitive Depth" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="REMEMBER">Remember (Recall & Syntax)</SelectItem>
                        <SelectItem value="UNDERSTAND">Understand (Comprehension)</SelectItem>
                        <SelectItem value="APPLY">Apply (Problem Solving)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Skill */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mapped Skill
                    </label>
                    <Select
                      value={formSkillId || "NONE"}
                      onValueChange={(val) => setFormSkillId(val === "NONE" ? "" : val)}
                    >
                      <SelectTrigger className="w-full h-9 text-sm bg-white">
                        <SelectValue placeholder="Mapped Skill" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        <SelectItem value="NONE">(No specific skill)</SelectItem>
                        {skills.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Points */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Points
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="10"
                      value={formPoints}
                      onChange={(e) => setFormPoints(Number(e.target.value) || 1.0)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                </div>

                {/* Prompt */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Question Stem
                  </label>
                  <textarea
                    rows={3}
                    value={formPrompt}
                    onChange={(e) => setFormPrompt(e.target.value)}
                    placeholder="Enter the question stem here..."
                    className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Options (for choice types) */}
                {formType !== "FILL_IN_BLANK" ? (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        Answer Options
                      </label>
                      {formType === "SINGLE_CHOICE" ? (
                        <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <CircleDot className="w-3 h-3" />
                          Radio format · Exactly 1 correct option
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <CheckSquare className="w-3 h-3" />
                          Checkbox format · Multiple correct options allowed
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {formOptions.map((opt, i) => {
                        const isMulti = formType === "MULTIPLE_CHOICE";
                        return (
                          <div key={opt.option_label} className="flex items-center gap-2.5">
                            {isMulti ? (
                              /* Multiple choice: Direct checkbox on the left, no A B C D, no extra text */
                              <label
                                className="flex items-center justify-center p-1.5 cursor-pointer select-none"
                                title="Tick to mark as correct option"
                              >
                                <input
                                  type="checkbox"
                                  checked={opt.is_correct}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setFormOptions((prev) =>
                                      prev.map((o, idx) => (idx === i ? { ...o, is_correct: checked } : o))
                                    );
                                  }}
                                  className="w-5 h-5 rounded border-slate-300 accent-emerald-600 cursor-pointer"
                                />
                              </label>
                            ) : (
                              /* Single choice: Letter circle indicator */
                              <span
                                className={`w-6 h-6 flex items-center justify-center font-bold text-xs rounded-full shrink-0 ${
                                  opt.is_correct
                                    ? "bg-emerald-600 text-white shadow-xs"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {opt.option_label}
                              </span>
                            )}

                            <input
                              type="text"
                              value={opt.option_text}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormOptions((prev) =>
                                  prev.map((o, idx) => (idx === i ? { ...o, option_text: val } : o))
                                );
                              }}
                              placeholder={isMulti ? `Choice ${i + 1} text...` : `Option ${opt.option_label} text...`}
                              className="flex-1 px-3 py-1.5 border rounded-lg text-sm"
                            />

                            {!isMulti && (
                              /* Single Choice: Radio mark correct (no extra text) */
                              <label
                                className="flex items-center justify-center p-1.5 cursor-pointer select-none"
                                title="Select to mark as the correct option"
                              >
                                <input
                                  type="radio"
                                  name="is_correct_group"
                                  checked={opt.is_correct}
                                  onChange={() => {
                                    setFormOptions((prev) =>
                                      prev.map((o, idx) => ({ ...o, is_correct: idx === i }))
                                    );
                                  }}
                                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                                />
                              </label>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Acceptable Answers (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={formFillAnswers}
                      onChange={(e) => setFormFillAnswers(e.target.value)}
                      placeholder="e.g. vector, std::vector"
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                )}

                {/* Optional Explanation & Reference Collapsible */}
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedManual((prev) => !prev)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100/70 transition"
                  >
                    <span className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      Add Explanation & Material Reference (Optional)
                    </span>
                    {showAdvancedManual ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>

                  {showAdvancedManual && (
                    <div className="p-3.5 pt-2 space-y-3 border-t border-slate-200 bg-white">
                      {/* Explanation */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Explanation / Solution Rationale
                        </label>
                        <textarea
                          rows={2}
                          value={formExplanation}
                          onChange={(e) => setFormExplanation(e.target.value)}
                          placeholder="Explain why the answer is correct or why distractors fail..."
                          className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>

                      {/* Source Material Reference */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Course Material / Syllabus Reference
                        </label>
                        <input
                          type="text"
                          value={formSourceRef}
                          onChange={(e) => setFormSourceRef(e.target.value)}
                          placeholder="e.g. Lecture 4 / Chapter 3 / Section 2.1"
                          className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* TAB 2: AI GENERATE FORM (Repository-focused, 3 clean steps) */
              <div className="space-y-4">
                {/* 1. Target Skill / Destination */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    1. Target Skill Destination
                  </label>
                  {currentSkill ? (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                        Current Skill Folder
                      </span>
                      <span className="text-sm font-bold text-slate-800">
                        {currentSkill.name}
                      </span>
                    </div>
                  ) : (
                    <Select
                      value={aiGenSkillTarget}
                      onValueChange={(val) => setAiGenSkillTarget(val)}
                    >
                      <SelectTrigger className="w-full h-9 text-sm bg-white">
                        <SelectValue placeholder="Target Skill" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        <SelectItem value="ALL">All Skills (Balanced distribution across syllabus)</SelectItem>
                        {skills.length > 0 && (
                          <SelectGroup>
                            <SelectLabel>Or select a specific skill folder:</SelectLabel>
                            {skills.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.name}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        )}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                {/* 2. Number of Questions per Skill */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      2. Questions per Skill
                    </label>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {currentSkill || (aiGenSkillTarget && aiGenSkillTarget !== "ALL")
                        ? "Saved to selected folder"
                        : `Each of ${skills.length} skills gets this amount`}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[15, 30, 45, 60].map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => {
                          setQuestionsPerSkill(count);
                          setIsCustomCount(false);
                        }}
                        className={`py-2 rounded-lg border text-xs font-semibold transition ${
                          !isCustomCount && questionsPerSkill === count
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setIsCustomCount(true)}
                      className={`py-2 rounded-lg border text-xs font-semibold transition ${
                        isCustomCount
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                  {isCustomCount && (
                    <div className="flex items-center gap-2 pt-1.5">
                      <input
                        type="number"
                        min={1}
                        max={150}
                        value={questionsPerSkill}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setQuestionsPerSkill(Math.min(150, Math.max(1, val || 1)));
                        }}
                        placeholder="e.g. 50"
                        className="w-24 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <span className="text-xs text-slate-500">questions per skill (1 - 150)</span>
                    </div>
                  )}

                  {/* Dynamic Distribution Guidance */}
                  <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 mt-2">
                    <Info className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>
                      {currentSkill ? (
                        <>Will generate <strong>{questionsPerSkill}</strong> question(s) strictly for <strong>{currentSkill.name}</strong> (Total: {questionsPerSkill} questions).</>
                      ) : aiGenSkillTarget !== "ALL" ? (
                        <>Will generate <strong>{questionsPerSkill}</strong> question(s) strictly for <strong>{skills.find((s) => s.id === aiGenSkillTarget)?.name || "the selected folder"}</strong> (Total: {questionsPerSkill} questions).</>
                      ) : (
                        skills.length > 0 ? (
                          <>Will generate <strong>{questionsPerSkill}</strong> questions for each of the <strong>{skills.length} course skills</strong> (Total: <strong>{questionsPerSkill * skills.length} questions</strong> saved across all folders).</>
                        ) : (
                          <>Will generate <strong>{questionsPerSkill}</strong> questions across course learning modules.</>
                        )
                      )}
                    </span>
                  </div>
                </div>

                {/* 3. Question Formats */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    3. Question Formats
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      {
                        type: "SINGLE_CHOICE" as QuestionType,
                        label: "Single Choice",
                        desc: "1 correct answer out of 4 options",
                      },
                      {
                        type: "MULTIPLE_CHOICE" as QuestionType,
                        label: "Multiple Choice",
                        desc: "Checkbox format · 2 or more correct options",
                      },
                      {
                        type: "FILL_IN_BLANK" as QuestionType,
                        label: "Fill in Blank",
                        desc: "Text input · Short answer / code completion",
                      },
                    ].map((item) => {
                      const isSelected = aiGenTypes.includes(item.type);
                      return (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => toggleGenType(item.type)}
                          className={`p-2.5 rounded-lg border text-left transition flex flex-col justify-between ${
                            isSelected
                              ? "border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-500"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-bold text-slate-800">{item.label}</span>
                            <input
                              type="checkbox"
                              readOnly
                              checked={isSelected}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5 cursor-pointer"
                            />
                          </div>
                          <span className="text-[11px] text-slate-500 mt-1 leading-snug">{item.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Cognitive Depth Focus */}
                <div className="space-y-2.5 pt-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    4. Cognitive Depth Allocation
                  </label>

                  <div className="space-y-2.5 bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5">
                    {[
                      {
                        key: "REMEMBER",
                        label: "Remember",
                        sub: "Recall & Syntax",
                        color: "accent-indigo-600",
                        badgeBg: "bg-indigo-50 text-indigo-700 border-indigo-200",
                      },
                      {
                        key: "UNDERSTAND",
                        label: "Understand",
                        sub: "Concepts & Semantics",
                        color: "accent-sky-600",
                        badgeBg: "bg-sky-50 text-sky-700 border-sky-200",
                      },
                      {
                        key: "APPLY",
                        label: "Apply",
                        sub: "Problem-Solving & Code",
                        color: "accent-emerald-600",
                        badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
                      },
                    ].map((lvl) => {
                      const val = bloomAllocation[lvl.key] ?? 25;
                      const exactCounts = getExactCountsForSkill(questionsPerSkill, bloomAllocation);
                      const qCountPerSkill = exactCounts[lvl.key] ?? 0;
                      const totalQCount =
                        currentSkill || (aiGenSkillTarget && aiGenSkillTarget !== "ALL")
                          ? qCountPerSkill
                          : qCountPerSkill * (skills.length || 1);

                      return (
                        <div key={lvl.key} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-800">{lvl.label}</span>
                              <span className="text-[11px] text-slate-400">({lvl.sub})</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-semibold text-slate-700">
                                {qCountPerSkill === 0 ? (
                                  "0 questions"
                                ) : (
                                  <>
                                    {qCountPerSkill} {qCountPerSkill === 1 ? "question" : "questions"}
                                    {!currentSkill && aiGenSkillTarget === "ALL" && skills.length > 1 && (
                                      <span className="text-slate-400 font-normal"> ({totalQCount} total)</span>
                                    )}
                                  </>
                                )}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${lvl.badgeBg}`}
                              >
                                {val}%
                              </span>
                            </div>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={val}
                            onChange={(e) =>
                              handleBloomSliderChange(lvl.key, Number(e.target.value))
                            }
                            className={`w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer ${lvl.color}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            </div>

            {/* STICKY / FIXED FOOTER */}
            <div className="p-4 px-6 border-t bg-slate-50/80 shrink-0 z-10 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsQuestionModalOpen(false)}
                className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 transition rounded-lg hover:bg-slate-100"
              >
                Cancel
              </button>
              {modalMode === "MANUAL" ? (
                <button
                  type="button"
                  disabled={isSubmittingQuestion}
                  onClick={handleSaveQuestion}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
                >
                  {isSubmittingQuestion ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <span>{editingQuestion ? "Update Question" : "Save Question"}</span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGenerateAi}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Generating Questions...
                    </>
                  ) : (
                    <>
                      <Layers className="w-4 h-4" />
                      Generate Questions
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED MODAL: Generate from Student Doubts & Pitfalls */}
      {isDoubtsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setIsDoubtsModalOpen(false)}
        >
          <div
            className="w-[95vw] sm:max-w-2xl md:max-w-3xl rounded-2xl bg-white shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* STICKY / FIXED HEADER */}
            <div className="p-5 sm:p-6 pb-4 border-b bg-white shrink-0 z-10 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Generate from Student Doubts
                    </h2>
                    <p className="text-xs text-slate-500">
                      Extracts recurring misconceptions from student inquiries &amp; chat logs
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsDoubtsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 rounded-lg p-1.5 hover:bg-slate-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* SCROLLABLE BODY */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">

            {/* Doubt Scope Selection (Whichever tab is selected is what gets generated) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Target Doubts
                </label>
                <span className="text-[11px] text-slate-500">
                  Select which set of doubts to generate questions for
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setUncoveredOnly(true)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    uncoveredOnly
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>Uncovered doubts</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full ${
                      uncoveredOnly ? "bg-indigo-50 text-indigo-700 font-bold border border-indigo-200" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {detectedPatterns.filter((p) => getCoveredCountForPattern(p.pattern) === 0).length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUncoveredOnly(false)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    !uncoveredOnly
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>All doubts</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full ${
                      !uncoveredOnly ? "bg-indigo-50 text-indigo-700 font-bold border border-indigo-200" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {detectedPatterns.length}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 pl-1">
                {uncoveredOnly
                  ? `Active target: ${visiblePatterns.length} theme(s) not yet tested in Question Bank.`
                  : `Active target: All ${visiblePatterns.length} detected theme(s).`}
              </p>
            </div>

            {/* Active Misconception Themes Overview (Solution C) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Active Misconception Themes
                </label>
                <div className="flex items-center gap-2">
                  {dismissedPatterns.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDismissedPatterns([])}
                      className="text-[11px] text-indigo-600 hover:underline font-medium"
                    >
                      Restore {dismissedPatterns.length} skipped
                    </button>
                  )}
                  <span className="text-[11px] font-medium text-slate-500">
                    {visiblePatterns.length} theme(s) active
                  </span>
                </div>
              </div>

              {isLoadingPatterns ? (
                <div className="p-4 border rounded-xl bg-slate-50 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
                  Analyzing student inquiry patterns across course chat logs...
                </div>
              ) : visiblePatterns.length > 0 ? (
                <div className="space-y-1.5 max-h-44 overflow-y-auto p-2 border rounded-xl bg-slate-50/70">
                  {visiblePatterns.map((p, idx) => {
                    const coveredCount = getCoveredCountForPattern(p.pattern);
                    return (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-white border border-slate-200/90 text-xs shadow-xs flex items-start justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-800 leading-snug">
                              {p.pattern}
                            </span>
                            {coveredCount > 0 ? (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                ✓ {coveredCount} in Bank
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80">
                                New / Uncovered
                              </span>
                            )}
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {p.inquiry_count} inquiries
                            </span>
                          </div>
                          {p.sample_question && (
                            <p className="text-[11px] text-slate-500 italic mt-1 line-clamp-1">
                              &ldquo;{p.sample_question}&rdquo;
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setDismissedPatterns((prev) => [...prev, p.pattern])}
                          title="Skip this theme for this generation batch"
                          className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 border rounded-xl bg-slate-50 text-xs text-slate-500 space-y-1">
                  {uncoveredOnly ? (
                    <>
                      <p className="font-medium text-slate-700">All detected doubt themes already have questions in your Question Bank!</p>
                      <p>Switch to <strong>All doubts</strong> above to generate additional variations, or restore skipped themes.</p>
                    </>
                  ) : (
                    <p>All themes were skipped. Click &ldquo;Restore skipped&rdquo; above to re-enable them.</p>
                  )}
                </div>
              )}
            </div>

            {/* Questions per Theme (Matching AI Gen Question) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  Questions per Theme
                </label>
                <span className="text-[11px] text-slate-500 font-medium">
                  {visiblePatterns.length > 0
                    ? `Each of ${visiblePatterns.length} active theme(s) gets this amount`
                    : "Questions generated for each active theme"}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 5].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      setQuestionsPerTheme(count);
                      setIsCustomPerTheme(false);
                    }}
                    className={`py-2 rounded-lg border text-xs font-semibold transition ${
                      !isCustomPerTheme && questionsPerTheme === count
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {count}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIsCustomPerTheme(true)}
                  className={`py-2 rounded-lg border text-xs font-semibold transition ${
                    isCustomPerTheme
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Custom
                </button>
              </div>

              {isCustomPerTheme && (
                <div className="flex items-center gap-2 pt-1.5">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={questionsPerTheme}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setQuestionsPerTheme(Math.min(10, Math.max(1, val || 1)));
                    }}
                    placeholder="e.g. 4"
                    className="w-24 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-slate-500">questions per theme (1 - 10)</span>
                </div>
              )}

              {/* Dynamic Distribution Guidance (Similar to AI Gen Question) */}
              <div className="flex items-center gap-2 text-xs text-slate-600 bg-indigo-50/70 border border-indigo-200/80 rounded-xl px-3.5 py-2.5 mt-2">
                <Info className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  {visiblePatterns.length > 0 ? (
                    <>
                      Will generate <strong>{questionsPerTheme} questions</strong> for each of the <strong>{visiblePatterns.length} active theme(s)</strong> (Total: <strong>{questionsPerTheme * visiblePatterns.length} questions</strong>).
                    </>
                  ) : (
                    <>
                      No active themes selected. Switch tabs or restore skipped themes above.
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Pedagogical & Assessment Guarantees Callout */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Assessment &amp; Generation Guarantees:
              </div>
              <ul className="text-slate-600 text-[11px] space-y-1 pl-1">
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>Anti-Duplicate Protection:</strong> AI cross-checks existing questions in your Question Bank and avoids repeating already-covered scenarios.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>Automatic Skill Classification:</strong> AI analyzes each generated question and maps it to the best-matching class skill automatically.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>Anti-Test-Taking Heuristic:</strong> The correct answer option is guaranteed never to be the longest option among the choices.</span>
                </li>
              </ul>
            </div>
            </div>

            {/* STICKY / FIXED FOOTER */}
            <div className="p-4 px-6 border-t bg-slate-50/80 shrink-0 z-10 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsDoubtsModalOpen(false)}
                className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 transition rounded-lg hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMining || visiblePatterns.length === 0}
                onClick={handleMineMisconceptions}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
              >
                {isMining ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Extracting Doubts &amp; Generating...
                  </>
                ) : (
                  <>
                    <HelpCircle className="w-4 h-4" />
                    Generate {visiblePatterns.length > 0 ? `${questionsPerTheme * visiblePatterns.length} Questions` : "from Doubts"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!questionToDelete} onOpenChange={(open) => !open && setQuestionToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Question</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this question from the Question Bank? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setQuestionToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteQuestion}>
              Delete Question
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
