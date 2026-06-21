/** Haptic feedback. Wire to expo-haptics or native modules when available. */
export async function vibrateTimerStart(): Promise<void> {
  // await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export async function vibrateSuccessfulLog(): Promise<void> {
  // await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

export async function vibrateOutOfBounds(): Promise<void> {
  // await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}
