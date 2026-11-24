export const encouragements = [
  'You are stronger than you think.',
  'Small steps still move you forward.',
  'You do not have to do this alone.',
  'Rest is progress too.',
  'Your story matters, and someone out there needs to hear it.',
  'Be proud of how far you have come.',
  'Good days and hard days both count.',
  'Asking for help is a sign of courage.',
  'You are so much more than your diagnosis.',
  'Today, one kind thing for yourself is enough.',
  'Hope grows when we share it.',
  'You showed up today. That is something to celebrate.',
]

// Same message all day for everyone, a new one tomorrow.
export function dailyEncouragement() {
  const day = Math.floor(Date.now() / 86400000)
  return encouragements[day % encouragements.length]
}

export function randomEncouragement() {
  return encouragements[Math.floor(Math.random() * encouragements.length)]
}

export const celebrationPrompts = [
  'What small win are you proud of today?',
  'Share a milestone. We will cheer for you!',
  'Good news? Tell us, we are listening.',
  'Who helped you this week? Say thank you here.',
]
export const randomCelebrationPrompt = () => celebrationPrompts[Math.floor(Math.random() * celebrationPrompts.length)]
