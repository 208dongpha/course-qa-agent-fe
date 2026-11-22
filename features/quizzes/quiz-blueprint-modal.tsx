"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ClipboardCheck,
  AlertCircle,
  LoaderCircle,
  Shuffle,
  Info,
  Layers,
  Folder,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  quizApi,
  BlueprintAvailabilityResponse,
  QuizGenerateBlueprintRequest,
} from "@/lib/quiz-api";
import { skillApi, Skill } from "@/lib/skill-api";

// Question Formats (matching Question Bank)
const QUESTION_FORMAT_CONFIG = [
  {
    type: "SINGLE_CHOICE",
    label: "Single Choice",
    desc: "1 correct answer out of 4 options",
  },
  {
    type: "MULTIPLE_CHOICE",
    label: "Multiple Choice",
    desc: "Checkbox format · 2 or more correct options",
  },
  {
    type: "FILL_IN_BLANK",
    label: "Fill in Blank",
    desc: "Text input · Short answer / code completion",
  },
];

// Bloom Cognitive Taxonomy Configuration (matching Question Bank: Remember, Understand, Apply)
const BLOOM_LEVELS = [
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
];

interface QuizBlueprintModalProps {
  open: boolean;
  classId: string;
  onClose: () => void;
}

export function QuizBlueprintModal({ open, classId, onClose }: QuizBlueprintModalProps) {
  const router = useRouter();

  // Data states
  const [skills, setSkills] = React.useState<Skill[]>([]);
  const [availability, setAvailability] = React.useState<BlueprintAvailabilityResponse | null>(null);
  const [loadingData, setLoadingData] = React.useState(false);

  // Section 1: Assessment Title
  const [title, setTitle] = React.useState("");

  // Section 2: Learning Scope Target (Default: All Course Skills as full learning outcome)
  const [skillScope, setSkillScope] = React.useState<"ALL" | "SPECIFIC">("ALL");
  const [specificSkillId, setSpecificSkillId] = React.useState<string>("");

  // Section 3: Total Questions & Bloom Cognitive Levels (Standard Pyramid: Remember, Understand, Apply)
  const [totalQuestions, setTotalQuestions] = React.useState<number>(20);
  const [isCustomTotal, setIsCustomTotal] = React.useState<boolean>(false);
  const [bloomAllocation, setBloomAllocation] = React.useState<Record<string, number>>({
    REMEMBER: 50,
    UNDERSTAND: 30,
    APPLY: 20,
  });

  // Question Formats & Distribution (Matching Question Bank)
  const [selectedTypes, setSelectedTypes] = React.useState<string[]>([
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "FILL_IN_BLANK",
  ]);
  const [typeCounts, setTypeCounts] = React.useState<Record<string, number>>({
    SINGLE_CHOICE: 10,
    MULTIPLE_CHOICE: 5,
    FILL_IN_BLANK: 5,
  });

  // Section 4: Options
  const [autoGenerateMissing, setAutoGenerateMissing] = React.useState(true);
  const [shuffleQuestions, setShuffleQuestions] = React.useState(true);
  const [shuffleOptions, setShuffleOptions] = React.useState(true);
  const [showSolutionsAfterSubmission, setShowSolutionsAfterSubmission] = React.useState(true);

  // Advanced Settings Collapsible
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  // Submission state
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Load skills & availability when dialog opens
  React.useEffect(() => {
    if (!open) return;
    let active = true;

    async function fetchData() {
      try {
        setLoadingData(true);
        setError(null);
        const [loadedSkills, avail] = await Promise.all([
          skillApi.listClassSkills(classId).catch(() => []),
          quizApi.getBlueprintAvailability(classId).catch(() => null),
        ]);
        if (!active) return;
        setSkills(loadedSkills);
        setAvailability(avail);
        if (loadedSkills.length > 0) {
          setSpecificSkillId(loadedSkills[0].id);
        }
        setTitle(
          (prev) =>
            prev ||
            `Assessment Quiz - ${new Date().toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}`,
        );
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load skills or question bank.");
      } finally {
        if (active) setLoadingData(false);
      }
    }

    fetchData();
    return () => {
      active = false;
    };
  }, [open, classId]);

  // Determine active target skill IDs based on scope selection
  const effectiveSkillIds = React.useMemo(() => {
    if (skillScope === "ALL") {
      return skills.map((s) => s.id);
    }
    return specificSkillId ? [specificSkillId] : skills[0] ? [skills[0].id] : [];
  }, [skillScope, specificSkillId, skills]);

  const selectedSkill = React.useMemo(() => {
    return skills.find((s) => s.id === specificSkillId) || skills[0] || null;
  }, [skills, specificSkillId]);

  // Exact question count per cognitive level calculation (Remember, Understand, Apply)
  const getExactCounts = React.useCallback(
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
    [],
  );

  const exactCounts = React.useMemo(
    () => getExactCounts(totalQuestions, bloomAllocation),
    [totalQuestions, bloomAllocation, getExactCounts],
  );

  // Slider change handler (maintains sum = 100% across other sliders)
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
        let allocated = 0;
        otherKeys.forEach((k, idx) => {
          if (idx === otherKeys.length - 1) {
            updated[k] = Math.max(0, remaining - allocated);
          } else {
            const ratio = prev[k] / otherSum;
            const share = Math.round(remaining * ratio);
            updated[k] = Math.max(0, share);
            allocated += share;
          }
        });
      }
      return updated;
    });
  };

  // Distribute question counts evenly across active formats
  const distributeCountAcrossTypes = React.useCallback(
    (total: number, activeTypes: string[]): Record<string, number> => {
      if (activeTypes.length === 0) return {};
      const base = Math.floor(total / activeTypes.length);
      const rem = total % activeTypes.length;
      const res: Record<string, number> = {};
      activeTypes.forEach((t, i) => {
        res[t] = base + (i < rem ? 1 : 0);
      });
      return res;
    },
    [],
  );

  const handleTotalQuestionsChange = (newTotal: number) => {
    setTotalQuestions(newTotal);
    setTypeCounts((prev) => {
      const active = selectedTypes;
      if (active.length === 0) return prev;
      const currentSum = active.reduce((sum, t) => sum + (prev[t] ?? 0), 0);
      if (currentSum === 0) {
        return distributeCountAcrossTypes(newTotal, active);
      }
      const raw = active.map((t) => {
        const ratio = (prev[t] ?? 0) / currentSum;
        const exact = newTotal * ratio;
        return { type: t, floor: Math.floor(exact), rem: exact - Math.floor(exact) };
      });
      let remCount = newTotal - raw.reduce((acc, r) => acc + r.floor, 0);
      const sorted = [...raw].sort((a, b) => b.rem - a.rem);
      const nextCounts: Record<string, number> = {};
      raw.forEach((r) => {
        nextCounts[r.type] = r.floor;
      });
      for (let i = 0; i < sorted.length && remCount > 0; i++) {
        nextCounts[sorted[i].type] += 1;
        remCount -= 1;
      }
      return nextCounts;
    });
  };

  const toggleType = (t: string) => {
    let nextTypes: string[];
    if (selectedTypes.includes(t)) {
      if (selectedTypes.length <= 1) {
        return; // Keep at least one type active
      }
      nextTypes = selectedTypes.filter((x) => x !== t);
    } else {
      nextTypes = [...selectedTypes, t];
    }
    setSelectedTypes(nextTypes);
    setTypeCounts(distributeCountAcrossTypes(totalQuestions, nextTypes));
  };

  const handleTypeCountChange = (t: string, val: number) => {
    const clamped = Math.max(0, Math.min(totalQuestions, isNaN(val) ? 0 : val));
    setTypeCounts((prev) => ({
      ...prev,
      [t]: clamped,
    }));
  };

  const totalTypeCountAllocated = React.useMemo(() => {
    return selectedTypes.reduce((sum, t) => sum + (typeCounts[t] ?? 0), 0);
  }, [selectedTypes, typeCounts]);

  // Bank counts helper for each level across the effective skills
  const bankCountForLevel = React.useCallback(
    (level: string) => {
      if (!availability) return 0;
      const skillSet = new Set(effectiveSkillIds);
      const targetLvl = level.toUpperCase();
      return availability.cells
        .filter((c) => skillSet.has(c.skill_id) && c.difficulty.toUpperCase() === targetLvl)
        .reduce((sum, c) => sum + c.available_in_bank, 0);
    },
    [availability, effectiveSkillIds],
  );

  const totalBankAvailable = React.useMemo(() => {
    if (!availability) return 0;
    const keys = ["REMEMBER", "UNDERSTAND", "APPLY"];
    return keys.reduce((sum, k) => sum + bankCountForLevel(k), 0);
  }, [bankCountForLevel, availability]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please provide an assessment title.");
      return;
    }
    if (effectiveSkillIds.length === 0) {
      setError("Please select at least one competency skill.");
      return;
    }
    if (totalQuestions <= 0) {
      setError("Please specify a valid total number of questions.");
      return;
    }

    const activeLevels = Object.keys(exactCounts).filter((k) => exactCounts[k] > 0);
    if (activeLevels.length === 0) {
      setError("Please allocate at least one cognitive level with > 0% depth.");
      return;
    }

    if (selectedTypes.length === 0) {
      setError("Please select at least one question format.");
      return;
    }

    if (totalTypeCountAllocated !== totalQuestions) {
      setError(
        `Total allocated questions across formats (${totalTypeCountAllocated}) does not match the total questions requested (${totalQuestions}). Click "Auto-balance" or adjust the counts.`
      );
      return;
    }

    // Check bank availability if autoGenerateMissing is false
    if (!autoGenerateMissing) {
      for (const lvl of activeLevels) {
        const needed = exactCounts[lvl];
        const avail = bankCountForLevel(lvl);
        if (avail < needed) {
          setError(
            `Question Bank has only ${avail}/${needed} questions for '${lvl}'. Enable On-Demand AI Fallback to generate missing questions automatically.`,
          );
          return;
        }
      }
    }

    try {
      setSubmitting(true);
      setError(null);

      // Build custom_distribution distributing questions per level across effective skills
      const custom_distribution: { skill_id: string; difficulty: string; count: number }[] = [];
      for (const lvl of activeLevels) {
        const neededForLvl = exactCounts[lvl];
        const base = Math.floor(neededForLvl / effectiveSkillIds.length);
        const rem = neededForLvl % effectiveSkillIds.length;

        effectiveSkillIds.forEach((skillId, index) => {
          const count = base + (index < rem ? 1 : 0);
          if (count > 0) {
            custom_distribution.push({
              skill_id: skillId,
              difficulty: lvl,
              count,
            });
          }
        });
      }

      const payload: QuizGenerateBlueprintRequest = {
        title: title.trim(),
        description: null,
        time_limit_minutes: 45,
        passing_percentage: 70,
        max_attempts: 1,
        target_skill_ids: effectiveSkillIds,
        target_levels: activeLevels,
        questions_per_level: Math.max(1, Math.round(totalQuestions / (effectiveSkillIds.length * activeLevels.length || 1))),
        custom_distribution,
        question_types: selectedTypes,
        type_distribution: typeCounts,
        auto_generate_missing: autoGenerateMissing,
        shuffle_questions: shuffleQuestions,
        shuffle_options: shuffleOptions,
        show_solutions_after_submission: showSolutionsAfterSubmission,
      };

      const quiz = await quizApi.generateFromBlueprint(classId, payload);
      onClose();
      router.push(`/teacher/class/${classId}/quizzes/${quiz.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate quiz from question bank.");
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next && !submitting ? onClose() : undefined)}>
      <DialogContent className="max-h-[92vh] w-[95vw] sm:max-w-3xl md:max-w-4xl lg:max-w-5xl p-0 flex flex-col gap-0 overflow-hidden bg-white shadow-2xl rounded-2xl">
        <form onSubmit={handleSubmit} className="flex flex-col h-full max-h-[92vh] overflow-hidden">
          {/* STICKY / FIXED HEADER */}
          <div className="p-5 sm:p-6 border-b bg-white shrink-0 z-10 shadow-xs">
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                  <ClipboardCheck className="size-5" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    Generate Quiz from Question Bank
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    Assemble an assessment sampled directly from the Question Bank across course learning outcomes and cognitive depth tiers.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
          </div>

          {/* SCROLLABLE BODY */}
          <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-6">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Section 1: Assessment Title */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              1. Quiz Title
            </h4>
            <Input
              id="quiz-title"
              placeholder="e.g. Midterm Competency Assessment"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 text-sm font-medium"
              required
            />
          </div>

          {/* Section 2: Learning Scope Target (Default: All Course Skills as full learning outcome) */}
          <div className="space-y-2.5 border-t pt-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                2. Learning Scope Target
              </h4>
              <span className="text-xs text-slate-500 font-medium">
                {skillScope === "ALL" ? `All ${skills.length} Course Skills` : "Single Skill Focused"}
              </span>
            </div>

            {loadingData ? (
              <div className="py-3 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <LoaderCircle className="size-4 animate-spin text-indigo-600" />
                Loading course skills...
              </div>
            ) : skills.length === 0 ? (
              <div className="p-3 rounded-lg border border-dashed text-center text-xs text-slate-500">
                No skills defined for this class yet.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSkillScope("ALL")}
                    className={`p-3 rounded-lg border text-left transition flex items-start justify-between ${
                      skillScope === "ALL"
                        ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500 text-indigo-950 font-bold"
                        : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div>
                      <span className="text-xs font-bold block flex items-center gap-1.5">
                        <Layers className="size-3.5 text-indigo-600" /> All Course Skills (Recommended)
                      </span>
                      <span className="text-[11px] text-slate-500 font-normal mt-0.5 block">
                        Full course learning outcomes across all {skills.length} skills
                      </span>
                    </div>
                    <input
                      type="radio"
                      name="skillScope"
                      checked={skillScope === "ALL"}
                      onChange={() => setSkillScope("ALL")}
                      className="mt-0.5 text-indigo-600 pointer-events-none"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSkillScope("SPECIFIC");
                      if (!specificSkillId && skills.length > 0) {
                        setSpecificSkillId(skills[0].id);
                      }
                    }}
                    className={`p-3 rounded-lg border text-left transition flex items-start justify-between ${
                      skillScope === "SPECIFIC"
                        ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500 text-indigo-950 font-bold"
                        : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div>
                      <span className="text-xs font-bold block flex items-center gap-1.5">
                        <Folder className="size-3.5 text-indigo-600" /> Specific Skill
                      </span>
                      <span className="text-[11px] text-slate-500 font-normal mt-0.5 block">
                        Target a single module or focused skill
                      </span>
                    </div>
                    <input
                      type="radio"
                      name="skillScope"
                      checked={skillScope === "SPECIFIC"}
                      onChange={() => setSkillScope("SPECIFIC")}
                      className="mt-0.5 text-indigo-600 pointer-events-none"
                    />
                  </button>
                </div>

                {skillScope === "ALL" && skills.length > 0 && (
                  <div className="flex items-center justify-between px-3.5 py-2.5 bg-indigo-50/70 border border-indigo-100/90 rounded-xl text-xs text-indigo-950">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <span className="text-indigo-600 font-extrabold">Automatic distribution:</span>
                      <span>
                        ~<strong>{Math.max(1, Math.round(totalQuestions / skills.length))} questions</strong> / skill ({skills.length} course skills)
                      </span>
                    </span>
                    <span className="text-[11px] text-indigo-600 font-medium">
                      Balanced across course learning outcomes
                    </span>
                  </div>
                )}

                {skillScope === "SPECIFIC" && skills.length > 0 && (
                  <div className="pt-1.5">
                    <Label htmlFor="specific-skill-select" className="text-xs font-semibold text-slate-700 block mb-1">
                      Choose Skill to Assess:
                    </Label>
                    <Select
                      value={specificSkillId}
                      onValueChange={(val) => setSpecificSkillId(val)}
                    >
                      <SelectTrigger id="specific-skill-select" className="w-full h-9 text-xs">
                        <SelectValue placeholder="Choose a skill to assess" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {skills.map((s) => (
                          <SelectItem key={s.id} value={s.id} className="text-xs">
                            {s.code} — {s.name} {s.category ? `(${s.category})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 3: Questions & Formats */}
          <div className="space-y-4 border-t pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              3. Questions & Formats
            </h4>

            {/* Total Questions Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-slate-700">
                  Total Questions: <span className="text-indigo-600 font-extrabold text-sm">{totalQuestions}</span>
                </Label>
                <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 font-bold text-xs">
                  {totalBankAvailable} available in Bank
                </Badge>
              </div>

              <div className="grid grid-cols-6 gap-2">
                {[10, 15, 20, 25, 30].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      setIsCustomTotal(false);
                      handleTotalQuestionsChange(count);
                    }}
                    className={`py-2 rounded-lg border text-xs font-semibold transition ${
                      !isCustomTotal && totalQuestions === count
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {count}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIsCustomTotal(true)}
                  className={`py-2 rounded-lg border text-xs font-semibold transition ${
                    isCustomTotal
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Custom
                </button>
              </div>

              {isCustomTotal && (
                <div className="flex items-center gap-2 pt-1.5">
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={totalQuestions}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      handleTotalQuestionsChange(Math.min(100, Math.max(1, val || 1)));
                    }}
                    placeholder="e.g. 20"
                    className="w-24 h-8 text-xs font-semibold"
                  />
                  <span className="text-xs text-slate-500">total questions (1 - 100)</span>
                </div>
              )}
            </div>

            {/* Question Formats & Distribution */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-xs font-semibold text-slate-700 block">
                    Question Formats & Distribution
                  </Label>
                  <span className="text-[11px] text-slate-500">
                    Control format types and allocate exact quantities.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded ${
                      totalTypeCountAllocated === totalQuestions
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {totalTypeCountAllocated} / {totalQuestions} allocated
                  </span>
                  {totalTypeCountAllocated !== totalQuestions && (
                    <button
                      type="button"
                      onClick={() =>
                        setTypeCounts(distributeCountAcrossTypes(totalQuestions, selectedTypes))
                      }
                      className="text-xs text-indigo-600 hover:text-indigo-700 font-semibold underline underline-offset-2"
                    >
                      Auto-balance
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {QUESTION_FORMAT_CONFIG.map((item) => {
                  const isSelected = selectedTypes.includes(item.type);
                  const bankCount = availability?.bank_type_counts?.[item.type] ?? 0;
                  const targetCount = typeCounts[item.type] ?? 0;
                  const isSufficient = bankCount >= targetCount;

                  return (
                    <div
                      key={item.type}
                      className={`p-3 rounded-lg border transition flex flex-col justify-between ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-500"
                          : "border-slate-200 bg-white hover:bg-slate-50 opacity-70"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between w-full">
                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleType(item.type)}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4 cursor-pointer"
                            />
                            <span className="text-xs font-bold text-slate-800">{item.label}</span>
                          </label>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 pl-6 leading-tight">
                          {item.desc}
                        </p>
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-200/70 flex items-center justify-between pl-6 text-xs">
                        <span
                          className={`text-[11px] font-medium ${
                            isSufficient ? "text-slate-500" : "text-amber-600 font-semibold"
                          }`}
                        >
                          {bankCount} in bank
                        </span>

                        {isSelected ? (
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min={0}
                              max={totalQuestions}
                              value={targetCount}
                              onChange={(e) =>
                                handleTypeCountChange(item.type, Number(e.target.value))
                              }
                              className="w-14 h-7 text-xs font-bold text-center px-1"
                            />
                            <span className="text-[11px] text-slate-400">items</span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Excluded</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Collapsible Advanced Settings: Bloom Cognitive Depth & Generation Options */}
          <div className="border-t pt-2">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="w-full flex items-center justify-between p-3.5 rounded-xl border border-slate-200/90 bg-slate-50/80 hover:bg-slate-100 transition text-left group"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                  <SlidersHorizontal className="size-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800">
                    Advanced Settings (Cognitive Depth & Exam Options)
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {showAdvanced
                      ? "Click to collapse advanced settings"
                      : "Cognitive depth allocation (Remember, Understand, Apply) & exam options"}
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`size-4 text-slate-400 transition-transform duration-200 group-hover:text-slate-600 ${
                  showAdvanced ? "rotate-180" : ""
                }`}
              />
            </button>

            {showAdvanced && (
              <div className="mt-4 space-y-6 pt-1">
                {/* Cognitive Depth Allocation */}
                <div className="space-y-3">
                  <Label className="text-xs font-semibold text-slate-700">
                    Cognitive Depth Allocation
                  </Label>

                  <div className="space-y-2.5 bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5">
                    {BLOOM_LEVELS.map((lvl) => {
                      const val = bloomAllocation[lvl.key] ?? 25;
                      const neededCount = exactCounts[lvl.key] ?? 0;
                      const bankCount = bankCountForLevel(lvl.key);
                      const isSufficient = bankCount >= neededCount;

                      return (
                        <div key={lvl.key} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-800">{lvl.label}</span>
                              <span className="text-[11px] text-slate-400">({lvl.sub})</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-semibold text-slate-700">
                                {neededCount === 0 ? (
                                  "0 questions"
                                ) : (
                                  <>
                                    <strong>{neededCount}</strong> {neededCount === 1 ? "question" : "questions"}
                                    <span className={`ml-1 font-normal ${isSufficient ? "text-emerald-600" : "text-amber-600"}`}>
                                      ({bankCount} in bank)
                                    </span>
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

                  {/* Dynamic Guidance Banner */}
                  <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    <Info className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>
                      {skillScope === "ALL" ? (
                        <>
                          Will assemble <strong>{totalQuestions} questions</strong> across all{" "}
                          <strong>{skills.length} course skills</strong>:{" "}
                          {Object.entries(exactCounts)
                            .filter(([, count]) => count > 0)
                            .map(([lvl, count]) => `${count} ${lvl.toLowerCase()}`)
                            .join(", ")}.
                        </>
                      ) : (
                        <>
                          Will assemble <strong>{totalQuestions} questions</strong> strictly for{" "}
                          <strong>{selectedSkill ? `${selectedSkill.code} (${selectedSkill.name})` : "the selected skill"}</strong>:{" "}
                          {Object.entries(exactCounts)
                            .filter(([, count]) => count > 0)
                            .map(([lvl, count]) => `${count} ${lvl.toLowerCase()}`)
                            .join(", ")}.
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* Section 4: Options */}
                <div className="space-y-2.5 border-t pt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    4. Generation Options
                  </h4>

                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={autoGenerateMissing}
                      onChange={(e) => setAutoGenerateMissing(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-800">
                        On-Demand Question Generation Fallback (Synthesize missing questions)
                      </span>
                      <p className="text-[11px] text-slate-500">
                        If Question Bank has fewer questions than needed for any tier, automatically synthesizes missing questions from class documents and adds them to the bank.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={showSolutionsAfterSubmission}
                      onChange={(e) => setShowSolutionsAfterSubmission(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-800">
                        Allow students to view answer key & explanations after submission
                      </span>
                      <p className="text-[11px] text-slate-500">
                        When enabled, students see correct answers and explanations after submitting. Uncheck for strict exams.
                      </p>
                    </div>
                  </label>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={shuffleQuestions}
                        onChange={(e) => setShuffleQuestions(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <Shuffle className="size-3.5 text-slate-400" />
                      <span>Shuffle question sequence</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={shuffleOptions}
                        onChange={(e) => setShuffleOptions(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <Shuffle className="size-3.5 text-slate-400" />
                      <span>Shuffle options (A, B, C, D)</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky / Fixed Footer Actions */}
          <div className="p-4 px-6 border-t bg-slate-50/80 shrink-0 z-10">
            <DialogFooter className="flex items-center justify-end gap-2 sm:gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || totalQuestions === 0}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs"
              >
                {submitting ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin mr-1.5" />
                    Sampling & Assembling Quiz...
                  </>
                ) : (
                  <>
                    <ClipboardCheck className="size-4 mr-1.5" />
                    Generate Quiz
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
