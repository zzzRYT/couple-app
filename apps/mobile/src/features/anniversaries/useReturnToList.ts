import { router, useRootNavigationState } from 'expo-router';

type Toast = { toast: string; at: string };
/**
 * Goes to the one anniversaries list after a save or a delete. With the list below, the screens above it close. A detail
 * opened from the calendar, home or a widget has no list below, so every screen above the tabs closes first and none is left under the list.
 */
export function useReturnToList(): (params?: Toast) => void {
  const listed = useRootNavigationState()?.routes.some((route) => route.name === 'anniversaries') ?? false;
  return (params) => {
    if (listed) { router.dismissTo({ pathname: '/anniversaries', params }); return; }
    router.dismissAll();
    router.push({ pathname: '/anniversaries', params });
  };
}
