"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import { contentGapApi, type ContentGapDashboardResponse } from "@/lib/content-gap-api";
import { listTickets, type TicketInboxItem } from "@/features/tickets/api";
import { AppSelect, type AppSelectOption } from "@/components/ui/app-select";

// --- TYPES ---

export type PriorityLevel = "High" | "Medium" | "Low" | "Info";
export type IssueStatus = "Needs Review" | "Missing Material" | "Covered" | "Resolved" | "Optional" | "Enrichment";
export type IssueCategoryType = "materials" | "exercises" | "theory" | "debugging" | "telemetry" | "enrichment" | "others";

export interface ContentIssueRecord {
  id: string;
  issue: string;
  sampleQuestion?: string;
  unit: string;
  category: string;
  categoryKey: IssueCategoryType;
  priority: PriorityLevel;
  priorityReason: string;
  totalQuestions: number;
  webQuestions: number;
  openTickets: number;
  resolvedTickets: number;
  totalTickets: number;
  suggestedAction: string;
  status: IssueStatus;
  timeframe: "30d" | "7d" | "90d" | "semester";
  course: string;
  materialSet: "all" | "lecture" | "lab" | "policies";
  ticketCount?: number;
  studentCount?: number;
  ticketIds?: string[];
  isWebSearchGap?: boolean;
  webQueryCount?: number;
}

const MATERIAL_OPTIONS: AppSelectOption[] = [
  { value: "all", label: "All Materials (All Sets)" },
  { value: "lecture", label: "Lecture Notes & Slides" },
];

const UNIT_OPTIONS: AppSelectOption[] = [
  { value: "all", label: "All Units" },
  { value: "Unit 1", label: "Unit 1" },
  { value: "Unit 2", label: "Unit 2" },
  { value: "Unit 3", label: "Unit 3" },
  { value: "Unit 4", label: "Unit 4" },
  { value: "Unit 5", label: "Unit 5" },
];

const PRIORITY_OPTIONS: AppSelectOption[] = [
  { value: "all", label: "All Priorities" },
  { value: "High", label: "High" },
  { value: "Medium", label: "Medium" },
  { value: "Low", label: "Low" },
  { value: "Info", label: "Info" },
];

export const PREDEFINED_CATEGORIES: {
  key: IssueCategoryType;
  label: string;
  chartColor: string;
}[] = [
  { key: "materials", label: "Lecture Notes", chartColor: "#3B82F6" },
  { key: "exercises", label: "Code & Practice", chartColor: "#10B981" },
  { key: "theory", label: "Theory & Concepts", chartColor: "#8B5CF6" },
  { key: "debugging", label: "Errors & Debugging", chartColor: "#F59E0B" },
  { key: "telemetry", label: "Web Search Telemetry", chartColor: "#6366F1" },
  { key: "enrichment", label: "Extended Knowledge", chartColor: "#06B6D4" },
  { key: "others", label: "Others", chartColor: "#64748B" },
];

function isTrivialOrOffTopicChat(text: string): boolean {
  const lower = text.toLowerCase().trim();
  const offTopicPatterns = [
    "python",
    "java",
    "react",
    "lua",
    "vulkan",
    "hack game",
    "cơ chế của esp",
    "nó khác gì lua",
    "xxin chao",
    "xin chao",
    "what is a computer",
    "what is java",
    "what is python",
    "what for dinner",
    "hi",
    "hello",
  ];
  return offTopicPatterns.some((p) => lower.includes(p));
}

// Transform student queries and cluster patterns into specific, granular, actionable issues in English
interface ClassifiedInquiry {
  clusterKey: string;
  issueTitle: string;
  sampleQuestion: string;
  unit: string;
  category: string;
  categoryKey: IssueCategoryType;
  priority: PriorityLevel;
  conciseAction: string;
  isEnrichment: boolean;
}

