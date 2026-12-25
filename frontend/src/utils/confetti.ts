import confetti from 'canvas-confetti';

export function fireSettlementConfetti() {
  confetti({
    particleCount: 80,
    spread: 70,
    origin: { y: 0.6 },
    colors: ['#0D9488', '#10B981', '#6366F1', '#F59E0B', '#EC4899'],
  });
}
