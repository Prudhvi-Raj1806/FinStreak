import { renderScreen } from '@/testing/render';
import { ScoreExplainerSheet } from '../ScoreExplainerSheet';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));

describe('ScoreExplainerSheet', () => {
  it('shows the score out of 100 and the ten parts with their points', async () => {
    const ui = await renderScreen(<ScoreExplainerSheet visible score={82} onClose={() => undefined} onSeeBreakdown={() => undefined} />);
    expect(ui.has('Your health score: 82 / 100')).toBe(true);
    expect(ui.has('Savings Discipline')).toBe(true);
    expect(ui.has('15 pts')).toBe(true);
    expect(ui.has('Financial Learning')).toBe(true);
  });

  it('opens the full breakdown from its link', async () => {
    const calls: string[] = [];
    const ui = await renderScreen(
      <ScoreExplainerSheet visible score={50} onClose={() => undefined} onSeeBreakdown={() => calls.push('breakdown')} />,
    );
    await ui.press('See full breakdown');
    expect(calls).toEqual(['breakdown']);
  });
});
