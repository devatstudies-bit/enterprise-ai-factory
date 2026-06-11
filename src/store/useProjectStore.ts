'use client'

import { create } from 'zustand'
import type { ProjectSummary } from '@/types'

interface ProjectStore {
  projects: ProjectSummary[]
  total: number
  isLoading: boolean
  activeRunId: string | null

  fetchProjects: (status?: string) => Promise<void>
  setActiveRunId: (runId: string | null) => void
}

export const useProjectStore = create<ProjectStore>((set) => ({
  projects:    [],
  total:       0,
  isLoading:   false,
  activeRunId: null,

  fetchProjects: async (status?: string) => {
    set({ isLoading: true })
    try {
      const url = status ? `/api/projects?status=${status}` : '/api/projects'
      const res = await fetch(url)
      if (!res.ok) throw new Error('Failed to fetch projects')
      const data = await res.json() as { projects: ProjectSummary[]; total: number }
      set({ projects: data.projects, total: data.total })
    } finally {
      set({ isLoading: false })
    }
  },

  setActiveRunId: (runId) => set({ activeRunId: runId }),
}))