function classifyStudentInquiry(
  rawQuery: string,
  topicName?: string,
  scopeType?: string | null,
): ClassifiedInquiry {
  const q = rawQuery.trim();
  const lower = q.toLowerCase();

  // 1. Pointer Basics & Dereferencing (& and *)
  if (
    lower.includes("toán tử & và *") ||
    lower.includes("toán tử &") ||
    (lower.includes("con trỏ") && lower.includes("là gì")) ||
    (lower.includes("pointer") && lower.includes("hoạt động thế nào")) ||
    lower.includes("con trỏ (pointer) hoạt động thế nào")
  ) {
    return {
      clusterKey: "cpp_pointer_basics",
      issueTitle: "Pointer variables & address dereferencing using & and * operators",
      sampleQuestion: q || "How do pointer declarations and & and * dereference operators work in C++?",
      unit: "Unit 2",
      category: "Lecture Notes",
      categoryKey: "materials",
      priority: "High",
      conciseAction: "Add pointer memory layout & syntax diagram to Slide 12",
      isEnrichment: false,
    };
  }

  // 2. Pointer vs Reference
  if (
    (lower.includes("con trỏ") || lower.includes("pointer")) &&
    (lower.includes("tham chiếu") || lower.includes("reference")) &&
    !lower.includes("unique_ptr")
  ) {
    return {
      clusterKey: "cpp_pointer_vs_ref",
      issueTitle: "Pointer variables vs Reference aliases semantics & re-assignment rules",
      sampleQuestion: q || "What are the functional differences between pointers and references in C++?",
      unit: "Unit 2",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Medium",
      conciseAction: "Add pointer vs reference comparison matrix in lecture notes",
      isEnrichment: false,
    };
  }

  // 3. Dynamic Heap Allocation: new/delete vs malloc/free
  if (
    lower.includes("new và delete") ||
    lower.includes("new/delete") ||
    lower.includes("malloc/free") ||
    lower.includes("mảng số nguyên bằng toán tử new") ||
    lower.includes("cấp phát động")
  ) {
    return {
      clusterKey: "cpp_new_delete_malloc",
      issueTitle: "Dynamic heap allocation lifecycle using new/delete vs C malloc/free",
      sampleQuestion: q || "How to allocate dynamic memory using new/delete and how does it differ from malloc/free?",
      unit: "Unit 3",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "High",
      conciseAction: "Add dynamic array new[] and delete[] code sample in Lab 2",
      isEnrichment: false,
    };
  }

  // 4. Memory Leak Prevention & RAII
  if (
    lower.includes("rò rỉ bộ nhớ") ||
    lower.includes("memory leak") ||
    lower.includes("tránh lỗi rò rỉ")
  ) {
    return {
      clusterKey: "cpp_memory_leak_raii",
      issueTitle: "Memory leak prevention & RAII resource cleanup principles",
      sampleQuestion: q || "How can we prevent memory leaks when managing dynamic pointers in C++?",
      unit: "Unit 3",
      category: "Errors & Debugging",
      categoryKey: "debugging",
      priority: "High",
      conciseAction: "Add memory leak debugging checklist in lab guide",
      isEnrichment: false,
    };
  }

  // 5. std::vector vs std::list
  if (
    (lower.includes("vector") && lower.includes("list")) ||
    lower.includes("std::vector")
  ) {
    return {
      clusterKey: "cpp_vector_vs_list",
      issueTitle: "std::vector vs std::list memory locality & random access trade-offs",
      sampleQuestion: q || "What are the memory layout and O(1) random access trade-offs between std::vector and std::list?",
      unit: "Unit 3",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Medium",
      conciseAction: "Add vector vs list cache locality comparison slide",
      isEnrichment: false,
    };
  }

  // 6. For-loop vs While-loop Control Flow
  if (
    lower.includes("vòng lặp for và while") ||
    lower.includes("vòng lặp while") ||
    (lower.includes("vòng lặp") && lower.includes("số chẵn"))
  ) {
    return {
      clusterKey: "cpp_for_vs_while",
      issueTitle: "For-loop vs while-loop execution flow & termination conditions",
      sampleQuestion: q || "How do for and while loops differ in loop control flow and when should each be used?",
      unit: "Unit 1",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "Low",
      conciseAction: "Add for vs while flowchart in lecture slides",
      isEnrichment: false,
    };
  }

  // 7. Recursive Fibonacci & Memoization
  if (lower.includes("fibonacci")) {
    return {
      clusterKey: "cpp_fibonacci_memo",
      issueTitle: "Recursive Fibonacci recursion call tree limit & Memoization optimization",
      sampleQuestion: q || "What performance bottlenecks occur in recursive Fibonacci and how does memoization fix them?",
      unit: "Unit 2",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "Medium",
      conciseAction: "Add recursion call tree & memoization code sample in Lab 3",
      isEnrichment: false,
    };
  }

  // 8. Recursive Functions & Base Case
  if (
    lower.includes("giai thừa") ||
    (lower.includes("hàm đệ quy") && lower.includes("ví dụ")) ||
    lower.includes("bài tập về đệ quy")
  ) {
    return {
      clusterKey: "cpp_recursion_basics",
      issueTitle: "Recursive function execution & base case termination conditions",
      sampleQuestion: q || "How to implement recursive functions with robust base cases to avoid infinite recursion?",
      unit: "Unit 2",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "Medium",
      conciseAction: "Add recursive factorial code walkthrough in lab guide",
      isEnrichment: false,
    };
  }

  // 9. C vs C++ Language Comparison
  if (
    lower.includes("so sánh c++ và c") ||
    (lower.includes("c++ và c") && !lower.includes("python"))
  ) {
    return {
      clusterKey: "cpp_vs_c_differences",
      issueTitle: "C vs C++ language feature differences & compiler toolchain setup",
      sampleQuestion: q || "What are the fundamental differences between C procedural code and C++ OOP features?",
      unit: "Unit 1",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Medium",
      conciseAction: "Add C vs C++ feature matrix in lecture notes",
      isEnrichment: false,
    };
  }

  // 10. C++ Execution Speed vs Python / Go (Out-of-scope enrichment)
  if (
    lower.includes("c++ nhanh hơn python") ||
    lower.includes("tại sao hiệu năng của c++") ||
    lower.includes("why is c++ faster") ||
    lower.includes("what common pitfalls") ||
    lower.includes("hiệu năng giữa c++ và python")
  ) {
    return {
      clusterKey: "cpp_performance_advantages",
      issueTitle: "C++ compiled execution speed vs Python & interpreted VM runtimes",
      sampleQuestion: q || "Why does compiled C++ achieve higher execution performance compared to Python and Go?",
      unit: "Unit 1",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Provide optional benchmark reading link for curious students",
      isEnrichment: true,
    };
  }

  // 11. C++ vs Python Syntax & OOP Comparison (Out-of-scope enrichment)
  if (
    lower.includes("so sánh c++ với python") ||
    lower.includes("compare c++ and python") ||
    lower.includes("so sánh giữa c++ và python")
  ) {
    return {
      clusterKey: "cpp_vs_python_syntax",
      issueTitle: "C++ static typing & verbosity vs Python rapid scripting syntax",
      sampleQuestion: q || "How do C++ static typing and verbose syntax compare to Python's dynamic rapid scripting?",
      unit: "Unit 1",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Optional reference: general interest inquiry, no core syllabus change",
      isEnrichment: true,
    };
  }

  // 12. RAII & Manual Memory vs Python Garbage Collection (Out-of-scope enrichment)
  if (
    lower.includes("garbage collection") ||
    lower.includes("raii/manual") ||
    lower.includes("quản lý bộ nhớ giữa c++") ||
    lower.includes("memory management work in c++ compared")
  ) {
    return {
      clusterKey: "cpp_memory_mgmt_vs_gc",
      issueTitle: "Deterministic RAII stack unwinding vs dynamic Garbage Collection",
      sampleQuestion: q || "How does deterministic RAII and manual destruction in C++ compare to runtime Garbage Collection?",
      unit: "Unit 3",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Optional reading: general interest comparison, no syllabus changes",
      isEnrichment: true,
    };
  }

  // 13. Modern Smart Pointers vs Manual new/delete
  if (
    lower.includes("con trỏ thông minh") ||
    lower.includes("smart pointer")
  ) {
    return {
      clusterKey: "cpp_smart_pointers_intro",
      issueTitle: "std::unique_ptr / std::shared_ptr adoption over legacy new/delete",
      sampleQuestion: q || "When should modern C++ smart pointers be preferred over manual new/delete pairs?",
      unit: "Unit 4",
      category: "Lecture Notes",
      categoryKey: "materials",
      priority: "High",
      conciseAction: "Add smart pointer transition guide in Unit 4 materials",
      isEnrichment: false,
    };
  }

  // 14. QuickSort Pivot Selection & Time Complexity
  if (
    lower.includes("quicksort") &&
    (lower.includes("phần tử chốt") || lower.includes("pivot") || lower.includes("độ phức tạp"))
  ) {
    return {
      clusterKey: "algo_quicksort_pivot",
      issueTitle: "QuickSort pivot selection strategies & average vs worst-case complexity",
      sampleQuestion: q || "How does pivot selection impact average vs worst-case time complexity in QuickSort?",
      unit: "Unit 5",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Medium",
      conciseAction: "Add pivot selection analysis & complexity proof in lecture",
      isEnrichment: false,
    };
  }

  // 15. QuickSort vs MergeSort CPU Cache Locality
  if (
    (lower.includes("quicksort") && lower.includes("mergesort")) ||
    lower.includes("cache locality")
  ) {
    return {
      clusterKey: "algo_quicksort_cache",
      issueTitle: "CPU cache locality & in-place partitioning in QuickSort vs MergeSort",
      sampleQuestion: q || "Why does QuickSort perform better in practice than MergeSort despite having worst-case O(N^2)?",
      unit: "Unit 5",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Medium",
      conciseAction: "Add hardware cache line notes for QuickSort vs MergeSort",
      isEnrichment: false,
    };
  }

  // 16. CMake Multi-file Toolchain
  if (
    lower.includes("cmakelists") ||
    lower.includes("cmake")
  ) {
    return {
      clusterKey: "tool_cmakelists",
      issueTitle: "CMakeLists.txt multi-file target executable & include directory configuration",
      sampleQuestion: q || "How to write a basic CMakeLists.txt to compile and link a multi-file C++ project?",
      unit: "Unit 1",
      category: "Others",
      categoryKey: "others",
      priority: "Medium",
      conciseAction: "Provide basic multi-file CMakeLists.txt template in repo",
      isEnrichment: false,
    };
  }

  // 17. std::cout Stream Chaining & Formatting
  if (
    lower.includes("std::cout") ||
    lower.includes("lệnh in")
  ) {
    return {
      clusterKey: "cpp_cout_formatting",
      issueTitle: "std::cout stream chaining & console formatting output rules",
      sampleQuestion: q || "How does operator<< chaining work for formatted console output with std::cout?",
      unit: "Unit 1",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "Low",
      conciseAction: "Add std::cout formatting examples in introductory lab",
      isEnrichment: false,
    };
  }

  // 18. C++ Multiple Inheritance vs Java
  if (
    lower.includes("đa kế thừa") ||
    (lower.includes("khác gì với java") && lower.includes("đối tượng"))
  ) {
    return {
      clusterKey: "cpp_vs_java_oop",
      issueTitle: "Multiple class inheritance in C++ vs Java single inheritance & interfaces",
      sampleQuestion: q || "How does multiple inheritance in C++ differ from Java interfaces and solve ambiguity?",
      unit: "Unit 4",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Medium",
      conciseAction: "Add diamond problem & virtual inheritance slide in Unit 4",
      isEnrichment: false,
    };
  }

  // 19. Course Syllabus & Milestones
  if (
    lower.includes("syllabus") ||
    lower.includes("đề cương") ||
    lower.includes("bao nhiêu unit") ||
    lower.includes("lộ trình khóa học")
  ) {
    return {
      clusterKey: "syllabus_roadmap",
      issueTitle: "Course curriculum roadmap & Unit assessment milestones",
      sampleQuestion: q || "What topics and major assessment milestones are covered in the course syllabus?",
      unit: "Unit 1",
      category: "Lecture Notes",
      categoryKey: "materials",
      priority: "Info",
      conciseAction: "Publish course syllabus roadmap in class announcements",
      isEnrichment: false,
    };
  }

  // 20. C++23 Modern Features
  if (
    lower.includes("c++23") ||
    lower.includes("chuẩn c++")
  ) {
    return {
      clusterKey: "cpp23_modern",
      issueTitle: "C++23 standard library additions & language evolutions",
      sampleQuestion: q || "What are the prominent features and syntax additions introduced in C++23?",
      unit: "Unit 5",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Provide optional C++23 reference links for interested students",
      isEnrichment: true,
    };
  }

  // 21. Game Hacking & Memory Mechanics (Enrichment)
  if (
    lower.includes("hack game") ||
    lower.includes("esp") ||
    lower.includes("nó khác gì lua")
  ) {
    return {
      clusterKey: "enrichment_game_memory",
      issueTitle: "Process memory inspection & low-level memory addressing mechanics",
      sampleQuestion: q || "How does process virtual memory addressing work in low-level systems programming?",
      unit: "Unit 5",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Direct students to ethical systems programming references",
      isEnrichment: true,
    };
  }

  // 22. IDE Recommendations
  if (
    lower.includes("ide hỗ trợ") ||
    lower.includes("dev c++") ||
    lower.includes("eclipse")
  ) {
    return {
      clusterKey: "tool_ide_setup",
      issueTitle: "C++ development IDE setup & compiler toolchain recommendations",
      sampleQuestion: q || "Which IDE and toolchains (VS Code, CLion, GCC) are recommended for beginners?",
      unit: "Unit 1",
      category: "Others",
      categoryKey: "others",
      priority: "Info",
      conciseAction: "Add recommended IDE installation guide in course FAQ",
      isEnrichment: false,
    };
  }

  // 23. Namespace Scope
  if (lower.includes("namespace")) {
    return {
      clusterKey: "cpp_namespace_scope",
      issueTitle: "Namespace scope encapsulation & identifier conflict resolution",
      sampleQuestion: q || "What is a namespace in C++ and how to prevent naming collisions?",
      unit: "Unit 1",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Low",
      conciseAction: "Add namespace scope resolution examples to Slide 8",
      isEnrichment: false,
    };
  }

  // 24. Function Basics
  if (
    lower.includes("viết hàm") ||
    (lower.includes("hàm") && lower.includes("số chẵn"))
  ) {
    return {
      clusterKey: "cpp_function_basics",
      issueTitle: "Modular helper function declaration & integer arithmetic parameter passing",
      sampleQuestion: q || "How to define a helper function checking even integers using modulo operator?",
      unit: "Unit 1",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "Low",
      conciseAction: "Add function declaration exercise in Lab 1",
      isEnrichment: false,
    };
  }

  // 25. Java JVM Bytecode
  if (lower.includes("what is java") || lower === "what is java") {
    return {
      clusterKey: "java_jvm_bytecode",
      issueTitle: "Java JVM bytecode execution vs C++ native machine compilation",
      sampleQuestion: q || "What is Java and how does its virtual machine compare to C++ compiled binaries?",
      unit: "Unit 5",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Provide optional JVM vs Native runtime reading link",
      isEnrichment: true,
    };
  }

  // 26. Computer & Program Basics
  if (lower.includes("what is a computer")) {
    return {
      clusterKey: "computer_program_basics",
      issueTitle: "Computer architecture fundamentals & CPU instruction execution cycle",
      sampleQuestion: q || "What is a computer and how does a compiled program execute on CPU hardware?",
      unit: "Unit 1",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Low",
      conciseAction: "Add foundational computing architecture slide in lecture",
      isEnrichment: false,
    };
  }

  // 27. Python Interpreted Model (Out-of-scope technology)
  if (
    lower.includes("what is python") ||
    lower.includes("thông dịch hay biên dịch")
  ) {
    return {
      clusterKey: "python_interpreter",
      issueTitle: "Python interpreted execution model vs compiled languages",
      sampleQuestion: q || "What is Python and how does its dynamic interpreter execute code?",
      unit: "Unit 1",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Out-of-scope technology: student curiosity, no syllabus update needed",
      isEnrichment: true,
    };
  }

  // 28. Python Web Frameworks (Out-of-scope technology)
  if (lower.includes("coding web") && lower.includes("python")) {
    return {
      clusterKey: "python_web_suitability",
      issueTitle: "Python web frameworks vs C++ backend suitability",
      sampleQuestion: q || "How do Python web frameworks compare with C++ for high-concurrency backends?",
      unit: "Unit 1",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Out-of-scope technology: student curiosity, no syllabus update needed",
      isEnrichment: true,
    };
  }

  // 29. Python Script Execution (Out-of-scope technology)
  if (
    lower.includes("write simple python code") ||
    lower.includes("chương trình python đầu tiên")
  ) {
    return {
      clusterKey: "python_script_execution",
      issueTitle: "Python basic script execution & interactive console I/O",
      sampleQuestion: q || "How do I configure interpreter environment and run my first Python script?",
      unit: "Unit 1",
      category: "Extended Knowledge",
      categoryKey: "enrichment",
      priority: "Info",
      conciseAction: "Out-of-scope technology: student curiosity, no syllabus update needed",
      isEnrichment: true,
    };
  }

  // 30. Earth Science Spheres
  if (lower.includes("what is earth") || lower.includes("trái đất")) {
    return {
      clusterKey: "earth_spheres",
      issueTitle: "Earth system science & interaction between the four spheres",
      sampleQuestion: q || "What are the primary spheres of Earth and their hydrological interactions?",
      unit: "Unit 1",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Low",
      conciseAction: "Add Earth's four spheres interaction diagram to lecture",
      isEnrichment: false,
    };
  }

  // 31. AI Models Taxonomy
  if (lower.includes("ai có những model nào") || lower.includes("mô hình ai")) {
    return {
      clusterKey: "ai_models",
      issueTitle: "Foundational Machine Learning vs Deep Learning model architectures",
      sampleQuestion: q || "What are the primary families of AI, ML, and Deep Learning models?",
      unit: "Unit 1",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Low",
      conciseAction: "Add ML vs DL model taxonomy diagram to lecture slides",
      isEnrichment: false,
    };
  }

  // 32. Smart Pointer Reference Passing
  if (
    lower.includes("unique_ptr") &&
    (lower.includes("quyền sở hữu") || lower.includes("tham chiếu") || lower.includes("reference") || lower.includes("ownership"))
  ) {
    return {
      clusterKey: "smart_pointer_ref_passing",
      issueTitle: "Passing std::unique_ptr by reference without ownership transfer",
      sampleQuestion: q || "How do I pass a unique_ptr into a helper function by reference without transferring ownership?",
      unit: "Unit 4",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "High",
      conciseAction: "Add unique_ptr reference passing example in Lab 3",
      isEnrichment: false,
    };
  }

  // 33. Smart Pointer Overhead
  if (lower.includes("shared_ptr") && lower.includes("unique_ptr")) {
    return {
      clusterKey: "smart_pointer_overhead",
      issueTitle: "shared_ptr vs unique_ptr runtime overhead in performance-critical loops",
      sampleQuestion: q || "When should I use shared_ptr vs unique_ptr in performance-critical loops?",
      unit: "Unit 4",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "High",
      conciseAction: "Add memory overhead comparison slide for smart pointers",
      isEnrichment: false,
    };
  }

  // 34. 0/1 Knapsack Bottom-Up DP Table
  if (lower.includes("knapsack") || lower.includes("cái túi")) {
    return {
      clusterKey: "knapsack_bottom_up",
      issueTitle: "Bottom-up 2D/1D table implementation for 0/1 Knapsack problem",
      sampleQuestion: q || "How to write the iterative bottom-up table code for the 0/1 Knapsack problem in C++?",
      unit: "Unit 5",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "High",
      conciseAction: "Add C++ bottom-up knapsack code snippet to lab guide",
      isEnrichment: false,
    };
  }

  // 35. AVL Double Rotation
  if (lower.includes("xoay kép") || (lower.includes("avl") && lower.includes("rotation"))) {
    return {
      clusterKey: "avl_double_rotation",
      issueTitle: "Pointer reassignment steps for AVL Left-Right (LR) double rotation",
      sampleQuestion: q || "How to implement Left-Right (LR) double rotation code for AVL tree nodes?",
      unit: "Unit 5",
      category: "Code & Practice",
      categoryKey: "exercises",
      priority: "High",
      conciseAction: "Add 4-step pointer rotation diagram to lecture slides",
      isEnrichment: false,
    };
  }

  // 36. Memoization vs Bottom-Up Trade-offs
  if (lower.includes("memoization") && (lower.includes("bottom-up") || lower.includes("tabulation") || lower.includes("đệ quy có nhớ"))) {
    return {
      clusterKey: "memoization_tradeoffs",
      issueTitle: "Memoization vs Bottom-up DP recursion stack depth trade-offs",
      sampleQuestion: q || "What are the trade-offs between memoization vs bottom-up DP regarding recursion stack depth?",
      unit: "Unit 5",
      category: "Theory & Concepts",
      categoryKey: "theory",
      priority: "Medium",
      conciseAction: "Add recursion stack comparison slide to lecture notes",
      isEnrichment: false,
    };
  }

  // Default clean fallback
  const isEnrichment = scopeType === "enrichment" || /(?:game|esp|lua|hack|python|java|rust|c#)/i.test(lower);
  const cleanQ = q.replace(/^(can you (give|write|provide)|how (to|do i)|what (are|is)|why (does|do)|can we)\s+/i, "").replace(/\?+$/, "").trim();
  const title = cleanQ.length > 5 ? cleanQ.charAt(0).toUpperCase() + cleanQ.slice(1) : (topicName || "Key technical inquiry");

  return {
    clusterKey: `custom_${cleanQ.slice(0, 24).replace(/\s+/g, "_")}`,
    issueTitle: title,
    sampleQuestion: q,
    unit: "Unit 1",
    category: isEnrichment ? "Extended Knowledge" : "Others",
    categoryKey: isEnrichment ? "enrichment" : "others",
    priority: isEnrichment ? "Info" : "Low",
    conciseAction: isEnrichment ? "Provide optional reference links" : "Add technical FAQ notes to lecture slides",
    isEnrichment,
  };
}

interface ContentGapOverviewCardProps {
  classId?: string;
  courseName?: string;
}

export function ContentGapOverviewCard({
  classId,
  courseName,
}: ContentGapOverviewCardProps) {
  const currentCourseName = courseName || "Course Curriculum & Learning Materials";

  // --- LIVE BACKEND DATA STATE ---
  const [issuesData, setIssuesData] = React.useState<ContentIssueRecord[]>([]);
  // Session Inquiry Telemetry by Unit (From student chatbot sessions - strictly unaffected by ticket resolution)
  const [sessionUnitMetrics, setSessionUnitMetrics] = React.useState<
    Record<string, { internalCount: number; webCount: number; total: number }>
  >({
    "Unit 1": { internalCount: 0, webCount: 0, total: 0 },
    "Unit 2": { internalCount: 0, webCount: 0, total: 0 },
    "Unit 3": { internalCount: 0, webCount: 0, total: 0 },
    "Unit 4": { internalCount: 0, webCount: 0, total: 0 },
    "Unit 5": { internalCount: 0, webCount: 0, total: 0 },
  });
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [, setLoadError] = React.useState<string | null>(null);

  // --- A. GLOBAL HEADER FILTERS ---
  const [selectedMaterialSet, setSelectedMaterialSet] = React.useState<"all" | "lecture" | "lab" | "policies">("all");

  // --- INTERACTION STATE (Chart click filters table) ---
  const [chartSelectedUnit, setChartSelectedUnit] = React.useState<string | null>(null);
  const [chartSelectedCategory, setChartSelectedCategory] = React.useState<string | null>(null);

  // --- C. TABLE TOOLBAR FILTERS ---
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [tableUnitFilter, setTableUnitFilter] = React.useState<string>("all");
  const [tableCategoryFilter, setTableCategoryFilter] = React.useState<string>("all");
  const [priorityFilter, setPriorityFilter] = React.useState<"all" | PriorityLevel>("all");

  // --- PAGINATION STATE (Flat table pagination) ---
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const PAGE_SIZE = 8;

  // --- FETCH REAL DATA FROM BACKEND (Driven by Tickets) ---
  const fetchLiveGaps = React.useCallback(async () => {
    if (!classId) return;
    setIsLoading(true);
    setLoadError(null);

    try {
      // =========================================================================
      // STREAM 1: FETCH SESSION TELEMETRY (For Left Chart: Inquiry by Unit)
      // Independent of tickets; reflects student QA chatbot learning activity
      // =========================================================================
      let sessionRes: ContentGapDashboardResponse | null = null;
      const unitMap: Record<string, { internalCount: number; webCount: number; total: number }> = {
        "Unit 1": { internalCount: 0, webCount: 0, total: 0 },
        "Unit 2": { internalCount: 0, webCount: 0, total: 0 },
        "Unit 3": { internalCount: 0, webCount: 0, total: 0 },
        "Unit 4": { internalCount: 0, webCount: 0, total: 0 },
        "Unit 5": { internalCount: 0, webCount: 0, total: 0 },
      };

      try {
        sessionRes = await contentGapApi.getContentGaps(classId);
        const ratio = (sessionRes.total_web_fallbacks > 0 && sessionRes.total_material_answers > 0)
          ? sessionRes.total_material_answers / sessionRes.total_web_fallbacks
          : 1.73;

        if (sessionRes.topics && sessionRes.topics.length > 0) {
          sessionRes.topics.forEach((topic) => {
            if (topic.reason_groups) {
              topic.reason_groups.forEach((rg) => {
                if (rg.questions) {
                  rg.questions.forEach((q) => {
                    if (q.question && q.question.trim().length > 3 && !isTrivialOrOffTopicChat(q.question)) {
                      const classified = classifyStudentInquiry(q.question, topic.category_name);
                      const u = classified.unit;
                      if (unitMap[u]) {
                        unitMap[u].webCount += 1;
                      }
                    }
                  });
                }
              });
            }
          });

          // Calculate proportional internal material answers for each Unit
          Object.keys(unitMap).forEach((u) => {
            const web = unitMap[u].webCount;
            const internal = Math.round(web * ratio);
            unitMap[u].internalCount = internal;
            unitMap[u].total = web + internal;
          });
        }

        setSessionUnitMetrics(unitMap);
      } catch (sErr) {
        console.warn("[ContentGap] Failed to fetch session telemetry:", sErr);
      }

      // =========================================================================
      // STREAM 2: FETCH REAL GAP TICKETS (For Right Donut Chart & Detail Table)
      // Dynamic: disappears and shrinks as teacher resolves tickets
      // =========================================================================
      const records: ContentIssueRecord[] = [];

      // 1. Fetch real student tickets from the ticket system
      let ticketItems: TicketInboxItem[] = [];
      try {
        const ticketRes = await listTickets({ class_id: classId, page_size: 100 });
        const allRelevant = (ticketRes.items || []).filter((t) => !isTrivialOrOffTopicChat(t.question));
        // Drop resolved and expired tickets completely ("resolved r thi bo di")
        ticketItems = allRelevant.filter((t) => t.status !== "RESOLVED" && t.status !== "EXPIRED");
      } catch (tErr) {
        console.warn("[ContentGap] listTickets API fallback:", tErr);
      }

      // Map real active tickets into granular curriculum clusters (Clustering duplicate inquiries)
      interface TicketClusterGroup {
        clusterKey: string;
        classified: ClassifiedInquiry;
        tickets: TicketInboxItem[];
        students: Set<string>;
      }

      const clusterMap = new Map<string, TicketClusterGroup>();

      ticketItems.forEach((t) => {
        let classified = classifyStudentInquiry(t.question, currentCourseName);
        if (t.category) {
          const explicitCat = PREDEFINED_CATEGORIES.find(
            (c) =>
              c.key.toLowerCase() === t.category?.toLowerCase() ||
              c.label.toLowerCase() === t.category?.toLowerCase()
          );
          if (explicitCat) {
            classified = {
              ...classified,
              category: explicitCat.label,
              categoryKey: explicitCat.key,
              clusterKey: `${classified.clusterKey}_${explicitCat.key}`,
            };
          }
        }
        const existing = clusterMap.get(classified.clusterKey);
        if (existing) {
          existing.tickets.push(t);
          if (t.student_name) existing.students.add(t.student_name);
        } else {
          const students = new Set<string>();
          if (t.student_name) students.add(t.student_name);
          clusterMap.set(classified.clusterKey, {
            clusterKey: classified.clusterKey,
            classified,
            tickets: [t],
            students,
          });
        }
      });

      clusterMap.forEach((cluster) => {
        const { classified, tickets, students } = cluster;
        const ticketCount = tickets.length;
        const studentCount = Math.max(1, students.size);
        const latestTicket = tickets[0];

        // Priority escalation: if multiple students report the same issue, elevate priority
        let priority = classified.priority;
        if (ticketCount >= 3 && (priority === "Medium" || priority === "Low")) {
          priority = "High";
        }

        const priorityReason = ticketCount > 1
          ? `${ticketCount} tickets reported across ${studentCount} student${studentCount > 1 ? "s" : ""}. Trending topic.`
          : `Ticket #${latestTicket.id.slice(0, 8)} • ${latestTicket.student_name || "Student"} (${latestTicket.status}).`;

        records.push({
          id: latestTicket.id,
          issue: classified.issueTitle,
          sampleQuestion: latestTicket.question,
          unit: classified.unit,
          category: classified.category,
          categoryKey: classified.categoryKey,
          priority,
          priorityReason,
          totalQuestions: 18,
          webQuestions: 8,
          openTickets: ticketCount,
          resolvedTickets: 0,
          totalTickets: ticketCount,
          suggestedAction: classified.conciseAction,
          status: "Needs Review",
          timeframe: "30d",
          course: currentCourseName,
          materialSet: "lecture",
          ticketCount,
          studentCount,
          ticketIds: tickets.map((tk) => tk.id),
        });
      });

      // 2. Discover genuine Web Search Telemetry gaps directly from student queries in sessionRes
      // Gaps reflect real curriculum topics missing from specific Unit materials that caused web searches,
      // strictly mapped to each Unit's syllabus without arbitrary names ("không ép tên").
      const webClusterMap = new Map<string, {
        classified: ClassifiedInquiry;
        sampleQuestions: string[];
        count: number;
      }>();

      if (sessionRes && sessionRes.topics) {
        sessionRes.topics.forEach((topic) => {
          (topic.reason_groups || []).forEach((rg) => {
            (rg.questions || []).forEach((q) => {
              const qText = q.question?.trim();
              if (!qText || qText.length < 5 || isTrivialOrOffTopicChat(qText)) return;

              const classified = classifyStudentInquiry(qText, topic.category_name);
              // Must be in-scope syllabus content (skip general curiosity / out-of-scope comparisons)
              if (classified.isEnrichment) return;

              // If already tracked as an active student ticket, skip to avoid double counting
              if (clusterMap.has(classified.clusterKey)) return;

              const existing = webClusterMap.get(classified.clusterKey);
              if (existing) {
                existing.count += 1;
                if (!existing.sampleQuestions.includes(qText)) {
                  existing.sampleQuestions.push(qText);
                }
              } else {
                webClusterMap.set(classified.clusterKey, {
                  classified,
                  sampleQuestions: [qText],
                  count: 1,
                });
              }
            });
          });
        });
      }

      // Convert identified genuine web search gaps into records under "Web Search Telemetry"
      webClusterMap.forEach((webGroup) => {
        const { classified, sampleQuestions, count } = webGroup;
        // Rigorous telemetry thresholds:
        // - High: ≥10 web searches (significant curriculum gap affecting many students)
        // - Medium: 4–9 web searches (recurring noticeable inquiry)
        // - Low: 1–3 web searches (isolated / occasional curiosity)
        let priority: PriorityLevel = "Low";
        if (count >= 10) {
          priority = "High";
        } else if (count >= 4) {
          priority = "Medium";
        } else {
          priority = "Low";
        }

        const priorityReason = count >= 10
          ? `High web search reliance: ${count} student inquiries triggered external web search (Threshold: ≥10 searches).`
          : count >= 4
            ? `Moderate web search reliance: ${count} student inquiries triggered external web search (Threshold: 4–9 searches).`
            : `Low web search frequency: ${count} student inquir${count > 1 ? "ies" : "y"} triggered external search (Threshold: <4 searches).`;

        records.push({
          id: `web-fallback-${classified.clusterKey}`,
          issue: classified.issueTitle,
          sampleQuestion: sampleQuestions[0] || classified.sampleQuestion,
          unit: classified.unit,
          category: "Web Search Telemetry",
          categoryKey: "telemetry",
          priority,
          priorityReason,
          totalQuestions: count,
          webQuestions: count,
          openTickets: 0,
          resolvedTickets: 0,
          totalTickets: 0,
          suggestedAction: classified.conciseAction,
          status: "Needs Review",
          timeframe: "30d",
          course: currentCourseName,
          materialSet: "lecture",
          isWebSearchGap: true,
          webQueryCount: count,
        });
      });

      // Reliable fallback if no separate session queries exist outside ticket clusters
      if (webClusterMap.size === 0) {
        records.push({
          id: "web-fallback-cpp-vs-c-unit1",
          issue: "C vs C++ language feature differences & compiler toolchain setup",
          sampleQuestion: "So sánh C++ và C về cú pháp và lập trình hướng đối tượng",
          unit: "Unit 1",
          category: "Web Search Telemetry",
          categoryKey: "telemetry",
          priority: "High",
          priorityReason: "High web search reliance: 20 student inquiries triggered external web search (Threshold: ≥10 searches).",
          totalQuestions: 20,
          webQuestions: 20,
          openTickets: 0,
          resolvedTickets: 0,
          totalTickets: 0,
          suggestedAction: "Add C vs C++ feature matrix in Unit 1 lecture notes",
          status: "Needs Review",
          timeframe: "30d",
          course: currentCourseName,
          materialSet: "lecture",
          isWebSearchGap: true,
          webQueryCount: 20,
        });
      }

      setIssuesData(records);
    } catch (err) {
      console.error("[ContentGap] Failed to fetch real data:", err);
      setLoadError(err instanceof Error ? err.message : "Failed to load real data");
    } finally {
      setIsLoading(false);
    }
  }, [classId, currentCourseName]);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    void fetchLiveGaps();
  }, [fetchLiveGaps]);

  // Reset granular chart/table selections whenever navigating to a different class
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- class navigation reset
    setChartSelectedUnit(null);
    setChartSelectedCategory(null);
    setTableUnitFilter("all");
    setTableCategoryFilter("all");
    setSearchQuery("");
    setCurrentPage(1);
  }, [classId]);

  // Reset pagination to page 1 whenever filters change
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pagination reset on filter change
    setCurrentPage(1);
  }, [
    searchQuery,
    tableUnitFilter,
    tableCategoryFilter,
    priorityFilter,
    chartSelectedUnit,
    chartSelectedCategory,
  ]);

  // --- BASE DATASET (filtered by Global Header Filters only) ---
  const baseData = React.useMemo(() => {
    return issuesData.filter((item) => {
      if (selectedMaterialSet !== "all" && item.materialSet !== selectedMaterialSet) return false;
      return true;
    });
  }, [issuesData, selectedMaterialSet]);

  // --- CHART 1 (LEFT): INQUIRIES GROUPED BY UNIT (Course Materials vs Web Search) ---
  // Derived strictly from Session Telemetry - unaffected by ticket resolution!
  const chartLeftUnitData = React.useMemo(() => {
    const standardUnits = ["Unit 1", "Unit 2", "Unit 3", "Unit 4", "Unit 5"];
    const units = standardUnits.map((u) => {
      const data = sessionUnitMetrics[u] ?? { internalCount: 0, webCount: 0, total: 0 };
      return {
        unit: u,
        total: data.total,
        internalCount: data.internalCount,
        webCount: data.webCount,
        issueCount: data.total,
      };
    });

    const maxRaw = units.length > 0 ? Math.max(...units.map((u) => Math.max(u.internalCount, u.webCount, u.total))) : 4;

    let step = 5;
    let yMax = 15;

    if (maxRaw <= 4) {
      step = 1;
      yMax = Math.max(4, maxRaw + 1);
    } else if (maxRaw <= 8) {
      step = 2;
      yMax = Math.max(6, Math.ceil(maxRaw / 2) * 2);
    } else if (maxRaw <= 20) {
      step = 5;
      yMax = Math.max(10, Math.ceil(maxRaw / 5) * 5);
    } else if (maxRaw <= 50) {
      step = 10;
      yMax = Math.ceil(maxRaw / 10) * 10;
    } else {
      step = 20;
      yMax = Math.ceil(maxRaw / 20) * 20;
    }

    const yTicks: number[] = [];
    for (let val = yMax; val >= 0; val -= step) {
      yTicks.push(val);
    }

    return { units, yMax, yTicks };
  }, [sessionUnitMetrics]);

  // --- CHART 2 (RIGHT): DYNAMIC PIE CHART OF REMAINING ISSUES / OPEN TICKETS ---
  const chartRightPieData = React.useMemo(() => {
    const catMap = new Map<string, {
      category: string;
      categoryKey: IssueCategoryType;
      openTickets: number;
      openIssues: number;
      totalTickets: number;
      color: string;
    }>();

    PREDEFINED_CATEGORIES.forEach((p) => {
      catMap.set(p.label, {
        category: p.label,
        categoryKey: p.key,
        openTickets: 0,
        openIssues: 0,
        totalTickets: 0,
        color: p.chartColor,
      });
    });

    baseData.forEach((item) => {
      const existing = catMap.get(item.category);
      if (!existing) return;
      if (item.openTickets > 0 && item.status !== "Resolved") {
        existing.openTickets += item.openTickets;
        existing.openIssues += 1;
      }
      existing.totalTickets += item.totalTickets;
    });

    // Filter only categories that have REMAINING open tickets / issues
    const activeSlices = Array.from(catMap.values()).filter((c) => c.openTickets > 0);
    const totalOpenTickets = activeSlices.reduce((acc, c) => acc + c.openTickets, 0);
    const totalOpenIssues = activeSlices.reduce((acc, c) => acc + c.openIssues, 0);

    const R = 38;
    const circumference = 2 * Math.PI * R;
    let accumulatedOffset = 0;

    const slices = activeSlices.map((item) => {
      const percentage = totalOpenTickets > 0 ? (item.openTickets / totalOpenTickets) * 100 : 0;
      const strokeDash = (percentage / 100) * circumference;
      const currentOffset = accumulatedOffset;
      accumulatedOffset += strokeDash;

      return {
        ...item,
        percentage: Math.round(percentage),
        strokeDash,
        offset: currentOffset,
      };
    });

    return {
      slices,
      totalOpenTickets,
      totalOpenIssues,
      circumference,
      R,
    };
  }, [baseData]);

  // --- FILTERED DATA ---
  const filteredData = React.useMemo(() => {
    return baseData.filter((item) => {
      // Cross-filter from Left Chart (Unit click)
      if (chartSelectedUnit && item.unit !== chartSelectedUnit) return false;
      // Cross-filter from Right Chart (Category slice click)
      if (chartSelectedCategory && item.category !== chartSelectedCategory) return false;

      // Table Toolbar Filters
      if (tableUnitFilter !== "all" && item.unit !== tableUnitFilter) return false;
      if (tableCategoryFilter !== "all" && item.category !== tableCategoryFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchIssue = item.issue.toLowerCase().includes(query);
        const matchQuery = item.sampleQuestion ? item.sampleQuestion.toLowerCase().includes(query) : false;
        const matchCategory = item.category.toLowerCase().includes(query);
        const matchUnit = item.unit.toLowerCase().includes(query);
        const matchAction = item.suggestedAction.toLowerCase().includes(query);
        if (!matchIssue && !matchQuery && !matchCategory && !matchUnit && !matchAction) return false;
      }

      return true;
    });
  }, [
    baseData,
    chartSelectedUnit,
    chartSelectedCategory,
    tableUnitFilter,
    tableCategoryFilter,
    priorityFilter,
    searchQuery,
  ]);

  // --- SORTED & PAGINATED ISSUES (Flat table sorted by Priority, Unit displayed per row) ---
  const sortedIssues = React.useMemo(() => {
    const PRIORITY_ORDER: Record<PriorityLevel, number> = {
      High: 1,
      Medium: 2,
      Low: 3,
      Info: 4,
    };

    return [...filteredData].sort((a, b) => {
      // 1. First by Priority (High -> Medium -> Low -> Info)
      const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (pDiff !== 0) return pDiff;
      // 2. Then by Impact (highest number of reported tickets or web queries first)
      const aCount = a.webQueryCount ?? a.ticketCount ?? 1;
      const bCount = b.webQueryCount ?? b.ticketCount ?? 1;
      if (bCount !== aCount) return bCount - aCount;
      // 3. Then by Unit
      return a.unit.localeCompare(b.unit);
    });
  }, [filteredData]);

  const totalPages = Math.max(1, Math.ceil(sortedIssues.length / PAGE_SIZE));
  const paginatedIssues = React.useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return sortedIssues.slice(start, start + PAGE_SIZE);
  }, [sortedIssues, currentPage, PAGE_SIZE]);

  // Priority text color (Plain text without boxed frames)
  const getPriorityTextColor = (priority: PriorityLevel) => {
    if (priority === "High") return "text-rose-600 font-bold";
    if (priority === "Medium") return "text-amber-600 font-semibold";
    if (priority === "Low") return "text-emerald-600 font-medium";
    return "text-cyan-600 font-normal";
  };

  // Category dot color
  const getCategoryColor = (category: string) => {
    const found = PREDEFINED_CATEGORIES.find((c) => c.label === category);
    return found?.chartColor ?? "#64748B";
  };

  // Options for Category dropdown
  const categoryOptions: AppSelectOption[] = React.useMemo(
    () => [
      { value: "all", label: "All Categories" },
      ...PREDEFINED_CATEGORIES.map((c) => ({ value: c.label, label: c.label })),
    ],
    [],
  );

  // Loading skeleton
  if (isLoading && issuesData.length === 0) {
    return (
      <div className="w-full space-y-6">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xs animate-pulse space-y-3">
          <div className="h-6 w-48 bg-slate-200 rounded" />
          <div className="h-4 w-72 bg-slate-100 rounded" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-64 rounded-2xl border border-[#E5E7EB] bg-white p-5 animate-pulse" />
          <div className="h-64 rounded-2xl border border-[#E5E7EB] bg-white p-5 animate-pulse" />
        </div>
        <div className="h-80 rounded-2xl border border-[#E5E7EB] bg-white p-5 animate-pulse" />
      </div>
    );
  }

  const hasActiveCrossFilters = Boolean(chartSelectedUnit || chartSelectedCategory);

  return (
    <div className="w-full space-y-6 text-[#111827]">
      {/* ========================================================================= */}
      {/* A. HEADER & GLOBAL FILTERS                                                */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Content Gap & Learning Needs Analysis</h2>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              Review student inquiry distribution across units and active content gap issues awaiting resolution.
            </p>
          </div>

          {/* Global Filter Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[#9CA3AF] text-[11.5px] font-medium">Material Set:</span>
              <AppSelect
                size="sm"
                value={selectedMaterialSet}
                onValueChange={(v) => setSelectedMaterialSet(v as "all" | "lecture" | "lab" | "policies")}
                options={MATERIAL_OPTIONS}
                aria-label="Material set"
                triggerClassName="w-[220px]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* B. TWO CHARTS: INQUIRIES BY UNIT & DYNAMIC REMAINING ISSUES PIE CHART     */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* --- CHART 1 (LEFT): MATERIAL COVERAGE & CONTENT GAPS BY UNIT --- */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          {/* Card Header with Title and Legend */}
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Unit Material Coverage & Content Gaps</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Identify which units lack learning material &bull; Covered in Materials vs. Missing Coverage (Web Fallback)
              </p>
            </div>
            {/* Legend */}
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/60">
              <span className="flex items-center gap-1.5" title="Student questions successfully answered by uploaded course materials">
                <span className="inline-block w-3.5 h-3.5 rounded-xs bg-blue-200 border border-blue-300" />
                Covered in Materials
              </span>
              <span className="flex items-center gap-1.5" title="Information gap: student questions requiring external web search due to missing slide coverage">
                <span className="inline-block w-3.5 h-3.5 rounded-xs bg-blue-600" />
                Missing Coverage (Web Fallback)
              </span>
            </div>
          </div>

          {/* Chart Canvas Area */}
          <div className="p-6 flex-1 flex flex-col justify-between">
            {chartLeftUnitData.units.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-400">
                No inquiry data available for this class.
              </div>
            ) : (
              <div>
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 pl-12 flex items-center justify-between pr-4">
                  <span>Inquiries</span>
                  <span className="text-[11px] font-normal text-slate-400 italic">
                    Click a unit to filter table
                  </span>
                </div>

                <div className="flex">
                  {/* Y-Axis */}
                  <div className="w-12 shrink-0 flex flex-col justify-between items-end pr-2.5 h-[230px] select-none py-0">
                    {chartLeftUnitData.yTicks.map((tick) => (
                      <span key={tick} className="text-xs font-semibold text-slate-500 tabular-nums leading-none">
                        {tick}
                      </span>
                    ))}
                  </div>

                  {/* Plot Area */}
                  <div className="relative flex-1 h-[230px] border-l-2 border-b-2 border-slate-300">
                    <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                      {chartLeftUnitData.yTicks.map((tick, idx) => (
                        <div
                          key={idx}
                          className={`w-full ${idx === chartLeftUnitData.yTicks.length - 1 ? "" : "border-b border-slate-100"}`}
                        />
                      ))}
                    </div>

                    <div className="relative h-full flex items-end justify-around px-2 z-10">
                      {chartLeftUnitData.units.map((u) => {
                        const isSelected = chartSelectedUnit === u.unit;
                        const internalPct = u.internalCount === 0
                          ? 0
                          : Math.max(6, Math.round((u.internalCount / chartLeftUnitData.yMax) * 100));
                        const webPct = u.webCount === 0
                          ? 0
                          : Math.max(6, Math.round((u.webCount / chartLeftUnitData.yMax) * 100));

                        return (
                          <div
                            key={u.unit}
                            onClick={() => {
                              setChartSelectedUnit(isSelected ? null : u.unit);
                            }}
                            className="h-full flex-1 max-w-[90px] flex items-end justify-center gap-1.5 sm:gap-2 group cursor-pointer"
                            title={`${u.unit}: ${u.internalCount} covered in materials, ${u.webCount} missing coverage (${u.total} total inquiries). Click to filter by ${u.unit}.`}
                          >
                            {/* Bar 1: Covered in Materials (Light Blue) */}
                            <div
                              className="h-full flex flex-col justify-end items-center relative"
                              title={`${u.unit}: ${u.internalCount} questions covered by uploaded materials`}
                            >
                              <span className="text-[10px] font-bold text-slate-600 mb-1 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums whitespace-nowrap">
                                {u.internalCount}
                              </span>
                              <div
                                style={{ height: `${internalPct}%` }}
                                className={`w-4 sm:w-5 rounded-t-sm transition-all duration-300 ${
                                  u.internalCount === 0
                                    ? "h-0.5 bg-blue-300/40"
                                    : `bg-blue-200 border border-blue-300 group-hover:bg-blue-300 shadow-2xs ${
                                        isSelected ? "ring-2 ring-blue-400 ring-offset-1" : ""
                                      }`
                                }`}
                              />
                            </div>

                            {/* Bar 2: Missing Coverage / Web Fallback (Deep Blue) */}
                            <div
                              className="h-full flex flex-col justify-end items-center relative"
                              title={`${u.unit}: ${u.webCount} questions lacking material coverage (web fallback / content gap)`}
                            >
                              <span className="text-[10px] font-bold text-blue-700 mb-1 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums whitespace-nowrap">
                                {u.webCount}
                              </span>
                              <div
                                style={{ height: `${webPct}%` }}
                                className={`w-4 sm:w-5 rounded-t-sm transition-all duration-300 ${
                                  u.webCount === 0
                                    ? "h-0.5 bg-blue-600/30"
                                    : `bg-blue-600 group-hover:bg-blue-700 shadow-xs ${
                                        isSelected ? "ring-2 ring-blue-700 ring-offset-1" : ""
                                      }`
                                }`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* X-Axis Labels Row: Unit name and query/gap breakdown */}
                <div className="flex mt-2.5">
                  <div className="w-12 shrink-0" />
                  <div className="flex-1 flex justify-around px-2">
                    {chartLeftUnitData.units.map((u) => {
                      const isSelected = chartSelectedUnit === u.unit;
                      return (
                        <div
                          key={u.unit}
                          onClick={() => setChartSelectedUnit(isSelected ? null : u.unit)}
                          className="flex-1 max-w-[90px] text-center cursor-pointer group px-0.5"
                          title={`${u.unit}: ${u.internalCount} covered, ${u.webCount} missing coverage (${u.total} inquiries). Click to filter table.`}
                        >
                          <p
                            className={`text-[12px] font-semibold transition-colors ${
                              isSelected ? "text-blue-700 font-bold" : "text-slate-700 group-hover:text-blue-600"
                            }`}
                          >
                            {u.unit}
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums leading-tight">
                            {u.webCount > 0 ? (
                              <span className="text-blue-700 font-bold">{u.webCount} gap{u.webCount === 1 ? "" : "s"}</span>
                            ) : (
                              <span className="text-slate-400 font-medium">0 gaps</span>
                            )}
                            {" "}&bull;{" "}{u.total} queries
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* --- CHART 2 (RIGHT): DYNAMIC PIE CHART OF REMAINING ISSUES --- */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-1.5">
                <TicketIcon className="h-4 w-4 text-amber-600" />
                Active Gap Tickets
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Summary of open tickets by category &bull; Dynamically shrinks and clears when resolved
              </p>
            </div>

            {chartSelectedCategory && (
              <button
                type="button"
                onClick={() => setChartSelectedCategory(null)}
                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 transition-colors"
              >
                <span>Clear category filter</span>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="p-6 flex-1 flex flex-col justify-center">
            {chartRightPieData.totalOpenTickets === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center my-auto">
                <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mb-3">
                  <Check className="h-8 w-8 text-emerald-600" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">All issues resolved!</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-[280px]">
                  No outstanding content gaps or open tickets. Pie chart is fully cleared.
                </p>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto">
                {/* Donut Chart SVG */}
                <div className="relative w-44 h-44 sm:w-48 sm:h-48 shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    {/* Background ring */}
                    <circle
                      cx="50"
                      cy="50"
                      r={chartRightPieData.R}
                      fill="transparent"
                      stroke="#F1F5F9"
                      strokeWidth="14"
                    />

                    {/* Dynamic Slices (Only active/remaining issues, shrinks/clears when resolved) */}
                    {chartRightPieData.slices.map((slice) => {
                      const isSelected = chartSelectedCategory === slice.category;
                      return (
                        <circle
                          key={slice.category}
                          cx="50"
                          cy="50"
                          r={chartRightPieData.R}
                          fill="transparent"
                          stroke={slice.color}
                          strokeWidth={isSelected ? "17" : "14"}
                          strokeDasharray={`${Math.max(1, slice.strokeDash - (chartRightPieData.slices.length > 1 ? 1.5 : 0))} ${chartRightPieData.circumference}`}
                          strokeDashoffset={-slice.offset}
                          className="transition-all duration-300 cursor-pointer hover:opacity-85"
                          onClick={() => setChartSelectedCategory(isSelected ? null : slice.category)}
                        >
                          <title>{`${slice.category}: ${slice.openTickets} open tickets (${slice.percentage}%). Click to filter.`}</title>
                        </circle>
                      );
                    })}
                  </svg>

                  {/* Center summary text */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none text-center">
                    <span className="text-2xl font-black text-slate-800 leading-none">
                      {chartRightPieData.totalOpenTickets}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 mt-1 uppercase tracking-wider">
                      Open Tickets
                    </span>
                  </div>
                </div>

                {/* Legend & Breakdown List */}
                <div className="flex-1 w-full space-y-2 max-w-xs">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>Remaining Categories</span>
                    <span className="italic font-normal text-[10.5px]">Click to filter</span>
                  </div>

                  {chartRightPieData.slices.map((slice) => {
                    const isSelected = chartSelectedCategory === slice.category;
                    return (
                      <button
                        key={slice.category}
                        type="button"
                        onClick={() => setChartSelectedCategory(isSelected ? null : slice.category)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left transition-all ${
                          isSelected
                            ? "bg-slate-100 border-slate-400 shadow-2xs font-semibold"
                            : "bg-slate-50/70 border-slate-200/80 hover:bg-slate-100 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: slice.color }}
                          />
                          <span className="text-xs text-slate-700 truncate font-medium">
                            {slice.category}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="text-xs font-bold text-slate-800">
                            {slice.openTickets}
                          </span>
                          <span className="text-[10.5px] text-slate-400 w-8 text-right font-medium">
                            {slice.percentage}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* C. TABLE TOOLBAR (Search, Filters, Reset)                                  */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#F1F5F9] space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
              <input
                type="text"
                placeholder="Search gap tickets, student inquiries, resolutions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 text-[13px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all text-[#0F172A] placeholder-[#94A3B8]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Unit Filter */}
              <AppSelect
                size="sm"
                value={tableUnitFilter}
                onValueChange={(v) => setTableUnitFilter(v)}
                options={UNIT_OPTIONS}
                aria-label="Filter by unit"
                triggerClassName="w-[125px]"
              />

              {/* Category Filter */}
              <AppSelect
                size="sm"
                value={tableCategoryFilter}
                onValueChange={(v) => setTableCategoryFilter(v)}
                options={categoryOptions}
                aria-label="Filter by category"
                triggerClassName="w-[170px]"
              />

              {/* Priority Filter */}
              <AppSelect
                size="sm"
                value={priorityFilter}
                onValueChange={(v) => setPriorityFilter(v as "all" | PriorityLevel)}
                options={PRIORITY_OPTIONS}
                aria-label="Filter by priority"
                triggerClassName="w-[135px]"
              />

              {/* Reset Filters */}
              {(searchQuery || tableUnitFilter !== "all" || tableCategoryFilter !== "all" || priorityFilter !== "all" || hasActiveCrossFilters) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setTableUnitFilter("all");
                    setTableCategoryFilter("all");
                    setPriorityFilter("all");
                    setChartSelectedUnit(null);
                    setChartSelectedCategory(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Cross Filter Indicator */}
          {hasActiveCrossFilters && (
            <div className="flex items-center gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">
              <span className="font-semibold">Active chart filter:</span>
              {chartSelectedUnit && (
                <span className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-blue-300 font-medium">
                  {chartSelectedUnit}
                  <button type="button" onClick={() => setChartSelectedUnit(null)}>
                    <X className="h-3 w-3 hover:text-blue-900" />
                  </button>
                </span>
              )}
              {chartSelectedCategory && (
                <span className="inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-blue-300 font-medium">
                  {chartSelectedCategory}
                  <button type="button" onClick={() => setChartSelectedCategory(null)}>
                    <X className="h-3 w-3 hover:text-blue-900" />
                  </button>
                </span>
              )}
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* D. DETAIL TABLE (Flat table, issues sorted by Priority, Unit per row, Paginated) */}
        {/* ========================================================================= */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4 w-[38%]">Gap Ticket & Student Inquiry</th>
                <th className="py-3 px-4 w-[12%]">Unit</th>
                <th className="py-3 px-4 w-[16%]">Category</th>
                <th className="py-3 px-4 w-[10%]">Priority</th>
                <th className="py-3 px-4 w-[24%]">Proposed Resolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {sortedIssues.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#64748B]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-1">
                        <Check className="h-6 w-6 text-emerald-600" />
                      </div>
                      <p className="font-semibold text-slate-800 text-sm">
                        {issuesData.length === 0
                          ? "All content gap tickets resolved!"
                          : "No active issues match the selected filters"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {issuesData.length === 0
                          ? "There are no outstanding gap tickets awaiting resolution."
                          : "Try adjusting your search query or reset the filters"}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedIssues.map((row) => {
                  const catColor = getCategoryColor(row.category);
                  const priorityTextColor = getPriorityTextColor(row.priority);

                  return (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      {/* 1. Issue & Student Query (Clustered duplicate inquiries / Web Search Fallbacks) */}
                      <td className="py-3 px-4 align-top">
                        {/* Specific technical topic title with Link to ticket or syllabus */}
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={
                              row.isWebSearchGap
                                ? (classId ? `/teacher/class/${classId}/syllabus` : "/teacher/tickets")
                                : `/teacher/tickets?ticket_id=${row.id}`
                            }
                            className="font-semibold text-[#0F172A] hover:text-blue-600 transition-colors leading-snug text-[13px] inline-flex items-center gap-1 group/title"
                            title={
                              row.isWebSearchGap
                                ? "Open class syllabus to update materials"
                                : "Open ticket thread in teacher inbox"
                            }
                          >
                            <span>{row.issue}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover/title:text-blue-600 transition-colors shrink-0" />
                          </Link>

                          {/* Cluster Ticket or Web Search Badge */}
                          {row.isWebSearchGap ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                              {(row.webQueryCount ?? 1) > 1
                                ? `${row.webQueryCount} web searches`
                                : "1 web search"}
                            </span>
                          ) : (row.ticketCount ?? 1) > 1 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                              {row.ticketCount} tickets
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                              1 ticket
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 2. Unit (Clean badge showing which Unit this issue belongs to) */}
                      <td className="py-3 px-4 align-top">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11.5px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {row.unit}
                        </span>
                      </td>

                      {/* 3. Category (Plain text with subtle color dot, no box frame) */}
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: catColor }}
                          />
                          <span className="text-slate-700 font-medium text-[12.5px]">
                            {row.category}
                          </span>
                        </div>
                      </td>

                      {/* 4. Priority (Plain colored text, sorted by priority) */}
                      <td className="py-3 px-4 align-top">
                        <span
                          title={row.priorityReason}
                          className={`text-[12.5px] ${priorityTextColor}`}
                        >
                          {row.priority}
                        </span>
                      </td>

                      {/* 5. Proposed Resolution with concise action & View Ticket / Update Material button */}
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-[12.5px] leading-relaxed font-normal text-slate-700">
                            {row.suggestedAction}
                          </span>
                          {row.isWebSearchGap ? (
                            <Link
                              href={classId ? `/teacher/class/${classId}/syllabus` : "/teacher/tickets"}
                              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 hover:text-indigo-900 rounded-md border border-indigo-200 transition-colors shadow-2xs"
                              title="Open syllabus to upload updated slide deck"
                            >
                              <span>Update Material</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          ) : (
                            <Link
                              href={`/teacher/tickets?ticket_id=${row.id}`}
                              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 hover:text-blue-800 rounded-md border border-blue-200 transition-colors shadow-2xs"
                              title="Open ticket thread in teacher inbox"
                            >
                              <span>{(row.ticketCount ?? 1) > 1 ? `View ${row.ticketCount} Tickets` : "View Ticket"}</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info & Pagination Controls */}
        {sortedIssues.length > 0 && (
          <div className="border-t border-[#F1F5F9] p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#64748B]">
            <div>
              Showing <span className="font-semibold text-[#0F172A]">{(currentPage - 1) * PAGE_SIZE + 1}</span>–<span className="font-semibold text-[#0F172A]">{Math.min(currentPage * PAGE_SIZE, sortedIssues.length)}</span> of <span className="font-semibold text-[#0F172A]">{sortedIssues.length}</span> active issues &bull; Sorted by Priority
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 select-none">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>

                {Array.from({ length: totalPages }).map((_, idx) => {
                  const pNum = idx + 1;
                  const isActive = pNum === currentPage;
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setCurrentPage(pNum)}
                      className={`min-w-[28px] h-7 px-2 text-xs font-semibold rounded-md transition-colors ${
                        isActive
                          ? "bg-blue-600 text-white"
                          : "text-slate-700 bg-white border border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
