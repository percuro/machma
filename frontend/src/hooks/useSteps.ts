import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFeedback } from '../components/feedback-context';
import { apiFetch, errorText } from '../lib/api';
import type { Board, Task, TaskResult } from '../lib/types';
import { boardKey, usePutResult } from './useBoard';
import { useGroupId } from './useGroupData';

/** Tick a step of a task: shown at once, taken back when the server refuses or is out of reach. */
export function useSteps(task: Task) {
  const gid = useGroupId();
  const queryClient = useQueryClient();
  const put = usePutResult();
  const { toast } = useFeedback();
  return useCallback(
    async (stepId: number, done: boolean) => {
      const show = (value: boolean) =>
        queryClient.setQueryData<Board>(boardKey(gid), (board) =>
          board && {
            ...board,
            tasks: board.tasks.map((other) =>
              other.id === task.id ? { ...other, steps: other.steps?.map((step) => (step.id === stepId ? { ...step, done: value } : step)) } : other,
            ),
          },
        );
      // An answer under way would show the step as it was
      await queryClient.cancelQueries({ queryKey: boardKey(gid) });
      show(done);
      try {
        put(gid, await apiFetch<TaskResult>(`/v1/groups/${gid}/tasks/${task.id}/steps/${stepId}/tick`, { method: done ? 'PUT' : 'DELETE' }));
      } catch (error) {
        show(!done);
        toast(errorText(error));
        void queryClient.invalidateQueries({ queryKey: boardKey(gid) });
      }
    },
    [gid, task.id, queryClient, put, toast],
  );
}
