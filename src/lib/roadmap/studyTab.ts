/** The Study page (/roadmap) has three tabs. The opening trainer keeps only openings. */
export type StudyTab = 'roadmap' | 'endgames' | 'structures'

export const STUDY_TABS: Array<{ value: StudyTab; label: string }> = [
  { value: 'roadmap', label: 'Roadmap' },
  { value: 'endgames', label: 'Endgames' },
  { value: 'structures', label: 'Structures' },
]

export function parseStudyTab(tab?: string): StudyTab {
  return tab === 'endgames' || tab === 'structures' ? tab : 'roadmap'
}

/** Old trainer tabs that now live on the Study page; `foundations` was the roadmap. */
export function movedTrainerTab(tab: unknown): StudyTab | null {
  if (tab === 'foundations') return 'roadmap'
  if (tab === 'endgames' || tab === 'structures') return tab
  return null
}
