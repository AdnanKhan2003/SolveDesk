import { defaultPapers, defaultQuestions, defaultNotes } from "@/lib/store";
import { papersRepository, StarterData } from "@/repositories/papers.repository";

function buildStarterData(userId: string): StarterData {
  const data: StarterData = { papers: [], questions: [], notes: [] };

  for (const def of defaultPapers) {
    const paperId = `paper-${crypto.randomUUID()}`;
    data.papers.push({
      id: paperId,
      userId,
      title: def.title,
      examYear: def.examYear,
      subject: def.subject,
      totalQuestions: def.totalQuestions,
    });

    for (const q of defaultQuestions.filter((dq) => dq.paperId === def.id)) {
      const questionId = crypto.randomUUID();
      data.questions.push({
        id: questionId,
        paperId,
        questionNumber: q.questionNumber,
        pageNumber: q.pageNumber,
        promptText: q.promptText,
        status: q.status,
        snipCoords: q.snipCoords,
      });

      const note = defaultNotes[q.id];
      if (note) {
        data.notes.push({
          id: crypto.randomUUID(),
          questionId,
          paperId,
          solutionMarkdown: note.solutionMarkdown,
          lmrMarkdown: note.lmrMarkdown,
        });
      }
    }
  }

  return data;
}

export async function seedStarterPapers(userId: string): Promise<boolean> {
  return papersRepository.seedIfEmpty(userId, () => buildStarterData(userId));
}
